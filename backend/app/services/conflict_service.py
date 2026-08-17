from app.engine import conflict_detector
from app.firebase.store import get_db


def list_conflicts(status: str | None = None) -> list[dict]:
    conflicts = get_db().collection("conflicts").list()
    if status:
        conflicts = [c for c in conflicts if c["status"] == status]
    return sorted(conflicts, key=lambda c: c.get("created_at", ""), reverse=True)


def get_conflict(conflict_id: str) -> dict | None:
    return get_db().collection("conflicts").get(conflict_id)


def detect_for_teacher(teacher_id: str) -> dict | None:
    return conflict_detector.detect_teacher_absence(teacher_id)


def detect_all() -> list[dict]:
    return conflict_detector.detect_all_open()
