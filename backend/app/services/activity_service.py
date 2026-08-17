from datetime import datetime
from app.firebase.store import get_db


def log(action: str, text: str, user: str = "system", entity: str | None = None) -> dict:
    db = get_db()
    record = {
        "action": action,
        "user": user,
        "text": text,
        "timestamp": datetime.now().isoformat(timespec="seconds"),
        "entity": entity,
    }
    return db.collection("activities").create(record)


def list_activities(limit: int = 50) -> list[dict]:
    db = get_db()
    items = db.collection("activities").list()
    items.sort(key=lambda a: a.get("timestamp", ""), reverse=True)
    return items[:limit]
