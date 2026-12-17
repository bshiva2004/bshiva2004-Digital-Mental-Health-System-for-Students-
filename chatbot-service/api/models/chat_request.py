from pydantic import BaseModel
from typing import Optional, List

class StudentContext(BaseModel):
    name: Optional[str] = None
    latest_phq_score: Optional[int] = None
    latest_phq_severity: Optional[str] = None
    preferred_language: str = "en"
    department: Optional[str] = None
    year_of_study: Optional[int] = None

class ChatHistoryItem(BaseModel):
    role: str        # "student" | "chatbot"
    content: str
    sent_at: Optional[str] = None

class ChatMessageRequest(BaseModel):
    message: str
    student_id: str
    institution_id: str
    session_id: str
    student_context: Optional[StudentContext] = None
    chat_history: Optional[List[ChatHistoryItem]] = []

class AnalyzeRequest(BaseModel):
    message: str
    student_id: str