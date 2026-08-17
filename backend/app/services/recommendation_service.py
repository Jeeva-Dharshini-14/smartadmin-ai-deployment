"""
Recommendations are 1:1 with conflicts (recommendation id == conflict id)
and hold the ranked candidate list produced by the scheduling engine.

get_recommendation(conflict_id)      -> GET  /api/conflicts/{id}/recommendations
simulate(recommendation_id, ...)     -> POST /api/recommendations/{id}/simulate
approve(recommendation_id, ...)      -> POST /api/recommendations/{id}/approve

Only `approve` mutates the datastore. `simulate` reuses the exact same
scheduling engine output to answer "what happens if I approve this?"
without writing anything.
"""
from datetime import datetime

from app.engine.conflict_detector import _refresh_recommendation
from app.firebase.store import get_db
from app.services import activity_service, timetable_service


def get_recommendation(conflict_id: str) -> dict | None:
    db = get_db()
    conflict = db.collection("conflicts").get(conflict_id)
    if not conflict:
        return None
    return _refresh_recommendation(conflict)


def _pick_candidate(recommendation: dict, candidate_name: str | None) -> dict | None:
    candidates = recommendation.get("candidates", [])
    if not candidates:
        return None
    if candidate_name:
        for c in candidates:
            if c["name"] == candidate_name:
                return c
        return None
    return candidates[0]


def simulate(recommendation_id: str, candidate_name: str | None = None) -> dict | None:
    db = get_db()
    recommendation = db.collection("recommendations").get(recommendation_id)
    conflict = db.collection("conflicts").get(recommendation_id)
    if not recommendation or not conflict:
        return None

    candidate = _pick_candidate(recommendation, candidate_name)
    if not candidate:
        return None

    slots = [timetable_service.get_slot(sid) for sid in conflict["slot_ids"]]
    slots = [s for s in slots if s]

    return {
        "conflict_id": conflict["id"],
        "candidate": candidate,
        "affected_classes": sorted({s["class_name"] for s in slots}),
        "affected_periods": len(slots),
        "timetable_changes": len(slots),
        "potential_conflicts": 0 if candidate["available"] else len(slots) - sum(
            1 for s in slots
            if timetable_service.is_teacher_free(candidate["teacher_id"], s["day"], s["period"], s["id"])
        ),
        "would_resolve": candidate["available"],
    }


def approve(recommendation_id: str, candidate_name: str | None = None, user: str = "Anitha Rao") -> dict | None:
    db = get_db()
    recommendation = db.collection("recommendations").get(recommendation_id)
    conflict = db.collection("conflicts").get(recommendation_id)
    if not recommendation or not conflict:
        return None

    candidate = _pick_candidate(recommendation, candidate_name)
    if not candidate:
        return None

    # 1. Update timetable
    slots = [timetable_service.get_slot(sid) for sid in conflict["slot_ids"]]
    for s in slots:
        if s:
            timetable_service.reassign_slot(s["id"], candidate["teacher_id"], candidate["name"])

    # 2. Mark conflict resolved
    conflict = db.collection("conflicts").update(conflict["id"], {
        "status": "resolved",
        "severity": "resolved",
        "resolved_note": f"Resolved by {user} — substitute: {candidate['name']}",
    })

    # 3. Create approval record
    approval = db.collection("approvals").create({
        "conflict_id": conflict["id"],
        "recommendation_id": recommendation_id,
        "candidate_name": candidate["name"],
        "candidate_teacher_id": candidate["teacher_id"],
        "approved_by": user,
        "approved_at": datetime.now().isoformat(timespec="seconds"),
    })

    # 4/5. Update recommendation status
    recommendation = db.collection("recommendations").update(recommendation_id, {
        "status": "approved",
        "approved_candidate": candidate["name"],
    })

    # 6. Activity log
    activity_service.log(
        "resolution_approved",
        f"Conflict resolved: {conflict['title']} — substitute {candidate['name']} assigned",
        user=user, entity=conflict["id"],
    )
    activity_service.log(
        "timetable_updated",
        f"Timetable updated — {candidate['name']} assigned to {len(slots)} period(s)",
        user=user, entity=conflict["id"],
    )

    return {
        "conflict": conflict,
        "recommendation": recommendation,
        "approval": approval,
        "candidate": candidate,
        "slots_updated": len(slots),
    }
