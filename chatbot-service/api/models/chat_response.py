from pydantic import BaseModel
from typing import Optional, List, Any

class CrisisInfo(BaseModel):
    is_crisis: bool
    severity: int           # 1-5
    reason: str
    flagged_keywords: List[str] = []

class RetrievedDoc(BaseModel):
    content: str
    source: str
    relevance_score: float

class ResponseMetadata(BaseModel):
    model_used: str
    response_time_ms: Optional[int] = None
    rag_docs_found: Optional[int] = 0

class ChatMessageResponse(BaseModel):
    reply: str
    crisis: CrisisInfo
    resources: List[Any] = []          # Node.js handles resource fetch, we return []
    retrieved_docs: List[RetrievedDoc] = []
    intent_tags: List[str] = []
    sentiment_score: Optional[float] = None
    sentiment_label: Optional[str] = None
    metadata: ResponseMetadata

class AnalyzeResponse(BaseModel):
    crisis: CrisisInfo
    intent: str                        # "crisis" | "distress" | "normal"
    sentiment_score: Optional[float] = None
    sentiment_label: Optional[str] = None
    should_notify_peer: bool