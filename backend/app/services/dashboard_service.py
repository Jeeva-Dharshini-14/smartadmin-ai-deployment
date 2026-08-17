"""
Every number here is computed from the current datastore state at request
time — nothing is hardcoded. The health score is a transparent, documented
formula (not an LLM call), per the "no fake AI for this" requirement.
"""
from app.services import activity_service, conflict_service, document_service, teacher_service


def _today_resolved_count() -> int:
    conflicts = conflict_service.list_conflicts(status="resolved")
    return len(conflicts)


def summary() -> dict:
    docs_review = document_service.list_documents(status="review_required")
    conflicts_open = conflict_service.list_conflicts(status="open")
    conflicts_resolved = conflict_service.list_conflicts(status="resolved")
    absent = teacher_service.absent_teachers()
    pending_approvals = len(conflicts_open)  # each open conflict needs an approval

    timetable_issues = []
    for c in conflicts_open:
        timetable_issues.append({
            "conflict_id": c["id"], "title": c["title"], "severity": c["severity"],
        })

    return {
        "documents_to_review": len(docs_review),
        "active_conflicts": len(conflicts_open),
        "teachers_absent": len(absent),
        "pending_approvals": pending_approvals,
        "resolved_today": len(conflicts_resolved),
        "health_score": health_score(),
        "recent_documents": document_service.list_documents()[:5],
        "recent_activity": activity_service.list_activities(limit=6),
        "priority_alerts": conflicts_open,
        "timetable_issues": timetable_issues,
        "absent_teachers": absent,
    }


def health_score() -> dict:
    """Transparent deterministic scoring — every deduction is documented,
    no black-box AI involved."""
    s = {
        "docs_review": len(document_service.list_documents(status="review_required")),
        "conflicts_open": len(conflict_service.list_conflicts(status="open")),
        "absent": len(teacher_service.absent_teachers()),
    }
    score = 100
    breakdown = []

    d = min(s["docs_review"] * 2, 20)
    score -= d
    breakdown.append({"label": "Pending documents", "deduction": d})

    c = min(s["conflicts_open"] * 8, 40)
    score -= c
    breakdown.append({"label": "Active conflicts", "deduction": c})

    a = min(s["absent"] * 3, 20)
    score -= a
    breakdown.append({"label": "Teacher absences", "deduction": a})

    score = max(0, score)
    if score >= 90:
        label = "Excellent"
    elif score >= 75:
        label = "Good"
    elif score >= 55:
        label = "Needs Attention"
    else:
        label = "Critical"

    return {"score": score, "label": label, "breakdown": breakdown}


def briefing() -> dict:
    absent = teacher_service.absent_teachers()
    conflicts_open = conflict_service.list_conflicts(status="open")
    docs_review = document_service.list_documents(status="review_required")
    critical = [c for c in conflicts_open if c["severity"] == "critical"]

    parts = [f"{len(absent)} teacher{'s' if len(absent) != 1 else ''} absent today"]
    parts.append(f"{len(conflicts_open)} timetable conflict{'s' if len(conflicts_open) != 1 else ''} detected")
    parts.append(f"{len(docs_review)} document{'s' if len(docs_review) != 1 else ''} require verification")
    if critical:
        parts.append(f"{len(critical)} urgent approval{'s' if len(critical) != 1 else ''}")

    text = "Good morning — " + ", ".join(parts) + "."
    if not conflicts_open:
        text += " No classroom conflicts."

    return {"text": text, "absent_count": len(absent), "conflict_count": len(conflicts_open),
            "docs_review_count": len(docs_review), "urgent_count": len(critical)}
