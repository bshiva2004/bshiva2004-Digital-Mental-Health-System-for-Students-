from fastapi import APIRouter, HTTPException
from api.models.chat_request import ChatMessageRequest, AnalyzeRequest
from api.models.chat_response import ChatMessageResponse, AnalyzeResponse
from services.chat_service import process_chat_message, process_analyze

router = APIRouter(prefix="/chat")

@router.post("/message", response_model=ChatMessageResponse)
async def chat_message(req: ChatMessageRequest):
    """
    Main chat endpoint.
    Called by Node.js every time a student sends a chatbot message.
    """
    if not req.message or not req.message.strip():
        raise HTTPException(status_code=400, detail="message field is required")

    try:
        return process_chat_message(req)
    except RuntimeError as e:
        # LLM + Ollama both failed
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal error: {e}")


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_message(req: AnalyzeRequest):
    """
    Lightweight crisis scan for peer chat monitoring.
    No LLM call — keyword scan only. Fast.
    """
    if not req.message or not req.message.strip():
        raise HTTPException(status_code=400, detail="message field is required")

    try:
        return process_analyze(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal error: {e}")