"""
Structured information extraction.

`extract_fields(document_type, ocr_text, file_name)` returns
{"fields": [...], "fallback": bool}.

Path 1 — LLM (preferred): calls the Gemini API with a strict "return
JSON only" system prompt, then validates the shape of what comes back
before it is ever stored (`_validate_payload`) — a malformed or truncated
response is rejected rather than silently trusted.

Path 2 — heuristic label parser (used when no GEMINI_API_KEY is
configured, but real OCR text IS available): parses the actual OCR text
with the same "Label: value" patterns the school's own document templates
use (see /sample_documents). This still returns REAL values extracted
from the REAL document — never fabricated placeholders — just with lower,
honestly-reported confidence than an LLM would give, and any field it
can't find is explicitly marked "Not found in document" rather than
guessed.

There is deliberately no path that returns fake sample values (e.g.
"Ravi Kumar", "FR-0000") for a real uploaded document. That canned data
now only ever appears in OCR_PROVIDER=dev's own bundled sample text — see
ocr_service.py — and even then it's parsed by the same heuristic path
below, not hardcoded here.
"""
import json
import re

from app.config import get_settings
from app.services import llm_client

FIELD_SPECS = {
    "leave": [
        ("teacher_name", "Teacher"),
        ("start_date", "Leave Date"),
        ("end_date", "End Date"),
        ("reason", "Reason"),
    ],
    "admission": [
        ("student_name", "Student Name"),
        ("class_applied", "Class Applied"),
        ("guardian_name", "Guardian Name"),
        ("contact_number", "Contact Number"),
    ],
    "fee_receipt": [
        ("student_name", "Student Name"),
        ("amount_paid", "Amount Paid"),
        ("receipt_no", "Receipt No."),
        ("payment_mode", "Payment Mode"),
    ],
    "transfer_certificate": [
        ("student_name", "Student Name"),
        ("last_class", "Last Class"),
        ("reason", "Reason for Transfer"),
    ],
}

