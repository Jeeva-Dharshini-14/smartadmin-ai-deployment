"""
Typed shape reference for each Firestore collection. The local/dev store
and Firestore both persist plain dicts (documents are schemaless by
design, matching Firestore itself), so these TypedDicts exist purely as
living documentation + editor autocomplete for what each collection's
documents look like — services should construct dicts matching these
shapes.

Collections: users, teachers, students, documents, extractedData,
timetable, rooms, conflicts, recommendations, approvals, activities.
"""
from typing import Optional, TypedDict


class Teacher(TypedDict):
    id: str
    name: str
    subject: str
    status: str  # available | on_leave | assigned
    workload: int  # periods/week, used by the scheduler's soft constraints


class ExtractedField(TypedDict):
    key: str
    label: str
    value: str
    confidence: float  # 0.0 - 1.0


class Document(TypedDict):
    id: str
    type: str  # leave | admission | fee_receipt | transfer_certificate
    file_name: str
    uploaded_at: str
    status: str  # processing | review_required | verified | rejected
    confidence_avg: float
    verification: str  # pending | verified | rejected
    fields: list[ExtractedField]


class TimetableSlot(TypedDict):
    id: str
    day: str
    class_name: str
    period: int
    subject: str
    teacher_id: str
    teacher_name: str
    room: str
    status: str  # scheduled | conflict | reassigned


class Conflict(TypedDict):
    id: str
    severity: str  # critical | warning | resolved
    status: str  # open | resolved
    title: str
    problem: str
    impact: str
    teacher_id: Optional[str]
    subject: Optional[str]
    slot_ids: list[str]
    created_at: str


class RecommendationCandidate(TypedDict):
    teacher_id: str
    name: str
    match: int  # 0-100
    reasons: list[str]
    available: bool


class Recommendation(TypedDict):
    id: str
    conflict_id: str
    status: str  # pending | approved
    candidates: list[RecommendationCandidate]
    approved_candidate: Optional[str]


class Activity(TypedDict):
    id: str
    action: str
    user: str
    text: str
    timestamp: str
    entity: Optional[str]
