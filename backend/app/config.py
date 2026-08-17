"""
Centralised application configuration.

Everything is read from environment variables (see .env.example). Every
setting has a safe default so the API is runnable with zero configuration
in local/dev mode, while still supporting a full production Firebase + LLM
setup once real credentials are supplied.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    cors_origins: str = "http://localhost:5173"

    # Data store
    firebase_enabled: bool = False
    firebase_project_id: str = ""
    firebase_credentials_json: str = "./firebase-service-account.json"
    firebase_storage_bucket: str = ""

    # AI (Gemini)
    gemini_api_key: str = ""
    llm_model: str = "gemini-2.0-flash"

    # OCR
    ocr_provider: str = "dev"
    # Full path to tesseract.exe (Windows) / tesseract binary (Linux/Mac).
    # Example (Windows): C:\Program Files\Tesseract-OCR\tesseract.exe
    # Leave blank on Linux/Mac if `tesseract` is already on PATH.
    tesseract_cmd: str = ""
    # Full path to Poppler's `bin` folder (Windows only — pdf2image shells
    # out to Poppler's pdftoppm/pdfinfo to rasterize PDF pages before OCR).
    # Example: C:\poppler-24.08.0\Library\bin
    # Leave blank on Linux/Mac once `poppler-utils` is installed (pdftoppm
    # will already be on PATH).
    poppler_path: str = ""

    # Review queue
    confidence_threshold: float = 0.80

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
