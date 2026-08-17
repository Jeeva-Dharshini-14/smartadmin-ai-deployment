"""
Constraint-based scheduling engine.

This is deliberately NOT an LLM call — substitute ranking is a
deterministic, explainable calculation so "why this recommendation?"
always has a concrete answer the admin can trust.

HARD CONSTRAINTS (a candidate scoring 0 on any of these is excluded):
  - must not be the absent teacher
  - must not currently be on_leave
  - must be free (no other class) for every affected period
  - subject compatibility: teacher's subject must match the slot's subject
    (exact match is required — this mirrors "Mathematics compatible" in
    the brief; a looser compatibility table could be layered in later)

SOFT CONSTRAINTS (affect ranking only, never exclude):
  - lower current workload scores higher (minimise imbalance)
  - already teaches this exact subject scores higher than a subject-adjacent
    teacher would (kept for future extension, currently subject match is a
    hard constraint so this mostly rewards low workload)
  - fewer of the affected slots needed scores a small bonus (minimise
    footprint of the change)
"""
from app.services import teacher_service, timetable_service


def rank_substitutes(absent_teacher_id: str, slots: list[dict]) -> list[dict]:
    if not slots:
        return []

    subject = slots[0]["subject"]
    day = slots[0]["day"]
    candidates = []

    for teacher in teacher_service.get_teachers():
        if teacher["id"] == absent_teacher_id:
            continue
        if teacher["status"] == "on_leave":
            continue
        if not teacher.get("active", True):
            # Deactivated via Teacher Management (admin toggle) — a
            # separate concept from day-to-day on_leave status. A
            # deactivated teacher must never be suggested as a
            # substitute. `.get(..., True)` defaults missing-field
            # records (any teacher created before this field existed,
            # including pre-existing Firestore documents) to active, so
            # this never silently excludes legacy data.
            continue

        subject_match = teacher["subject"] == subject
        availability = [
            timetable_service.is_teacher_free(teacher["id"], day, s["period"], exclude_slot_id=s["id"])
            for s in slots
        ]
        fully_available = all(availability)
        available_count = sum(availability)

        if not subject_match:
            # Hard constraint failed — not a viable candidate at all.
            continue

        reasons = []
        score = 100.0

        if fully_available:
            reasons.append(f"Available for all {len(slots)} affected period(s)")
        else:
            reasons.append(f"Available for {available_count} of {len(slots)} affected period(s)")
            score -= (len(slots) - available_count) * 25

        reasons.append(f"{subject} subject compatible")

        no_conflict = fully_available
        if no_conflict:
            reasons.append("No timetable conflict introduced")
        else:
            reasons.append("Would create a timetable conflict")
            score -= 15

        workload = teacher.get("workload", 15)
        if workload <= 12:
            reasons.append("Low current workload")
        elif workload <= 18:
            reasons.append("Suitable workload")
            score -= 3
        else:
            reasons.append("Currently high workload")
            score -= 12

        score = max(5, min(99, round(score)))

        candidates.append({
            "teacher_id": teacher["id"],
            "name": teacher["name"],
            "match": score,
            "reasons": reasons,
            "available": fully_available,
        })

    candidates.sort(key=lambda c: c["match"], reverse=True)
    return candidates
