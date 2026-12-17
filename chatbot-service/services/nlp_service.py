import math
import re
import numpy as np
from typing import Dict, List, Optional, Any

# ─── Domain-Specific Sentiment Lexicon (Student Mental Health) ───
LEXICON: Dict[str, float] = {
    # Positive
    "calm": 1.4, "relaxed": 1.5, "peaceful": 1.6, "happy": 1.8, "joy": 1.9,
    "grateful": 1.7, "hopeful": 1.6, "confident": 1.5, "motivated": 1.6,
    "better": 1.2, "good": 1.1, "great": 1.5, "fine": 0.6, "okay": 0.3,
    "supported": 1.5, "connected": 1.3, "proud": 1.5, "improving": 1.4,
    "rested": 1.2, "focused": 1.1, "optimistic": 1.6, "relief": 1.4,
    # Mild/Moderate Negative
    "tired": -0.9, "exhausted": -1.6, "stressed": -1.6, "stress": -1.5,
    "anxious": -1.7, "anxiety": -1.7, "worried": -1.4, "worry": -1.3,
    "nervous": -1.3, "overwhelmed": -1.9, "pressure": -1.3, "busy": -0.5,
    "behind": -0.9, "failing": -1.9, "failed": -1.8, "struggling": -1.5,
    "confused": -0.9, "lonely": -1.8, "alone": -1.5, "isolated": -1.8,
    "sad": -1.6, "down": -1.2, "upset": -1.4, "frustrated": -1.3,
    "insomnia": -1.6, "sleepless": -1.5, "afraid": -1.5, "fear": -1.5,
    "burnout": -1.8, "burned": -1.4, "drained": -1.6, "unmotivated": -1.4,
    # Severe Negative
    "depressed": -2.3, "hopeless": -2.6, "worthless": -2.7, "helpless": -2.5,
    "trapped": -2.6, "empty": -2.0, "numb": -2.0, "panic": -2.2,
    "miserable": -2.3, "unbearable": -2.6, "broken": -2.2, "suicidal": -3.5,
    "suicide": -3.5, "die": -3.2, "hurt": -2.2, "harm": -2.6, "useless": -2.4,
}

NEGATIONS = {"not", "no", "never", "dont", "don't", "cant", "can't", "cannot", "isnt", "isn't", "wont", "won't", "hardly", "barely"}
INTENSIFIERS = {"very": 1.35, "really": 1.3, "extremely": 1.5, "too": 1.25, "so": 1.2, "deeply": 1.4, "completely": 1.45, "totally": 1.35}
STOPWORDS = {"the", "a", "an", "is", "are", "was", "were", "am", "be", "to", "of", "and", "or", "in", "on", "at", "for", "with", "i", "me", "my", "it", "this", "that"}


def preprocess_text(text: str) -> List[str]:
    """Clean, normalize, and tokenize text while preserving negation words."""
    if not text:
        return []
    cleaned = re.sub(r"[^a-zA-Z0-9'\s]", " ", text.lower())
    tokens = [tok for tok in cleaned.split() if tok and (tok not in STOPWORDS or tok in NEGATIONS)]
    return tokens


def analyze_sentiment(text: str) -> Dict[str, Any]:
    """
    Compute normalized sentiment score in [-1.0, 1.0], sentiment label, and emotion tags.
    Handles negation flips and intensifier scaling.
    """
    tokens = preprocess_text(text)
    if not tokens:
        return {"sentiment_score": 0.0, "sentiment_label": "neutral", "emotion_tags": []}

    total = 0.0
    hits = 0
    emotion_tags: List[str] = []

    for idx, tok in enumerate(tokens):
        if tok in LEXICON:
            val = LEXICON[tok]
            # Check up to 2 preceding tokens for negation or intensifier
            window = tokens[max(0, idx - 2):idx]
            if any(w in NEGATIONS for w in window):
                val = -0.7 * val
            for w in window:
                if w in INTENSIFIERS:
                    val *= INTENSIFIERS[w]
            total += val
            hits += 1
            if abs(val) >= 1.2:
                emotion_tags.append(tok)

    if hits == 0:
        score = 0.0
    else:
        # Smooth tanh normalization to [-1.0, 1.0]
        score = round(math.tanh(total / 3.5), 3)

    if score >= 0.2:
        label = "positive"
    elif score <= -0.55:
        label = "distressed"
    elif score <= -0.15:
        label = "negative"
    else:
        label = "neutral"

    return {
        "sentiment_score": score,
        "sentiment_label": label,
        "emotion_tags": list(dict.fromkeys(emotion_tags))[:5],
    }


