from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from core.config import PORT
from api.routes import chat, ingest, health, assessment
from vectorstore.chroma_client import get_collection

@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ──
    print("")
    print("======================================")
    print("         MANAS AI Service             ")
    print("======================================")

    try:
        collection = get_collection()
        count = collection.count()
        print(f"[OK] ChromaDB connected - {count} chunks in knowledge base")
        if count == 0:
            print("[!]  Knowledge base is empty.")
            print("     POST /ingest/knowledge with your PDF to populate it.")
    except Exception as e:
        print(f"[ERR] ChromaDB connection failed: {e}")

    print(f"[RUN] Server running on port {PORT}")
    print("======================================")
    print("")

    yield

    # ── Shutdown ──
    print("MANAS AI Service shutting down...")


app = FastAPI(
    title="MANAS AI Service",
    description="Mental health AI companion for college students — RAG + Crisis Detection + LLM",
    version="1.0.0",
    lifespan=lifespan,
)

# ── CORS ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],       # tighten this in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ──
app.include_router(health.router)
app.include_router(chat.router)
app.include_router(ingest.router)
app.include_router(assessment.router)