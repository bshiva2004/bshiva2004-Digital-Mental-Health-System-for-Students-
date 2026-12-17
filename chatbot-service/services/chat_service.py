import time
from core.prompts import SYSTEM_PROMPT, RAG_PROMPT
from services.crisis_service import detect, quick_scan
from services.rag_service import retrieve, build_context_string
from services.llm_service import generate
from services.nlp_service import analyze_sentiment
from api.models.chat_request import ChatMessageRequest, AnalyzeRequest
from api.models.chat_response import (
    ChatMessageResponse, AnalyzeResponse,
    CrisisInfo, RetrievedDoc, ResponseMetadata
)

def _format_student_context(ctx) -> str:
    if not ctx:
        return "No student context provided."
    parts = []
    if ctx.name:
        parts.append(f"Name: {ctx.name}")
    if ctx.department:
        parts.append(f"Department: {ctx.department}")
    if ctx.year_of_study:
        parts.append(f"Year: {ctx.year_of_study}")
    if ctx.latest_phq_severity:
        parts.append(f"PHQ Severity: {ctx.latest_phq_severity}")
    if ctx.latest_phq_score is not None:
        parts.append(f"PHQ Score: {ctx.latest_phq_score}")
    if ctx.preferred_language:
        parts.append(f"Language: {ctx.preferred_language}")
    return "\n".join(parts) if parts else "No context available."

def _format_chat_history(history) -> str:
    if not history:
        return "No previous messages."
    lines = []
    for item in history:
        role = "Student" if item.role == "student" else "MANAS"
        lines.append(f"{role}: {item.content}")
    return "\n".join(lines)
    
def _extract_intent_tags(message: str, crisis: CrisisInfo) -> list[str]:
    """
    Keyword-based tag extraction from student message.
    Maps to tags used in MongoDB Resource collection.
    """
    msg = message.lower()
    tags = set()

    # Motivation / positivity
    if any(w in msg for w in ["motivat", "inspire", "goal", "success", "push", "drive", "uplift", "encourage"]):
        tags.update(["motivation", "mindset", "positivity"])

    # Anxiety
    if any(w in msg for w in ["anxious", "anxiety", "nervous", "panic", "worry", "worried", "fear", "dread"]):
        tags.update(["anxiety", "coping", "breathing"])

    # Depression / sadness
    if any(w in msg for w in ["sad", "depress", "hopeless", "empty", "numb", "worthless", "meaningless"]):
        tags.update(["depression", "awareness", "recovery"])

    # Stress / overwhelm
    if any(w in msg for w in ["stress", "overwhelm", "pressure", "burden", "too much", "can't handle"]):
        tags.update(["stress", "coping", "mindset"])

    # Sleep
    if any(w in msg for w in ["sleep", "insomnia", "tired", "exhausted", "awake", "rest", "fatigue"]):
        tags.update(["sleep", "rest", "relaxation"])

    # Breathing / calm
    if any(w in msg for w in ["breath", "calm", "relax", "meditat", "peace", "quiet"]):
        tags.update(["breathing", "meditation", "mindfulness"])

    # Exams / study
    if any(w in msg for w in ["exam", "study", "test", "result", "fail", "grade", "assignment", "college", "marks"]):
        tags.update(["exams", "students", "stress", "burnout"])

    # Loneliness / connection
    if any(w in msg for w in ["lonely", "alone", "isolat", "no friend", "no one", "connect"]):
        tags.update(["loneliness", "connection", "belonging"])

    # Self-worth / perfectionism
    if any(w in msg for w in ["perfect", "not good enough", "failure", "disappoint", "self-worth", "confidence"]):
        tags.update(["perfectionism", "self-worth", "vulnerability"])

    # Happiness / purpose
    if any(w in msg for w in ["happy", "happiness", "purpose", "meaning", "joy", "fulfil"]):
        tags.update(["happiness", "mindset", "positivity"])

    # Crisis-based tag injection
    if crisis.severity >= 4:
        tags.update(["crisis coping", "grounding", "helpline", "india", "icall"])
    elif crisis.severity >= 3:
        tags.update(["crisis coping", "grounding", "support"])

    # Always add generic fallback if nothing matched
    if not tags:
        tags.update(["mental health", "self-care", "mindfulness"])

    return list(tags)

def process_chat_message(req: ChatMessageRequest) -> ChatMessageResponse:
    start = time.time()

    # ── Layer 1+2+3: Crisis detection ──
    crisis_raw = detect(req.message)
    crisis = CrisisInfo(
        is_crisis=crisis_raw["is_crisis"],
        severity=crisis_raw["severity"],
        reason=crisis_raw["reason"],
        flagged_keywords=crisis_raw.get("flagged_keywords", []),
    )

    # ── Intent tags & Sentiment analysis ──
    intent_tags = _extract_intent_tags(req.message, crisis)
    sentiment = analyze_sentiment(req.message)

    # ── RAG: retrieve relevant chunks ──
    retrieved = retrieve(req.message)
    context_str = build_context_string(retrieved)

    # ── Build prompt ──
    student_context_str = _format_student_context(req.student_context)
    chat_history_str    = _format_chat_history(req.chat_history)

    prompt = RAG_PROMPT.format(
        context=context_str,
        student_context=student_context_str,
        chat_history=chat_history_str,
        message=req.message,
    )

    # ── If crisis severity >= 4, prepend safety instruction ──
    system = SYSTEM_PROMPT
    if crisis.severity >= 4:
        system = (
            "URGENT: This student may be in crisis. "
            "Respond with immediate empathy. "
            "Mention helplines: iCALL (9152987821), "
            "Vandrevala Foundation (1860-2662-345). "
            "Encourage speaking to college counsellor immediately.\n\n"
            + system
        )

    # ── LLM call with key rotation + Ollama fallback ──
    reply_text, model_used = generate(prompt, system)

    elapsed_ms = int((time.time() - start) * 1000)

    retrieved_docs = [
        RetrievedDoc(
            content=d["content"],
            source=d["source"],
            relevance_score=d["relevance_score"],
        )
        for d in retrieved
    ]

    return ChatMessageResponse(
        reply=reply_text,
        crisis=crisis,
        resources=[],       # Node.js fetches resources from MongoDB
        retrieved_docs=retrieved_docs,
        intent_tags=intent_tags,
        sentiment_score=sentiment["sentiment_score"],
        sentiment_label=sentiment["sentiment_label"],
        metadata=ResponseMetadata(
            model_used=model_used,
            response_time_ms=elapsed_ms,
            rag_docs_found=len(retrieved_docs),
        ),
    )

def process_analyze(req: AnalyzeRequest) -> AnalyzeResponse:
    """
    Lightweight peer chat monitoring — keyword scan + sentiment analysis, no LLM.
    """
    crisis_raw = quick_scan(req.message)
    sentiment = analyze_sentiment(req.message)
    crisis = CrisisInfo(
        is_crisis=crisis_raw["is_crisis"],
        severity=crisis_raw["severity"],
        reason=crisis_raw["reason"],
        flagged_keywords=crisis_raw.get("flagged_keywords", []),
    )

    # Derive intent
    if crisis.is_crisis:
        intent = "crisis"
    elif crisis.severity >= 2 or sentiment["sentiment_score"] <= -0.35:
        intent = "distress"
    else:
        intent = "normal"

    return AnalyzeResponse(
        crisis=crisis,
        intent=intent,
        sentiment_score=sentiment["sentiment_score"],
        sentiment_label=sentiment["sentiment_label"],
        should_notify_peer=crisis.is_crisis or crisis.severity >= 3,
    )