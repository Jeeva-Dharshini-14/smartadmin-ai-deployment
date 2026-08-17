"""
Owns the full document pipeline described in the brief:

  upload -> Firebase Storage -> OCR -> LLM extraction -> confidence
  scores -> stored in Firestore -> appears in Review Queue -> verify
  -> (for leave documents) triggers conflict detection

Nothing here uses setTimeout/sleep to fake progress — every stage is a
real function call and the response reflects genuine OCR/LLM output (or
the explicitly-labelled dev fallback if no API key/OCR engine is
configured).
"""
from datetime import datetime

from app.config import get_settings
from app.firebase.store import get_db
from app.services import activity_service, extraction_service, ocr_service, storage_service, teacher_service


def list_documents(status: str | None = None) -> list[dict]:
    docs = get_db().collection("documents").list()
    if status:
        docs = [d for d in docs if d["status"] == status]
    return sorted(docs, key=lambda d: d.get("uploaded_at", ""), reverse=True)


def get_document(doc_id: str) -> dict | None:
    return get_db().collection("documents").get(doc_id)


def upload_document(file_bytes: bytes, file_name: str, content_type: str, document_type: str) -> dict:
    db = get_db()
    settings = get_settings()

    # 1. Store the file
    stored = storage_service.save_file(file_bytes, file_name, content_type)

    # 2. OCR — raises ocr_service.OCRProcessingError if real OCR fails
    # (missing Poppler/Tesseract, corrupt file, blank page, ...). This is
    # intentionally NOT caught here: the file is already safely stored in
    # step 1, but no document/extraction record is created, and the error
    # propagates up to the API layer (see app/api/documents.py) to be
    # returned to the admin as a clear failure — never silently swapped
    # for fake extracted data.
    ocr_result = ocr_service.extract_text(file_bytes, file_name)
    print(f"[document_service] OCR ({ocr_result['provider']}) extracted "
          f"{len(ocr_result['text'])} chars from {file_name}. Preview:\n"
          f"{'-' * 40}\n{ocr_result['text'][:500]}\n{'-' * 40}")

    # 3. LLM structured extraction
    extraction = extraction_service.extract_fields(document_type, ocr_result["text"], file_name)
    fields = extraction["fields"]

    confidences = [f["confidence"] for f in fields] or [0.0]
    avg_confidence = round(sum(confidences) / len(confidences), 2)
    # Every upload lands in the Review Queue — AI assists extraction, but a
    # human always verifies before it touches school records (even fields
    # above the confidence threshold still need a human sign-off).

    document = db.collection("documents").create({
        "type": document_type,
        "file_name": file_name,
        "file_url": stored["url"],
        "storage_provider": stored["provider"],
        "ocr_provider": ocr_result["provider"],
        "extraction_fallback": extraction["fallback"],
        # Full raw OCR text is kept on the document record — not shown in
        # the Review Queue UI, but visible via GET/POST responses (e.g. in
        # Swagger) so you can always see exactly what Tesseract read and
        # diagnose why a field wasn't picked up, instead of guessing.
        "ocr_text": ocr_result["text"],
        "uploaded_at": datetime.now().isoformat(timespec="seconds"),
        "status": "review_required",
        "confidence_avg": avg_confidence,
        "verification": "pending",
        "fields": fields,
    })

    activity_service.log(
        "document_uploaded",
        f"{document_type.replace('_', ' ').title()} uploaded — {file_name}",
        entity=document["id"],
    )
    activity_service.log(
        "ai_extraction_completed",
        f"AI extraction completed for {file_name} — {len(fields)} field(s), "
        f"{int(avg_confidence * 100)}% average confidence",
        entity=document["id"],
    )
    return document


def verify_document(doc_id: str, edits: list[dict] | None = None, user: str = "Anitha Rao") -> dict | None:
    db = get_db()
    document = db.collection("documents").get(doc_id)
    if not document:
        return None

    fields = document["fields"]
    if edits:
        edit_map = {e["key"]: e["value"] for e in edits}
        fields = [{**f, "value": edit_map.get(f["key"], f["value"])} for f in fields]

    document = db.collection("documents").update(doc_id, {
        "status": "verified", "verification": "verified", "fields": fields,
    })
    activity_service.log(
        "document_verified", f"{document['file_name']} verified by {user}", user=user, entity=doc_id,
    )

    conflict = None
    if document["type"] == "leave":
        conflict = _apply_leave(document, user)

    return {"document": document, "conflict": conflict}


def reject_document(doc_id: str, reason: str | None = None, user: str = "Anitha Rao") -> dict | None:
    db = get_db()
    document = db.collection("documents").update(doc_id, {
        "status": "rejected", "verification": "rejected", "rejection_reason": reason,
    })
    if not document:
        return None
    activity_service.log(
        "document_rejected", f"{document['file_name']} rejected by {user}"
        + (f" — {reason}" if reason else ""), user=user, entity=doc_id,
    )
    return document


def _apply_leave(document: dict, user: str) -> dict | None:
    """Marks the named teacher absent and runs conflict detection —
    this is the exact 'verify -> conflict detected' step of the demo."""
    field_map = {f["key"]: f["value"] for f in document["fields"]}
    teacher_name = field_map.get("teacher_name")
    if not teacher_name:
        return None

    teacher = teacher_service.get_teacher_by_name(teacher_name)
    if not teacher:
        return None

    teacher_service.set_teacher_status(teacher["id"], "on_leave")

    from app.services import conflict_service
    return conflict_service.detect_for_teacher(teacher["id"])
