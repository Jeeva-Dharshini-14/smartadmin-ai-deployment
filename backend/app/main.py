from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import activity, conflicts, copilot, dashboard, documents, recommendations, teachers, timetable
from app.config import get_settings

settings = get_settings()

app = FastAPI(
    title="SmartAdmin AI API",
    description="Document → AI Extraction → Verification → Conflict Detection → "
                 "Smart Recommendation → Admin Action",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

uploads_dir = Path(__file__).parent.parent / "uploads"
uploads_dir.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.include_router(documents.router)
app.include_router(conflicts.router)
app.include_router(recommendations.router)
app.include_router(timetable.router)
app.include_router(dashboard.router)
app.include_router(activity.router)
app.include_router(copilot.router)
app.include_router(teachers.router)


@app.get("/api/health")
def health():
    from app.firebase.store import get_db
    get_db()  # warms the store + runs the seed on first call
    return {
        "status": "ok",
        "env": settings.app_env,
        "datastore": "firestore" if settings.firebase_enabled else "local_json_dev_store",
        "llm_configured": bool(settings.gemini_api_key),
        "ocr_provider": settings.ocr_provider,
    }


@app.on_event("startup")
def on_startup():
    from app.firebase.store import get_db
    get_db()
    print("[main] SmartAdmin AI backend ready.")
