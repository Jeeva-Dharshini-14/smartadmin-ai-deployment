from app.firebase.store import get_db


def get_timetable(class_name: str | None = None, day: str | None = None) -> list[dict]:
    slots = get_db().collection("timetable").list()
    if class_name:
        slots = [s for s in slots if s["class_name"] == class_name]
    if day:
        slots = [s for s in slots if s["day"] == day]
    return sorted(slots, key=lambda s: (s["class_name"], s["period"]))


def get_slot(slot_id: str) -> dict | None:
    return get_db().collection("timetable").get(slot_id)


def slots_for_teacher(teacher_id: str, day: str | None = None) -> list[dict]:
    slots = get_db().collection("timetable").find(lambda s: s["teacher_id"] == teacher_id)
    if day:
        slots = [s for s in slots if s["day"] == day]
    return slots


def create_slot(data: dict) -> dict:
    """Creates a new timetable entry. `teacher_id` must reference an
    existing teacher — the API layer validates this before calling in
    (see api/timetable.py) so a slot can never point at a teacher that
    doesn't exist."""
    payload = {
        "day": data["day"],
        "class_name": data["class_name"],
        "period": data["period"],
        "subject": data["subject"],
        "teacher_id": data["teacher_id"],
        "teacher_name": data["teacher_name"],
        "room": data.get("room", ""),
        "status": "scheduled",
    }
    return get_db().collection("timetable").create(payload)


def delete_slot(slot_id: str) -> bool:
    return get_db().collection("timetable").delete(slot_id)


def reassign_slot(slot_id: str, teacher_id: str, teacher_name: str) -> dict | None:
    return get_db().collection("timetable").update(
        slot_id, {"teacher_id": teacher_id, "teacher_name": teacher_name, "status": "reassigned"}
    )


def slot_conflicts_with_existing(class_name: str, day: str, period: int, exclude_slot_id: str | None = None) -> bool:
    """Hard constraint for manual timetable entry: a class cannot have two
    subjects scheduled in the same period."""
    slots = get_db().collection("timetable").find(
        lambda s: s["class_name"] == class_name and s["day"] == day and s["period"] == period
    )
    slots = [s for s in slots if s["id"] != exclude_slot_id]
    return len(slots) > 0


def is_teacher_free(teacher_id: str, day: str, period: int, exclude_slot_id: str | None = None) -> bool:
    """Hard constraint: a teacher cannot teach two classes in the same period."""
    slots = get_db().collection("timetable").find(
        lambda s: s["teacher_id"] == teacher_id and s["day"] == day and s["period"] == period
    )
    slots = [s for s in slots if s["id"] != exclude_slot_id]
    return len(slots) == 0
