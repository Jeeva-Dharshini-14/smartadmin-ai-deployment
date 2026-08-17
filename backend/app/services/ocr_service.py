"""
OCR abstraction.

`extract_text(file_bytes, file_name)` is the single entry point the rest of
the app calls. Two providers exist, selected via OCR_PROVIDER in
backend/.env:

- "tesseract" (real OCR): pytesseract + pdf2image/Poppler. Explicitly
  configurable for Windows via TESSERACT_CMD and POPPLER_PATH — see
  backend/.env.example. If real OCR fails for any reason (Tesseract not
  found, Poppler not found, corrupt file, blank page, ...) this raises
  OCRProcessingError with a clear, actionable message. It NEVER silently
  substitutes fake/sample data — callers (document_service, the API layer)
  must surface the error to the admin instead of pretending the upload
  succeeded.

- "dev" (explicit opt-in, no native dependencies): reads the raw bytes as
  UTF-8 text when possible — this is what lets the plain-text files in
  /sample_documents exercise the rest of the pipeline without installing
  Tesseract/Poppler at all. This is only used when the operator has
  deliberately set OCR_PROVIDER=dev; it is not something the app falls
  back into automatically when real OCR breaks.
"""
import io
import os
import shutil

from app.config import get_settings


class OCRProcessingError(Exception):
    """Raised whenever real OCR cannot produce text for a document.
    Always carries a human-readable `message` and, where useful, a `hint`
    with the concrete fix. Callers must propagate this as a clear error
    response — never catch-and-fake."""

    def __init__(self, message: str, hint: str | None = None):
        self.message = message
        self.hint = hint
        super().__init__(message)


_POPPLER_WINDOWS_HINT = (
    "Windows fix: download a Poppler release for Windows "
    "(e.g. https://github.com/oschwartz10612/poppler-windows/releases), "
    "unzip it anywhere, then either (a) add its `Library\\bin` folder to "
    "your system PATH and restart your terminal, or (b) set POPPLER_PATH "
    "in backend/.env to that folder, e.g.\n"
    r'  POPPLER_PATH=C:\poppler-24.08.0\Library\bin'
)
_POPPLER_LINUX_HINT = "Linux fix: sudo apt-get install poppler-utils"
_POPPLER_MAC_HINT = "macOS fix: brew install poppler"

_TESSERACT_WINDOWS_HINT = (
    "Windows fix: confirm Tesseract is installed at "
    r'"C:\Program Files\Tesseract-OCR\tesseract.exe"'
    " (or wherever you installed it), then set TESSERACT_CMD in "
    "backend/.env to that exact path, e.g.\n"
    r'  TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe'
)


def _configure_tesseract():
    """Points pytesseract at the configured Tesseract executable. Returns
    the configured pytesseract module."""
    import pytesseract

    settings = get_settings()
    cmd = settings.tesseract_cmd.strip()

    if cmd:
        if not os.path.exists(cmd):
            raise OCRProcessingError(
                f"TESSERACT_CMD is set to '{cmd}' but no file exists at that path.",
                hint=_TESSERACT_WINDOWS_HINT,
            )
        pytesseract.pytesseract.tesseract_cmd = cmd
        return pytesseract

    if os.name == "nt":
        # No TESSERACT_CMD configured — try the standard Windows install
        # location before giving up, since this is the documented default.
        default_win = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
        if os.path.exists(default_win):
            pytesseract.pytesseract.tesseract_cmd = default_win
        elif not shutil.which("tesseract"):
            raise OCRProcessingError(
                "Tesseract executable not found. Checked TESSERACT_CMD (unset), the "
                f"default Windows install path ({default_win}), and PATH.",
                hint=_TESSERACT_WINDOWS_HINT,
            )
    elif not shutil.which("tesseract"):
        raise OCRProcessingError(
            "Tesseract executable not found on PATH.",
            hint="Install it (e.g. `sudo apt-get install tesseract-ocr` on Linux, "
                 "`brew install tesseract` on macOS) or set TESSERACT_CMD in backend/.env.",
        )

    return pytesseract


