"""
File storage abstraction mirroring the store.py pattern: Firebase Storage
when configured, a local `backend/uploads/` folder as the dev fallback.
Returns a stable identifier the frontend can use to reference the file.
"""
import os
import uuid
from pathlib import Path

from app.config import get_settings

_LOCAL_UPLOAD_DIR = Path(__file__).parent.parent.parent / "uploads"


def save_file(file_bytes: bytes, file_name: str, content_type: str) -> dict:
    """Returns {"url": str, "path": str, "provider": str}."""
    settings = get_settings()
    ext = Path(file_name).suffix
    key = f"documents/{uuid.uuid4().hex[:10]}{ext}"

    if settings.firebase_enabled and settings.firebase_storage_bucket:
        try:
            from firebase_admin import storage
            bucket = storage.bucket()
            blob = bucket.blob(key)
            blob.upload_from_string(file_bytes, content_type=content_type)
            blob.make_public()
            return {"url": blob.public_url, "path": key, "provider": "firebase_storage"}
        except Exception as exc:
            print(f"[storage_service] Firebase Storage upload failed ({exc}); using local fallback.")

    _LOCAL_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    local_path = _LOCAL_UPLOAD_DIR / key.replace("documents/", "")
    local_path.write_bytes(file_bytes)
    return {"url": f"/uploads/{local_path.name}", "path": str(local_path), "provider": "local_disk"}
