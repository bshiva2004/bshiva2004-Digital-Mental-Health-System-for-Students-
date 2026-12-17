from fastapi import APIRouter, HTTPException
from api.models.assessment_models import AssessmentAnalyzeRequest, AssessmentAnalyzeResponse
from services.nlp_service import analyze_assessment

router = APIRouter(prefix="/assessment")


@router.post("/analyze", response_model=AssessmentAnalyzeResponse)
async def analyze_assessment_endpoint(req: AssessmentAnalyzeRequest):
    """
    ML/NLP risk estimation & personalized feedback generation for student assessments.
    """
    try:
        result = analyze_assessment(
            tool_used=req.tool_used,
            total_score=req.total_score,
            max_score=req.max_score,
            severity_level=req.severity_level,
            responses=req.responses,
            domain_scores=req.domain_scores,
            history_scores=req.history_scores,
            student_concern=req.student_concern,
        )
        return AssessmentAnalyzeResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Assessment analysis failed: {e}")