def _poppler_path() -> str | None:
    """Returns an explicit poppler bin directory to pass to pdf2image, or
    None to let pdf2image find `pdftoppm`/`pdfinfo` on PATH itself."""
    settings = get_settings()
    configured = settings.poppler_path.strip()
    if configured:
        if not os.path.isdir(configured):
            raise OCRProcessingError(
                f"POPPLER_PATH is set to '{configured}' but that folder does not exist.",
                hint=_POPPLER_WINDOWS_HINT if os.name == "nt" else _POPPLER_LINUX_HINT,
            )
        return configured
    return None  # rely on PATH; convert_from_bytes will raise its own clear error if missing


def _platform_poppler_hint() -> str:
    if os.name == "nt":
        return _POPPLER_WINDOWS_HINT
    if os.uname().sysname == "Darwin":  # pragma: no cover
        return _POPPLER_MAC_HINT
    return _POPPLER_LINUX_HINT


def _tesseract_extract(file_bytes: bytes, file_name: str) -> str:
    pytesseract = _configure_tesseract()

    if file_name.lower().endswith(".pdf"):
        from pdf2image import convert_from_bytes
        from pdf2image.exceptions import (
            PDFInfoNotInstalledError,
            PDFPageCountError,
            PDFSyntaxError,
        )

        poppler_path = _poppler_path()
        try:
            pages = convert_from_bytes(file_bytes, poppler_path=poppler_path)
        except (PDFInfoNotInstalledError, PDFPageCountError) as exc:
            # This is exactly the "Unable to get page count. Is poppler
            # installed and in PATH?" failure — surface it clearly instead
            # of silently degrading to fake data.
            raise OCRProcessingError(
                "Poppler is not installed or not discoverable. pdf2image needs Poppler's "
                "pdftoppm/pdfinfo utilities installed separately from the Python packages "
                "to rasterize PDF pages before Tesseract can read them.",
                hint=_platform_poppler_hint(),
            ) from exc
        except PDFSyntaxError as exc:
            raise OCRProcessingError(
                "The uploaded file could not be parsed as a valid PDF.",
                hint="Confirm the file isn't corrupted and is actually a PDF (not renamed).",
            ) from exc

        if not pages:
            raise OCRProcessingError(
                "PDF converted to zero pages — the file may be empty or corrupt."
            )

        text = "\n".join(pytesseract.image_to_string(page) for page in pages)
    else:
        from PIL import Image, UnidentifiedImageError

        try:
            image = Image.open(io.BytesIO(file_bytes))
        except UnidentifiedImageError as exc:
            raise OCRProcessingError(
                f"'{file_name}' could not be read as an image.",
                hint="Supported formats: PDF, JPG, PNG.",
            ) from exc
        text = pytesseract.image_to_string(image)

    if not text.strip():
        raise OCRProcessingError(
            "Tesseract ran successfully but extracted no text. The document may be blank, "
            "scanned at very low resolution, rotated, or a photo of a screen.",
            hint="Try re-scanning at 300dpi or higher, right-side up.",
        )
    return text


def _dev_extract(file_bytes: bytes, file_name: str) -> str:
    try:
        text = file_bytes.decode("utf-8")
        if text.strip():
            return text
    except UnicodeDecodeError:
        pass
    return ""


def extract_text(file_bytes: bytes, file_name: str) -> dict:
    """Returns {"text": str, "provider": str, "fallback": bool}.

    Raises OCRProcessingError when OCR_PROVIDER=tesseract and real OCR
    cannot process the file — this is intentional and must NOT be caught
    here and papered over with fake data. Catch it at the API boundary
    (see app/api/documents.py) and return a clear error response instead.
    """
    settings = get_settings()
    provider = settings.ocr_provider

    if provider == "tesseract":
        text = _tesseract_extract(file_bytes, file_name)  # raises OCRProcessingError on failure
        return {"text": text, "provider": "tesseract", "fallback": False}

    # provider == "dev": a deliberate, explicit developer choice — not a
    # silent failure fallback. Used to exercise the pipeline against the
    # plain-text files in /sample_documents without installing Tesseract.
    text = _dev_extract(file_bytes, file_name)
    return {"text": text, "provider": "dev", "fallback": True}
