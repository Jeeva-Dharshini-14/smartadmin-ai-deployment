"""
Datastore abstraction layer.

Every service in this codebase talks to the database through `get_db()`,
which returns an object exposing `.collection(name)`. Each collection
exposes the same small interface regardless of backend:

    collection.list() -> list[dict]
    collection.get(doc_id) -> dict | None
    collection.create(data, doc_id=None) -> dict   (dict includes "id")
    collection.update(doc_id, patch) -> dict | None
    collection.delete(doc_id) -> bool

Two implementations exist:

- FirestoreCollection / FirestoreDB: real Google Cloud Firestore, used
  when settings.firebase_enabled is True and a service account is
  reachable.
- LocalCollection / LocalJSONDB: a zero-setup development fallback that
  persists to app/firebase/local_data.json. It is a clearly marked dev
  fallback (see README) so the whole application is exercisable without
  any cloud credentials, while every calling service is written against
  the exact same interface Firestore will provide.

Swapping from local to real Firestore requires no changes anywhere else
in the codebase — only FIREBASE_ENABLED=true and valid credentials.
"""
from __future__ import annotations

import json
import os
import threading
import uuid
from pathlib import Path
from typing import Any, Callable, Optional

from app.config import get_settings

_LOCAL_DATA_PATH = Path(__file__).parent / "local_data.json"
_lock = threading.Lock()


# ---------------------------------------------------------------------------
# Local JSON fallback implementation
# ---------------------------------------------------------------------------
class LocalCollection:
    def __init__(self, db: "LocalJSONDB", name: str):
        self._db = db
        self._name = name

    def list(self) -> list[dict]:
        return list(self._db.data.get(self._name, {}).values())

    def get(self, doc_id: str) -> Optional[dict]:
        return self._db.data.get(self._name, {}).get(doc_id)

    def create(self, data: dict, doc_id: str | None = None) -> dict:
        with _lock:
            doc_id = doc_id or str(uuid.uuid4())[:8]
            record = {**data, "id": doc_id}
            self._db.data.setdefault(self._name, {})[doc_id] = record
            self._db.save()
            return record

    def update(self, doc_id: str, patch: dict) -> Optional[dict]:
        with _lock:
            bucket = self._db.data.setdefault(self._name, {})
            if doc_id not in bucket:
                return None
            bucket[doc_id] = {**bucket[doc_id], **patch, "id": doc_id}
            self._db.save()
            return bucket[doc_id]

    def delete(self, doc_id: str) -> bool:
        with _lock:
            bucket = self._db.data.setdefault(self._name, {})
            if doc_id in bucket:
                del bucket[doc_id]
                self._db.save()
                return True
            return False

    def find(self, predicate: Callable[[dict], bool]) -> list[dict]:
        return [d for d in self.list() if predicate(d)]


class LocalJSONDB:
    """A tiny file-backed document store that mimics Firestore's shape."""

    def __init__(self, path: Path = _LOCAL_DATA_PATH):
        self.path = path
        self.data: dict[str, dict[str, dict]] = {}
        self._load()

    def _load(self):
        if self.path.exists():
            try:
                self.data = json.loads(self.path.read_text())
                return
            except json.JSONDecodeError:
                pass
        self.data = {}

    def save(self):
        self.path.write_text(json.dumps(self.data, indent=2, default=str))

    def collection(self, name: str) -> LocalCollection:
        return LocalCollection(self, name)

    def reset(self, seed: dict[str, dict[str, dict]]):
        self.data = seed
        self.save()


# ---------------------------------------------------------------------------
# Real Firestore implementation
# ---------------------------------------------------------------------------
class FirestoreCollection:
    def __init__(self, client, name: str):
        self._ref = client.collection(name)

    def list(self) -> list[dict]:
        return [{**doc.to_dict(), "id": doc.id} for doc in self._ref.stream()]

    def get(self, doc_id: str) -> Optional[dict]:
        snap = self._ref.document(doc_id).get()
        if not snap.exists:
            return None
        return {**snap.to_dict(), "id": snap.id}

    def create(self, data: dict, doc_id: str | None = None) -> dict:
        if doc_id:
            self._ref.document(doc_id).set(data)
            return {**data, "id": doc_id}
        _, ref = self._ref.add(data)
        return {**data, "id": ref.id}

    def update(self, doc_id: str, patch: dict) -> Optional[dict]:
        doc_ref = self._ref.document(doc_id)
        if not doc_ref.get().exists:
            return None
        doc_ref.update(patch)
        return self.get(doc_id)

    def delete(self, doc_id: str) -> bool:
        self._ref.document(doc_id).delete()
        return True

    def find(self, predicate: Callable[[dict], bool]) -> list[dict]:
        # Firestore compound querying is intentionally not modelled here;
        # for a hackathon-scale dataset, filtering client-side after list()
        # keeps the query surface identical to LocalCollection.find().
        return [d for d in self.list() if predicate(d)]


class FirestoreDB:
    def __init__(self):
        import firebase_admin
        from firebase_admin import credentials, firestore

        settings = get_settings()
        if not firebase_admin._apps:
            cred_path = settings.firebase_credentials_json
            if cred_path and os.path.exists(cred_path):
                cred = credentials.Certificate(cred_path)
            else:
                cred = credentials.ApplicationDefault()
            firebase_admin.initialize_app(
                cred,
                {"storageBucket": settings.firebase_storage_bucket} if settings.firebase_storage_bucket else None,
            )
        self._client = firestore.client()

    def collection(self, name: str) -> FirestoreCollection:
        return FirestoreCollection(self._client, name)


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------
_db_singleton = None


def get_db():
    global _db_singleton
    if _db_singleton is not None:
        return _db_singleton

    settings = get_settings()
    if settings.firebase_enabled:
        try:
            _db_singleton = FirestoreDB()
            print("[store] Connected to Firestore.")
        except Exception as exc:  # pragma: no cover - falls back cleanly
            print(f"[store] FIREBASE_ENABLED=true but Firestore init failed ({exc}). "
                  f"Falling back to local JSON store for this session.")
            _db_singleton = LocalJSONDB()
    else:
        _db_singleton = LocalJSONDB()
        print("[store] FIREBASE_ENABLED=false — using local JSON dev store "
              f"at {_LOCAL_DATA_PATH}.")

    # Seed on first run
    from app.firebase.seed_data import seed_if_empty
    seed_if_empty(_db_singleton)
    return _db_singleton
