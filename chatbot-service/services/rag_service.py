from vectorstore.chroma_client import get_collection
from services.embedding_service import embed_text

TOP_K = 4

# Messages too casual/short to warrant RAG retrieval
SKIP_RAG_PATTERNS = [
    "hi", "hello", "hey", "hii", "helo",
    "how are you", "what's up", "wassup",
    "good morning", "good night", "good evening",
    "bye", "ok", "okay", "thanks", "thank you",
    "lol", "haha", "cool", "nice", "sure",
]

def _is_casual_message(message: str) -> bool:
    msg = message.lower().strip()
    # Very short messages
    if len(msg) < 15:
        return True
    # Exact or starts-with match on casual patterns
    for pattern in SKIP_RAG_PATTERNS:
        if msg == pattern or msg.startswith(pattern + " ") or msg.startswith(pattern + ","):
            return True
    return False

def retrieve(query: str) -> list[dict]:
    # Skip RAG entirely for casual messages
    if _is_casual_message(query):
        return []

    try:
        query_embedding = embed_text(query)
        collection = get_collection()

        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=TOP_K,
            include=["documents", "metadatas", "distances"]
        )

        docs = []
        documents = results.get("documents", [[]])[0]
        metadatas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]

        for doc, meta, dist in zip(documents, metadatas, distances):
            relevance = round(1 - dist, 4)
            docs.append({
                "content":         doc,
                "source":          meta.get("source", "counselling_guidelines"),
                "relevance_score": relevance,
            })

        docs = [d for d in docs if d["relevance_score"] >= 0.4]
        return docs

    except Exception as e:
        print(f"⚠️  RAG retrieval failed: {e}")
        return []

def build_context_string(docs: list[dict]) -> str:
    if not docs:
        return "No specific guidelines retrieved for this query."

    parts = []
    for i, doc in enumerate(docs, 1):
        parts.append(
            f"[{i}] Source: {doc['source']} (relevance: {doc['relevance_score']})\n"
            f"{doc['content']}"
        )
    return "\n\n".join(parts)