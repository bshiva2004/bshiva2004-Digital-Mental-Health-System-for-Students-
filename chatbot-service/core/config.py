from dotenv import load_dotenv
import os

load_dotenv()

GEMINI_KEYS = [
    os.getenv("GEMINI_KEY_1"),
    os.getenv("GEMINI_KEY_2"),
    os.getenv("GEMINI_KEY_3"),
]
GEMINI_KEYS = [k for k in GEMINI_KEYS if k]  # strip None if key not set

GEMINI_MODEL    = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "models/text-embedding-004")

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL    = os.getenv("OLLAMA_MODEL", "llama3.1:8b")

CHROMA_PERSIST_PATH     = os.getenv("CHROMA_PERSIST_PATH", "./chroma_store")
CHROMA_COLLECTION_NAME  = "counselling_guidelines"

PORT                = int(os.getenv("PORT", 8001))
NODE_BACKEND_URL    = os.getenv("NODE_BACKEND_URL", "http://localhost:8000")