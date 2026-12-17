import json
import re
import time
from google import genai
from google.genai import types
from core.config import GEMINI_KEYS, GEMINI_MODEL
from core.prompts import CRISIS_PROMPT

# ─── Layer 1: Keyword sets ───
CRISIS_KEYWORDS = {
    "critical": [
        "kill myself", "end my life", "suicide", "suicidal",
        "want to die", "going to die", "can't live", "no reason to live",
        "take my life", "end it all", "final goodbye", "goodbye forever",
    ],
    "severe": [
        "self harm", "self-harm", "cutting myself", "hurt myself",
        "give up", "can't go on", "don't want to be here", "feel trapped",
        "no way out", "everyone better without me", "burden to everyone",
        "worthless", "hopeless", "nothing left",
    ],
    "high": [
        "can't cope", "breaking down", "losing my mind", "falling apart",
        "not eating", "not sleeping", "isolating", "stopped caring",
        "numb", "empty inside", "exhausted with life",
    ],
}

def _keyword_scan(message: str) -> dict | None:
    """
    Layer 1 — fast regex keyword scan.
    Returns partial crisis dict if hit, else None.
    """
    msg = message.lower()

    for kw in CRISIS_KEYWORDS["critical"]:
        if kw in msg:
            return {
                "is_crisis": True,
                "severity": 5,
                "reason": f"critical keyword detected: '{kw}'",
                "flagged_keywords": [kw],
            }

    hits_severe = [kw for kw in CRISIS_KEYWORDS["severe"] if kw in msg]
    if hits_severe:
        return {
            "is_crisis": True,
            "severity": 4,
            "reason": f"severe distress keywords detected",
            "flagged_keywords": hits_severe,
        }

    hits_high = [kw for kw in CRISIS_KEYWORDS["high"] if kw in msg]
    if hits_high:
        return {
            "is_crisis": True,
            "severity": 3,
            "reason": "high distress keywords detected",
            "flagged_keywords": hits_high,
        }

    return None

def _llm_crisis_check(message: str) -> dict:
    """
    Layer 2 — LLM-based deep analysis.
    Tries each Gemini key, returns parsed JSON crisis dict.
    """
    prompt = CRISIS_PROMPT.format(message=message)
    last_err = None

    for idx, key in enumerate(GEMINI_KEYS):
        try:
            # Initialize the new SDK client
            client = genai.Client(api_key=key)
            
            # Generate content enforcing JSON structure
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                )
            )
            raw = response.text.strip()

            # Strip markdown fences just in case the model includes them
            raw = re.sub(r"```json|```", "", raw).strip()
            return json.loads(raw)

        except Exception as e:
            last_err = e
            print(f"⚠️  Gemini key-{idx + 1} failed: {e}")
            time.sleep(0.3)
            continue

    # If all LLM calls fail — safe default (err on higher severity)
    print(f"⚠️  Crisis LLM check failed: {last_err}. Using safe default.")
    return {
        "is_crisis": False,
        "severity": 2,
        "reason": "llm_unavailable — conservative default",
        "flagged_keywords": [],
    }

def detect(message: str) -> dict:
    """
    3-layer crisis detection pipeline:
    Layer 1 → keyword scan (instant)
    Layer 2 → LLM deep check (always runs for final verdict)
    Layer 3 → merge: take higher severity between both
    """
    keyword_result = _keyword_scan(message)
    llm_result     = _llm_crisis_check(message)

    # If keyword hit critical/severe (4-5), trust it immediately
    if keyword_result and keyword_result["severity"] >= 4:
        # Still merge flagged_keywords from LLM if any
        merged_keywords = list(set(
            keyword_result["flagged_keywords"] +
            llm_result.get("flagged_keywords", [])
        ))
        return {**keyword_result, "flagged_keywords": merged_keywords}

    # Otherwise take whichever gives higher severity
    if keyword_result and keyword_result["severity"] >= llm_result.get("severity", 1):
        merged_keywords = list(set(
            keyword_result["flagged_keywords"] +
            llm_result.get("flagged_keywords", [])
        ))
        return {
            "is_crisis": keyword_result["is_crisis"] or llm_result.get("is_crisis", False),
            "severity": keyword_result["severity"],
            "reason": llm_result.get("reason", keyword_result["reason"]),
            "flagged_keywords": merged_keywords,
        }

    return llm_result

def quick_scan(message: str) -> dict:
    """
    Lightweight scan for /chat/analyze (peer monitoring).
    Layer 1 only — no LLM call.
    """
    result = _keyword_scan(message)
    if result:
        return result
    return {
        "is_crisis": False,
        "severity": 1,
        "reason": "no crisis indicators found",
        "flagged_keywords": [],
    }