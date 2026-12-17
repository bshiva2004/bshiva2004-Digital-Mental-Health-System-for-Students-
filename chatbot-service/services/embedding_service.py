import time
from google import genai
from google.genai import types
from core.config import GEMINI_KEYS, EMBEDDING_MODEL

def _embed_with_key(text: str, key: str, task: str) -> list[float]:
    """
    Internal helper to generate embeddings using a specific key and task type.
    """
    client = genai.Client(api_key=key)
    
    response = client.models.embed_content(
        model=EMBEDDING_MODEL,
        contents=text,
        config=types.EmbedContentConfig(
            task_type=task
        )
    )
    
    # The new SDK returns an object, and since we passed a single string, 
    # we grab the values of the first embedding in the list.
    return response.embeddings[0].values

def embed_text(text: str) -> list[float]:
    """
    Try each Gemini key in order.
    Raises RuntimeError if all keys fail.
    """
    last_err = None
    for key in GEMINI_KEYS:
        try:
            # RETRIEVAL_QUERY is used for the user's search prompt
            return _embed_with_key(text, key, "RETRIEVAL_QUERY")
        except Exception as e:
            last_err = e
            print(f"⚠️  Embedding key failed: {e}")
            time.sleep(0.3)
            continue

    raise RuntimeError(f"All Gemini keys failed for embedding: {last_err}")

def embed_for_storage(text: str) -> list[float]:
    """
    Same as embed_text but uses RETRIEVAL_DOCUMENT.
    Use this when embedding chunks for storage in ChromaDB.
    """
    last_err = None
    for key in GEMINI_KEYS:
        try:
            # RETRIEVAL_DOCUMENT is used for the database chunks
            return _embed_with_key(text, key, "RETRIEVAL_DOCUMENT")
        except Exception as e:
            last_err = e
            print(f"⚠️  Storage embedding key failed: {e}")
            time.sleep(0.3)
            continue

    raise RuntimeError(f"All Gemini keys failed for storage embedding: {last_err}")