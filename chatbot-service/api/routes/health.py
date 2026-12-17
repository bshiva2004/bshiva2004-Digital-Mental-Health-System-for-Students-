from fastapi import APIRouter
from vectorstore.chroma_client import get_collection
from core.config import GEMINI_KEYS, OLLAMA_MODEL, GEMINI_MODEL

router = APIRouter()

@router.get("/health")
def health_check():
    # Check ChromaDB
    try:
        collection = get_collection()
        doc_count = collection.count()
        chroma_status = "ok"
    except Exception as e:
        doc_count = 0
        chroma_status = f"error: {e}"

    return {
        "status":        "ok",
        "gemini_keys":   len(GEMINI_KEYS),
        "gemini_model":  GEMINI_MODEL,
        "ollama_model":  OLLAMA_MODEL,
        "chroma": {
            "status":    chroma_status,
            "doc_count": doc_count,
        },
    }