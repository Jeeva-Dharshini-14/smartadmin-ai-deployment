from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.schemas.common import RejectDocumentRequest, VerifyDocumentRequest
from app.services import document_service
from app.services.ocr_service import OCRProcessingError
from app.utils.security import get_current_user

router = APIRouter(prefix="/api/documents", tags=["documents"])

ALLOWED_TYPES = {"leave", "admission", "fee_receipt", "transfer_certificate"}


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    document_type: str = Form(...),
    user=Depends(get_current_user),
):
    if document_type not in ALLOWED_TYPES:
        raise HTTPException(400, f"document_type must be one of {sorted(ALLOWED_TYPES)}")
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(400, "Uploaded file is empty")

    try:
        document = document_service.upload_document(file_bytes, file.filename, file.content_type, document_type)
    except OCRProcessingError as exc:
        # Real OCR failed — return a clear, actionable error instead of a
        # 200 response full of fake extracted data. 422 = the request was
        # well-formed but the file couldn't actually be processed.
        raise HTTPException(
            status_code=422,
            detail={
                "error": "ocr_processing_failed",
                "message": exc.message,
                "hint": exc.hint,
                "ocr_provider": "tesseract",
            },
        )
    return document


@router.get("")
def list_documents(status: str | None = None, user=Depends(get_current_user)):
    return document_service.list_documents(status=status)


@router.get("/{doc_id}")
def get_document(doc_id: str, user=Depends(get_current_user)):
    doc = document_service.get_document(doc_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    return doc


@router.put("/{doc_id}")
def update_document(doc_id: str, patch: dict, user=Depends(get_current_user)):
    from app.firebase.store import get_db
    updated = get_db().collection("documents").update(doc_id, patch)
    if not updated:
        raise HTTPException(404, "Document not found")
    return updated


@router.post("/{doc_id}/verify")
def verify_document(doc_id: str, body: VerifyDocumentRequest, user=Depends(get_current_user)):
    result = document_service.verify_document(
        doc_id, edits=[e.model_dump() for e in body.edits], user=user["name"]
    )
    if not result:
        raise HTTPException(404, "Document not found")
    return result


@router.post("/{doc_id}/reject")
def reject_document(doc_id: str, body: RejectDocumentRequest, user=Depends(get_current_user)):
    doc = document_service.reject_document(doc_id, reason=body.reason, user=user["name"])
    if not doc:
        raise HTTPException(404, "Document not found")
    return doc
