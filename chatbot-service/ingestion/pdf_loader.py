from pypdf import PdfReader
import os

def load_pdf(file_path: str) -> list[dict]:
    """
    Extract text from each page of a PDF.
    Returns list of { page_num, text }
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PDF not found: {file_path}")

    reader = PdfReader(file_path)
    pages = []

    for i, page in enumerate(reader.pages):
        text = page.extract_text()
        if text and text.strip():
            pages.append({
                "page_num": i + 1,
                "text": text.strip(),
            })

    if not pages:
        raise ValueError("PDF has no extractable text. May be scanned/image-based.")

    print(f"✅ Loaded {len(pages)} pages from PDF.")
    return pages