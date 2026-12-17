def chunk_pages(pages: list[dict], chunk_size: int = 500, overlap: int = 50) -> list[dict]:
    """
    Split page texts into overlapping chunks.
    Each chunk: { chunk_id, text, page_num, source }
    
    chunk_size: max characters per chunk
    overlap:    characters carried over from previous chunk (context continuity)
    """
    chunks = []
    chunk_idx = 0

    for page in pages:
        text = page["text"]
        page_num = page["page_num"]
        start = 0

        while start < len(text):
            end = start + chunk_size
            chunk_text = text[start:end].strip()

            if chunk_text:
                chunks.append({
                    "chunk_id": f"chunk_{chunk_idx}",
                    "text":     chunk_text,
                    "page_num": page_num,
                })
                chunk_idx += 1

            start += chunk_size - overlap  # slide with overlap

    print(f"✅ Created {len(chunks)} chunks from {len(pages)} pages.")
    return chunks