# Regex patterns matched against real OCR text for the heuristic (no-LLM)
# path. Each field maps to an ORDERED LIST of alternative label patterns —
# real-world documents phrase things differently ("Amount:" vs "Amount
# Paid:" vs "Fee Paid:"), so the first pattern that matches wins. Written
# to tolerate common OCR noise (extra spaces, ":" sometimes read as ";" or
# dropped entirely).
#
# NOTE: this is inherently a best-effort stopgap for documents that don't
# match ANY of these patterns — see the module docstring. Configuring
# GEMINI_API_KEY handles arbitrary real-world layouts far more reliably
# than adding more regexes here ever will.
FIELD_PATTERNS = {
    "teacher_name": [
        r"Teacher\s*Name\s*[:;]?\s*(.+)",
        r"Teacher\s*[:;]\s*(.+)",
        r"Name\s*of\s*Teacher\s*[:;]?\s*(.+)",
        r"Staff\s*Name\s*[:;]?\s*(.+)",
    ],
    "start_date": [
        r"Date\s*of\s*Leave\s*[:;]?\s*(.+)",
        r"Leave\s*Date\s*[:;]?\s*(.+)",
        r"From\s*Date\s*[:;]?\s*(.+)",
        r"Start\s*Date\s*[:;]?\s*(.+)",
    ],
    "end_date": [
        r"Date\s*of\s*Leave\s*[:;]?\s*(.+)",
        r"To\s*Date\s*[:;]?\s*(.+)",
        r"End\s*Date\s*[:;]?\s*(.+)",
    ],
    "reason": [
        r"Reason\s*for\s*(?:Leave|Transfer|Absence)\s*[:;]?\s*(.+)",
        r"Reason\s*[:;]\s*(.+)",
    ],
    "student_name": [
        r"Student\s*Name\s*[:;]?\s*(.+)",
        r"Name\s*of\s*(?:the\s*)?Student\s*[:;]?\s*(.+)",
        r"Pupil\s*Name\s*[:;]?\s*(.+)",
        r"(?:^|\n)\s*Name\s*[:;]\s*(.+)",
    ],
    "class_applied": [
        r"Class\s*Applied(?:\s*For)?\s*[:;]?\s*(.+)",
        r"Applying\s*for\s*Class\s*[:;]?\s*(.+)",
        r"Grade\s*(?:Applied)?\s*[:;]?\s*(.+)",
    ],
    "guardian_name": [
        r"Guardian\s*Name\s*[:;]?\s*(.+)",
        r"Parent\s*/?\s*Guardian\s*Name\s*[:;]?\s*(.+)",
        r"Father'?s?\s*Name\s*[:;]?\s*(.+)",
        r"Mother'?s?\s*Name\s*[:;]?\s*(.+)",
    ],
    "contact_number": [
        r"Contact\s*Number\s*[:;]?\s*(.+)",
        r"Phone\s*(?:Number|No\.?)?\s*[:;]?\s*(.+)",
        r"Mobile\s*(?:Number|No\.?)?\s*[:;]?\s*(.+)",
    ],
    "amount_paid": [
        r"Amount\s*Paid\s*[:;]?\s*(.+)",
        r"Fee\s*Paid\s*[:;]?\s*(.+)",
        r"Total\s*Amount\s*[:;]?\s*(.+)",
        r"Amount\s*[:;]\s*(.+)",
        r"Rs\.?\s*/?\s*Amount\s*[:;]?\s*(.+)",
    ],
    "receipt_no": [
        r"Receipt\s*No\.?\s*[:;]?\s*(.+)",
        r"Receipt\s*Number\s*[:;]?\s*(.+)",
        r"Bill\s*No\.?\s*[:;]?\s*(.+)",
        r"Invoice\s*No\.?\s*[:;]?\s*(.+)",
        r"Ref(?:erence)?\.?\s*No\.?\s*[:;]?\s*(.+)",
    ],
    "payment_mode": [
        r"Payment\s*Mode\s*[:;]?\s*(.+)",
        r"Mode\s*of\s*Payment\s*[:;]?\s*(.+)",
        r"Payment\s*Method\s*[:;]?\s*(.+)",
        r"Paid\s*(?:Via|By)\s*[:;]?\s*(.+)",
    ],
    "last_class": [
        r"Last\s*Class(?:\s*Attended)?\s*[:;]?\s*(.+)",
        r"Class\s*Last\s*Attended\s*[:;]?\s*(.+)",
        r"Studying\s*in\s*[:;]?\s*(.+)",
    ],
}

SYSTEM_PROMPT = """You are a document information extraction engine for a school \
administration system. You will be given raw OCR text from a scanned school \
document and its declared document_type. Extract the requested fields.

Respond with ONLY a JSON object, no prose, no markdown fences, in this exact shape:
{{"fields": [{{"key": "<field_key>", "value": "<extracted value as plain text>", \
"confidence": <float 0.0-1.0>}}, ...]}}

Rules:
- Include every field key listed below, even if you must set confidence low \
because the text is unclear or the field is missing.
- confidence reflects how certain you are the extracted value is correct, based \
on legibility and context — not a constant number.
- Never invent a value with high confidence. If uncertain, give your best guess \
and a low confidence score instead.

Fields required for document_type="{doc_type}": {fields}
"""


def _validate_payload(payload: dict, expected_keys: set[str]) -> bool:
    if not isinstance(payload, dict) or "fields" not in payload:
        return False
    fields = payload["fields"]
    if not isinstance(fields, list) or not fields:
        return False
    for f in fields:
        if not isinstance(f, dict):
            return False
        if not {"key", "value", "confidence"}.issubset(f.keys()):
            return False
        if not isinstance(f["confidence"], (int, float)):
            return False
        if not (0.0 <= float(f["confidence"]) <= 1.0):
            return False
    returned_keys = {f["key"] for f in fields}
    return expected_keys.issubset(returned_keys)


