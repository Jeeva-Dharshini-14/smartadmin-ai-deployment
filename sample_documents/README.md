# Sample documents

Plain-text stand-ins for scanned PDFs/images, used to exercise the full
Upload → OCR → AI Extraction pipeline without needing real scanned files.

The dev-mode OCR provider (`OCR_PROVIDER=dev` in backend/.env) reads these
as UTF-8 text directly — real deployments would instead point
`OCR_PROVIDER=tesseract` at actual scanned PDFs/images.

Try one from the Upload Document modal:
1. Choose document type "Leave Application"
2. Upload `Ravi_Kumar_Leave.txt`
3. Watch it land in the Review Queue with real extracted fields and
   confidence scores
4. Verify it → the conflict detection engine fires automatically