def analyze_assessment(
    tool_used: str,
    total_score: float,
    max_score: float,
    severity_level: str,
    responses: List[int],
    domain_scores: Optional[Dict[str, float]] = None,
    history_scores: Optional[List[float]] = None,
    student_concern: Optional[str] = None,
) -> Dict[str, Any]:
    """
    ML/NLP risk estimation & personalized feedback generation for PHQ-9, GAD-7, MASLOW, and custom tools.
    Uses a calibrated logistic risk model over:
      1. Normalized assessment score (or Maslow deficiency index)
      2. Score trajectory slope vs historical assessments
      3. NLP sentiment & distress markers from student's free-text concern
      4. Critical item weighting (e.g. PHQ-9 Q9 self-harm item)
    """
    history_scores = history_scores or []
    sentiment_info = analyze_sentiment(student_concern or "")
    sentiment_score = sentiment_info["sentiment_score"]

    # 1. Compute distress ratio in [0, 1]
    safe_max = max(float(max_score or 1), 1.0)
    if tool_used == "MASLOW":
        # For Maslow, total_score is fulfillment % (higher = healthier), so deficiency = 1 - fulfillment
        distress_ratio = max(0.0, min(1.0, 1.0 - (float(total_score) / 100.0)))
    else:
        distress_ratio = max(0.0, min(1.0, float(total_score) / safe_max))

    # 2. Historical trajectory feature (positive delta = worsening for clinical, declining for Maslow)
    trend_penalty = 0.0
    trend_text = "This establishes your current baseline."
    if len(history_scores) >= 1:
        prev = float(history_scores[-1])
        if tool_used == "MASLOW":
            delta = (prev - float(total_score)) / 100.0
            if float(total_score) > prev + 5:
                trend_text = "Your overall need fulfillment has improved compared to your previous assessment."
            elif float(total_score) < prev - 5:
                trend_text = "Your fulfillment score decreased compared to your previous check-in."
            else:
                trend_text = "Your fulfillment score is relatively steady compared to your last check-in."
        else:
            delta = (float(total_score) - prev) / safe_max
            if float(total_score) < prev - 2:
                trend_text = "Your symptom score improved compared to your previous assessment."
            elif float(total_score) > prev + 2:
                trend_text = "Your symptom score increased compared to your previous assessment."
            else:
                trend_text = "Your symptom score is consistent with your previous assessment."
        trend_penalty = max(-0.25, min(0.35, delta))

    # 3. Critical item check (PHQ-9 Q9)
    q9_flag = 1.0 if (tool_used == "PHQ-9" and len(responses) >= 9 and responses[8] >= 1) else 0.0

    # 4. Calibrated logistic risk model using NumPy
    features = np.array([
        distress_ratio,                      # 0..1
        max(0.0, -sentiment_score),          # 0..1 negative text sentiment
        max(0.0, trend_penalty),             # 0..0.35 worsening slope
        q9_flag,                             # 0 or 1
    ], dtype=float)
    weights = np.array([3.6, 1.4, 1.5, 2.8], dtype=float)
    bias = -2.1
    logit = float(np.dot(features, weights) + bias)
    prob = 1.0 / (1.0 + math.exp(-logit))
    ml_risk_score = round(prob * 100.0, 2)

    if q9_flag > 0 or ml_risk_score >= 78:
        ml_risk_level = "critical"
    elif ml_risk_score >= 58:
        ml_risk_level = "high"
    elif ml_risk_score >= 34:
        ml_risk_level = "moderate"
    else:
        ml_risk_level = "low"

    # 5. Personalized Feedback & Recommendations
    recommendations: List[str] = []
    intent_tags: List[str] = list(sentiment_info["emotion_tags"])

    if tool_used == "MASLOW" and domain_scores:
        sorted_tiers = sorted(domain_scores.items(), key=lambda kv: kv[1])
        weakest_tier, weakest_val = sorted_tiers[0]
        tier_names = {
            "physiological": "Physiological Needs (sleep, rest, energy)",
            "safety": "Safety & Stability (academic security, routine)",
            "belonging": "Love & Belonging (peer and family connection)",
            "esteem": "Esteem & Confidence (self-worth, competence)",
            "self_actualization": "Self-Actualization (purpose and personal growth)",
        }
        tier_actions = {
            "physiological": ("Prioritize 7–8 hours of regular sleep, hydration, and short screen breaks between study blocks.", ["sleep", "rest", "self-care"]),
            "safety": ("Break upcoming deadlines into small daily checklists and reach out to campus advisors for academic planning.", ["stress", "coping", "exams"]),
            "belonging": ("Connect with a trusted friend, campus club, or MANAS Peer Supporter to reduce isolation.", ["loneliness", "connection", "belonging"]),
            "esteem": ("Practice self-compassion exercises and track small daily wins instead of perfectionist goals.", ["self-worth", "perfectionism", "motivation"]),
            "self_actualization": ("Set aside 20 minutes daily for an activity or long-term goal that feels personally meaningful.", ["purpose", "mindfulness", "happiness"]),
        }
        weak_label = tier_names.get(weakest_tier, weakest_tier)
        feedback = (
            f"Your Adapted Maslow Needs assessment indicates overall fulfillment of {int(total_score)}%. "
            f"Your highest priority area right now is {weak_label} ({int(weakest_val)}%). {trend_text}"
        )
        for tier_key, tier_val in sorted_tiers[:2]:
            action, tags = tier_actions.get(tier_key, ("Explore self-help guides tailored to your current goals.", ["self-care"]))
            recommendations.append(action)
            intent_tags.extend(tags)
    else:
        if severity_level in ("severe", "moderately_severe") or q9_flag > 0:
            feedback = (
                f"Your {tool_used} score ({int(total_score)}) falls in the {severity_level.replace('_', ' ')} range "
                f"(AI Risk Estimate: {ml_risk_level.upper()}). {trend_text} "
                "Please connect with a college counsellor promptly—you do not have to carry this alone."
            )
            recommendations.extend([
                "Schedule a priority session with a campus counsellor through the Referrals or Bookings tab.",
                "Use the MANAS AI companion or a Peer Supporter for grounding support today.",
                "Keep emergency helplines handy: iCALL (9152987821) and Vandrevala Foundation (1860-2662-345).",
            ])
            intent_tags.extend(["crisis coping", "grounding", "support"])
        elif severity_level == "moderate":
            feedback = (
                f"Your {tool_used} score ({int(total_score)}) indicates moderate symptoms (AI Risk Estimate: {ml_risk_level}). "
                f"{trend_text} Consistent coping routines and talking to a peer or counsellor can help."
            )
            recommendations.extend([
                "Try a 5-minute guided breathing or mindfulness exercise from the Resource Library.",
                "Consider booking a preventive check-in with a campus counsellor or peer supporter.",
                "Protect a consistent sleep and study-break schedule this week.",
            ])
            intent_tags.extend(["coping", "breathing", "stress"])
        else:
            feedback = (
                f"Your {tool_used} score ({int(total_score)}) is in the {severity_level} range (AI Risk Estimate: {ml_risk_level}). "
                f"{trend_text} Keep reinforcing the habits that support your well-being."
            )
            recommendations.extend([
                "Maintain regular sleep, movement, and social check-ins during busy exam weeks.",
                "Explore mindfulness and resilience resources in the Resource Library.",
            ])
            intent_tags.extend(["mindfulness", "self-care", "positivity"])

    if student_concern and sentiment_score <= -0.25:
        feedback += " Your written reflection also shows emotional strain; tailored self-help resources have been prioritized for you."

    return {
        "ml_risk_level": ml_risk_level,
        "ml_risk_score": ml_risk_score,
        "sentiment_score": sentiment_score,
        "sentiment_label": sentiment_info["sentiment_label"],
        "feedback": feedback,
        "recommendations": recommendations,
        "intent_tags": list(dict.fromkeys(intent_tags))[:6],
    }