def _call_llm(document_type: str, ocr_text: str) -> dict | None:
    settings = get_settings()
    if not settings.gemini_api_key:
        return None

    field_defs = FIELD_SPECS.get(document_type, [])
    expected_keys = {k for k, _ in field_defs}
    system = SYSTEM_PROMPT.format(
        doc_type=document_type,
        fields=", ".join(f'"{k}"' for k in expected_keys),
    )

    raw = llm_client.generate(system, f"OCR TEXT:\n{ocr_text[:6000]}", max_tokens=800)
    if raw is None:
        return None

    try:
        raw = re.sub(r"^```(json)?|```$", "", raw.strip(), flags=re.MULTILINE).strip()
        payload = json.loads(raw)
    except Exception as exc:
        print(f"[extraction_service] Gemini returned invalid JSON: {exc}")
        return None

    if not _validate_payload(payload, expected_keys):
        print("[extraction_service] Gemini payload failed schema validation — discarding.")
        return None
    return payload


def _heuristic_extract(document_type: str, ocr_text: str) -> dict:
    """No-LLM fallback that parses REAL values out of the REAL OCR text
    using label patterns. Never returns fabricated/placeholder data — a
    field that isn't found in the text is reported as not found, with a
    low confidence score, rather than guessed."""
    field_defs = FIELD_SPECS.get(document_type, [])
    fields = []
    for key, _label in field_defs:
        patterns = FIELD_PATTERNS.get(key, [])
        value = None
        for pattern in patterns:
            match = re.search(pattern, ocr_text, flags=re.IGNORECASE)
            if not match:
                continue
            candidate = match.group(1).strip().strip(".").strip()
            # OCR sometimes runs the next line's label onto the same line —
            # trim at the next recognizable "Label:" boundary if present.
            candidate = re.split(r"\s{2,}[A-Z][a-zA-Z ]{2,20}:", candidate)[0].strip()
            # Guard against matching a printed template/options line rather
            # than an actually-filled-in value, e.g. a form that prints
            # "Payment Mode: Cash / UPI / Bank Transfer" as the label itself
            # with no box ticked — a "/" separating 2+ options with no other
            # content is a strong signal nothing was actually selected.
            if candidate.count("/") >= 2 and len(candidate.split()) <= 8:
                continue
            if candidate:
                value = candidate
                break
        if value:
            fields.append({"key": key, "value": value, "confidence": 0.78})
        else:
            fields.append({"key": key, "value": "Not found in document", "confidence": 0.3})
    return {"fields": fields}


def extract_fields(document_type: str, ocr_text: str, file_name: str) -> dict:
    """Returns {"fields": [...], "fallback": bool}.

    fallback=True means "not an LLM extraction" (either the heuristic
    label-parser ran, or there was no text at all) — it does NOT mean the
    values are fake. Only the empty-OCR-text branch below returns
    admittedly-empty placeholders, and even those are labelled
    "Not found in document" rather than invented names/numbers.
    """
    field_defs = FIELD_SPECS.get(document_type, [])
    label_map = {k: label for k, label in field_defs}

    payload = None
    fallback = True

    if ocr_text.strip():
        payload = _call_llm(document_type, ocr_text)
        if payload:
            fallback = False
        else:
            payload = _heuristic_extract(document_type, ocr_text)
    else:
        # No OCR text at all (only reachable via explicit OCR_PROVIDER=dev
        # on a binary file it can't decode as UTF-8 — real "tesseract"
        # provider raises OCRProcessingError before ever reaching here).
        payload = {
            "fields": [
                {"key": key, "value": "Not found in document", "confidence": 0.0}
                for key, _label in field_defs
            ]
        }

    fields = [
        {
            "key": f["key"],
            "label": label_map.get(f["key"], f["key"].replace("_", " ").title()),
            "value": str(f["value"]),
            "confidence": round(float(f["confidence"]), 2),
        }
        for f in payload["fields"]
    ]
    return {"fields": fields, "fallback": fallback}
