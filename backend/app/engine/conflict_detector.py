"""
Conflict detection engine.

detect_teacher_absence(teacher_id) implements the 9-step process from the
spec: find teacher -> find timetable -> affected classes -> candidate
substitutes -> subject compatibility -> period availability -> room
availability -> workload -> ranked recommendations. Steps 5-8 are all
handled inside engine/scheduler.py's hard/soft constraint scoring; this
module owns steps 1-4 (assembling the conflict) and persisting the
result.
"""
from datetime import datetime

from app.engine.scheduler import rank_substitutes
from app.firebase.store import get_db
from app.services import teacher_service, timetable_service


def detect_teacher_absence(teacher_id: str, day: str | None = None) -> dict | None:
    teacher = teacher_service.get_teacher(teacher_id)
    if not teacher:
        return None

    slots = timetable_service.slots_for_teacher(teacher_id, day=day)
    if not slots:
        return None

    db = get_db()

    # Reuse an existing open conflict for this teacher/day instead of duplicating.
    existing = db.collection("conflicts").find(
        lambda c: c.get("teacher_id") == teacher_id and c.get("status") == "open"
    )
    if existing:
        conflict = existing[0]
    else:
        class_list = sorted({s["class_name"] for s in slots})
        period_list = sorted({s["period"] for s in slots})
        conflict = db.collection("conflicts").create({
            "severity": "critical" if len(slots) >= 3 else "warning",
            "status": "open",
            "title": f"Teacher {teacher['name']} is absent today",
            "problem": f"{teacher['name']} ({teacher['subject']}) is marked absent"
                       f"{f' for {day}' if day else ' today'}.",
            "impact": f"{len(slots)} class period(s) affected — "
                      f"{', '.join(class_list)} (Period{'s' if len(period_list) > 1 else ''} "
                      f"{', '.join(str(p) for p in period_list)}).",
            "teacher_id": teacher_id,
            "subject": teacher["subject"],
            "slot_ids": [s["id"] for s in slots],
            "created_at": datetime.now().isoformat(timespec="seconds"),
        })
        from app.services import activity_service
        activity_service.log(
            "conflict_detected",
            f"Conflict detected — {teacher['name']} absence affects {len(slots)} class period(s)",
            entity=conflict["id"],
        )

    _refresh_recommendation(conflict)
    return conflict


def _refresh_recommendation(conflict: dict) -> dict:
    db = get_db()
    slots = [timetable_service.get_slot(sid) for sid in conflict["slot_ids"]]
    slots = [s for s in slots if s]
    candidates = rank_substitutes(conflict["teacher_id"], slots)

    existing = db.collection("recommendations").get(conflict["id"])
    payload = {
        "conflict_id": conflict["id"],
        "status": "approved" if conflict["status"] == "resolved" else "pending",
        "candidates": candidates,
        "approved_candidate": existing.get("approved_candidate") if existing else None,
    }
    if existing:
        return db.collection("recommendations").update(conflict["id"], payload)
    return db.collection("recommendations").create(payload, doc_id=conflict["id"])


def detect_all_open() -> list[dict]:
    """Runs detection for every currently-absent teacher (used by
    POST /api/conflicts/detect as a manual re-scan trigger)."""
    results = []
    for teacher in teacher_service.absent_teachers():
        conflict = detect_teacher_absence(teacher["id"])
        if conflict:
            results.append(conflict)
    return results
