"""
POST /api/copilot/query lands here. The Copilot is grounded in real
current Firestore/local-store data: we always assemble a fresh context
string from the datastore, then either hand it to the Gemini API
(when GEMINI_API_KEY is set) or answer directly from the same context
with simple intent matching (dev fallback — still real data, just no LLM
call). Either way the numbers quoted back to the admin are never
hardcoded.
"""
from app.services import conflict_service, dashboard_service, document_service, llm_client, recommendation_service, teacher_service


def _build_context() -> str:
    absent = teacher_service.absent_teachers()
    conflicts_open = conflict_service.list_conflicts(status="open")
    docs_review = document_service.list_documents(status="review_required")

    lines = ["TEACHERS ABSENT TODAY:"]
    lines += [f"- {t['name']} ({t['subject']})" for t in absent] or ["- None"]

    lines.append("\nOPEN CONFLICTS:")
    for c in conflicts_open:
        rec = recommendation_service.get_recommendation(c["id"])
        top = rec["candidates"][0] if rec and rec["candidates"] else None
        top_line = f" Recommended: {top['name']} ({top['match']}% match)." if top else ""
        lines.append(f"- {c['title']}. Impact: {c['impact']}.{top_line}")
    if not conflicts_open:
        lines.append("- None")

    lines.append("\nDOCUMENTS AWAITING REVIEW:")
    lines += [f"- {d['file_name']} ({d['type']}), {int(d['confidence_avg']*100)}% avg confidence"
              for d in docs_review] or ["- None"]

    return "\n".join(lines)


def _llm_answer(message: str, context: str) -> str | None:
    system = (
        "You are the AI Administrative Copilot inside SmartAdmin AI, a school "
        "administration platform. Answer the admin's question briefly (2-4 "
        "sentences or a short list) using ONLY the data below. Be direct and "
        "operational. If the question isn't covered by the data, say so.\n\n" + context
    )
    return llm_client.generate(system, message, max_tokens=300)


def _rule_based_answer(message: str) -> str:
    """Deterministic dev fallback covering the example questions from the
    brief — still built from live data, just pattern-matched instead of
    LLM-generated."""
    m = message.lower()
    absent = teacher_service.absent_teachers()
    conflicts_open = conflict_service.list_conflicts(status="open")
    docs_review = document_service.list_documents(status="review_required")

    if "absent" in m:
        if not absent:
            return "No teachers are absent today."
        names = ", ".join(f"{t['name']} ({t['subject']})" for t in absent)
        return f"{len(absent)} teacher(s) absent today: {names}."

    if "conflict" in m:
        if not conflicts_open:
            return "No timetable conflicts right now — everything is resolved."
        lines = [f"- {c['title']}: {c['impact']}" for c in conflicts_open]
        return f"{len(conflicts_open)} open conflict(s):\n" + "\n".join(lines)

    if "review" in m or "document" in m:
        if not docs_review:
            return "No documents are awaiting review."
        return f"{len(docs_review)} document(s) need review: " + ", ".join(d["file_name"] for d in docs_review)

    if "substitute" in m or "mathematics" in m:
        maths_conflicts = [c for c in conflicts_open if (c.get("subject") or "").lower() == "mathematics"]
        if not maths_conflicts:
            return "There are no open Mathematics conflicts right now."
        rec = recommendation_service.get_recommendation(maths_conflicts[0]["id"])
        if not rec or not rec["candidates"]:
            return "No suitable substitute was found."
        top3 = rec["candidates"][:3]
        return "Suggested substitutes: " + ", ".join(f"{c['name']} ({c['match']}%)" for c in top3)

    summary = dashboard_service.summary()
    return (f"Right now: {summary['documents_to_review']} documents to review, "
            f"{summary['active_conflicts']} active conflicts, "
            f"{summary['teachers_absent']} teachers absent. Ask me about absences, "
            f"conflicts, documents, or substitutes for a specific subject.")


def answer(message: str) -> dict:
    context = _build_context()
    reply = _llm_answer(message, context)
    fallback = reply is None
    if fallback:
        reply = _rule_based_answer(message)
    return {"reply": reply, "fallback": fallback}
