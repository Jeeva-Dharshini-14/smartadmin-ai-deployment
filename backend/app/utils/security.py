"""
Lightweight auth dependency for FastAPI routes.

Production path: the frontend signs in with Firebase Authentication and
sends the ID token as `Authorization: Bearer <token>`; this dependency
verifies it with firebase_admin.auth.

Dev fallback: when FIREBASE_ENABLED=false (no service account configured),
tokens aren't cryptographically verifiable server-side, so any bearer
token — or no token at all — is accepted and mapped to the seeded demo
admin. This keeps local development unblocked while the real auth wiring
is already in place for when credentials are added.

IMPORTANT: this fallback is gated ONLY on `firebase_enabled`, never on
`app_env`. An earlier version of this function checked `app_env ==
"development"` instead, which meant a backend with FIREBASE_ENABLED=true
would still silently authenticate requests carrying no Authorization
header at all (APP_ENV defaults to "development" and nothing in
.env.example changes that) — a real security bug, not just a confusing
error message. Once FIREBASE_ENABLED=true, every request is verified
against real Firebase, full stop; there is no environment flag that
bypasses that.
"""
from fastapi import Header, HTTPException

from app.config import get_settings


def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    settings = get_settings()

    if not settings.firebase_enabled:
        # Dev fallback — no real Firebase project configured, so there is
        # nothing to cryptographically verify against. Any request (with
        # or without a bearer token) maps to the seeded demo admin.
        return {"uid": "dev-admin", "email": "admin@greenwood.edu", "name": "Anitha Rao"}

    # Firebase IS enabled — real verification is mandatory from here on,
    # regardless of APP_ENV.
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")

    token = authorization.split(" ", 1)[1]

    if token == "dev-token":
        # This exact string is what the frontend sends when ITS OWN
        # VITE_FIREBASE_* env vars are unset (see frontend/src/context/
        # AuthContext.jsx) — i.e. the frontend is still running in local
        # dev-auth mode while the backend has real Firebase enabled. This
        # is a configuration mismatch between the two .env files, not an
        # expired/invalid token, so it gets a distinct, actionable error.
        raise HTTPException(
            status_code=401,
            detail="Backend has FIREBASE_ENABLED=true but received the frontend's local "
                   "dev-mode placeholder token. Set VITE_FIREBASE_API_KEY, "
                   "VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID "
                   "in frontend/.env to the same Firebase project as the backend, then log in again.",
        )

    try:
        from firebase_admin import auth
        decoded = auth.verify_id_token(token)
        return {"uid": decoded["uid"], "email": decoded.get("email"), "name": decoded.get("name", "Admin")}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid or expired Firebase ID token: {exc}")
