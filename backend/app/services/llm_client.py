"""
Thin shared wrapper around the Gemini API (`google-genai` SDK — the
current, maintained package; NOT the deprecated `google-generativeai`).

Both extraction_service.py and copilot_service.py call `generate()`
instead of importing the SDK directly, so there's exactly one place that
knows how to talk to Gemini, one place that handles auth/retries, and one
place to swap providers again in the future.

Returns None (rather than raising) on any failure — every caller already
has a deterministic, clearly-labelled fallback path for when the LLM is
unavailable, so a network hiccup or bad key degrades gracefully instead
of 500ing the request.
"""
from app.config import get_settings

_client = None
_client_key = None


def _get_client():
    """Lazily builds (and caches) a genai.Client for the currently
    configured API key. Re-creates it if the key changes at runtime
    (e.g. tests that monkeypatch settings)."""
    global _client, _client_key
    settings = get_settings()
    if not settings.gemini_api_key:
        return None
    if _client is not None and _client_key == settings.gemini_api_key:
        return _client

    from google import genai
    _client = genai.Client(api_key=settings.gemini_api_key)
    _client_key = settings.gemini_api_key
    return _client


def generate(system: str, user_message: str, max_tokens: int = 800) -> str | None:
    """Single-turn generation with a system instruction. Returns the raw
    text response, or None if no API key is configured or the call fails."""
    settings = get_settings()
    client = _get_client()
    if not client:
        return None

    try:
        from google.genai import types
        response = client.models.generate_content(
            model=settings.llm_model,
            contents=user_message,
            config=types.GenerateContentConfig(
                system_instruction=system,
                max_output_tokens=max_tokens,
                temperature=0.2,
                automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
            ),
        )
        text = (response.text or "").strip()
        return text or None
    except Exception as exc:
        print(f"[llm_client] Gemini call failed: {exc}")
        return None
