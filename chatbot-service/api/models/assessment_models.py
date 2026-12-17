from pydantic import BaseModel
from typing import Dict, List, Optional


class AssessmentAnalyzeRequest(BaseModel):
    tool_used: str
    total_score: float
    max_score: float = 27
    severity_level: str
    responses: List[int] = []
    domain_scores: Optional[Dict[str, float]] = None
    history_scores: List[float] = []
    student_concern: Optional[str] = None


class AssessmentAnalyzeResponse(BaseModel):
    ml_risk_level: str
    ml_risk_score: float
    sentiment_score: float
    sentiment_label: str
    feedback: str
    recommendations: List[str] = []
    intent_tags: List[str] = []
