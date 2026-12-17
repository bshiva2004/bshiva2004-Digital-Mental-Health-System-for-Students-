import time
from ingestion.pdf_loader import load_pdf
from ingestion.chunker import chunk_pages
from services.embedding_service import embed_for_storage
from vectorstore.chroma_client import get_collection, reset_collection

def run_ingest(file_path: str, source_name: str, reset: bool = True) -> dict:
    """
    Full pipeline: PDF → pages → chunks → embeddings → ChromaDB.
    
    reset=True  → wipe existing collection before ingesting (re-ingest)
    reset=False → append to existing collection
    
    Returns summary dict.
    """
    errors = []

    # ── Step 1: Load PDF ──
    print(f"📄 Loading PDF: {file_path}")
    pages = load_pdf(file_path)

    # ── Step 2: Chunk ──
    print("✂️  Chunking pages...")
    chunks = chunk_pages(pages, chunk_size=500, overlap=50)

    # ── Step 3: Reset collection if needed ──
    if reset:
        print("🗑️  Resetting ChromaDB collection...")
        collection = reset_collection()
    else:
        collection = get_collection()

    # ── Step 4: Embed + store each chunk ──
    print(f"🔢 Embedding {len(chunks)} chunks...")
    ids        = []
    embeddings = []
    documents  = []
    metadatas  = []

    for chunk in chunks:
        try:
            embedding = embed_for_storage(chunk["text"])

            ids.append(chunk["chunk_id"])
            embeddings.append(embedding)
            documents.append(chunk["text"])
            metadatas.append({
                "source":   source_name,
                "page_num": chunk["page_num"],
            })

            # Small delay to avoid Gemini rate limits
            time.sleep(0.1)

        except Exception as e:
            err_msg = f"Failed to embed chunk {chunk['chunk_id']}: {e}"
            print(f"⚠️  {err_msg}")
            errors.append(err_msg)
            continue

    # ── Step 5: Batch upsert into ChromaDB ──
    if ids:
        collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
        )
        print(f"✅ Stored {len(ids)} chunks in ChromaDB.")

    return {
        "status":           "success" if not errors else "partial",
        "documents_added":  len(ids),
        "total_chunks":     len(chunks),
        "pages_processed":  len(pages),
        "collection":       "counselling_guidelines",
        "errors":           errors,
    }