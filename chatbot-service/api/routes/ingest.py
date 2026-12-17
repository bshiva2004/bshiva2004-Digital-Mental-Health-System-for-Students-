import os
import shutil
from fastapi import APIRouter, UploadFile, File, Form, HTTPException

from ingestion.ingest_pipeline import run_ingest

router = APIRouter(prefix="/ingest")

TEMP_DIR = "./data/seed_docs"

@router.post("/knowledge")
async def ingest_knowledge(
    file:        UploadFile = File(...),
    source_name: str        = Form(...),
    reset:       bool       = Form(True),   # True = wipe + re-ingest, False = append
):
    """
    Upload a PDF → chunk → embed → store in ChromaDB.
    
    - source_name: label stored in metadata (e.g. "WHO Mental Health Guidelines 2024")
    - reset: wipe existing collection before ingesting (default True)
    
    Run this once at setup with your counselling guidelines PDF.
    Can re-run any time to update the knowledge base.
    """
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    # Save uploaded file temporarily
    os.makedirs(TEMP_DIR, exist_ok=True)
    temp_path = os.path.join(TEMP_DIR, file.filename)

    try:
        with open(temp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        result = run_ingest(
            file_path=temp_path,
            source_name=source_name,
            reset=reset,
        )
        return result

    except FileNotFoundError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {e}")
    finally:
        # Clean up temp file
        if os.path.exists(temp_path):
            os.remove(temp_path)