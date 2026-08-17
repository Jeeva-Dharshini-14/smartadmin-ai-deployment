from app.firebase.store import get_db


def get_teachers() -> list[dict]:
    return get_db().collection("teachers").list()


def get_teacher(teacher_id: str) -> dict | None:
    return get_db().collection("teachers").get(teacher_id)


def get_teacher_by_name(name: str) -> dict | None:
    matches = get_db().collection("teachers").find(lambda t: t["name"].lower() == name.lower())
    return matches[0] if matches else None


def create_teacher(data: dict) -> dict:
    """Creates a new teacher record. `data` is already validated by
    schemas.common.TeacherCreate at the API layer."""
    payload = {
        "name": data["name"],
        "subject": data["subject"],
        "status": data.get("status") or "available",
        "workload": data.get("workload", 0),
        "active": data.get("active", True),
    }
    return get_db().collection("teachers").create(payload)


def update_teacher(teacher_id: str, patch: dict) -> dict | None:
    """Partial update — only fields explicitly present in `patch` are
    changed. `patch` is expected to already be filtered to the fields the
    caller actually set (see TeacherUpdate.model_dump(exclude_unset=True)
    at the API layer), not a full replacement."""
    return get_db().collection("teachers").update(teacher_id, patch)


def delete_teacher(teacher_id: str) -> bool:
    return get_db().collection("teachers").delete(teacher_id)


def set_teacher_status(teacher_id: str, status: str) -> dict | None:
    return get_db().collection("teachers").update(teacher_id, {"status": status})


def absent_teachers() -> list[dict]:
    return get_db().collection("teachers").find(lambda t: t["status"] == "on_leave")
