"""
Seeds the datastore with the exact starting state described in the demo
script: 3 teachers already absent, 2 active conflicts, 4 documents
awaiting review. Uploading Ravi Kumar's leave letter during the live demo
is what pushes these numbers to 4 / 3 / 5 — computed live, never
hardcoded on the frontend.

Runs once, the first time the store is empty (checked via the
`teachers` collection). Safe to call on every startup.
"""
from datetime import datetime, timedelta

TODAY = datetime.now().strftime("%Y-%m-%d")
TOMORROW = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")


def _teachers():
    return {
        "t1": {"id": "t1", "name": "Ravi Kumar", "subject": "Mathematics", "status": "available", "workload": 18, "active": True},
        "t2": {"id": "t2", "name": "Priya Sharma", "subject": "Mathematics", "status": "available", "workload": 14, "active": True},
        "t3": {"id": "t3", "name": "Arun Kumar", "subject": "Mathematics", "status": "available", "workload": 20, "active": True},
        "t4": {"id": "t4", "name": "Meena Devi", "subject": "Mathematics", "status": "available", "workload": 16, "active": True},
        "t5": {"id": "t5", "name": "Anil Nair", "subject": "Physics", "status": "available", "workload": 17, "active": True},
        "t6": {"id": "t6", "name": "Sunita Verma", "subject": "Science", "status": "on_leave", "workload": 15, "active": True},
        "t7": {"id": "t7", "name": "Farah Sheikh", "subject": "English", "status": "on_leave", "workload": 12, "active": True},
        "t8": {"id": "t8", "name": "Deepak Joshi", "subject": "History", "status": "on_leave", "workload": 10, "active": True},
        "t9": {"id": "t9", "name": "Leela Menon", "subject": "Art", "status": "available", "workload": 8, "active": True},
        "t10": {"id": "t10", "name": "Vikram Singh", "subject": "Physical Education", "status": "available", "workload": 11, "active": True},
        # Backup teachers for Science and English — without these, Sunita
        # Verma and Farah Sheikh's conflicts have literally no other
        # teacher of the same subject to recommend (the scheduler's
        # subject-match constraint is a hard constraint by design — see
        # engine/scheduler.py — so a thin roster means zero candidates,
        # not a bug in the recommendation pipeline itself).
        "t11": {"id": "t11", "name": "Kavitha Reddy", "subject": "Science", "status": "available", "workload": 13, "active": True},
        "t12": {"id": "t12", "name": "Rahul Menon", "subject": "English", "status": "available", "workload": 9, "active": True},
    }


def _timetable():
    """One slot per (class, period). day = TODAY for the live demo."""
    rows = [
        ("9-A", 1, "English", "t7", "201"),
        ("9-A", 2, "Mathematics", "t1", "204"),
        ("9-A", 3, "Science", "t6", "110"),
        ("9-A", 4, "History", "t8", "201"),
        ("9-A", 6, "Mathematics", "t1", "204"),
        ("9-A", 7, "Art", "t9", "Studio"),
        ("9-B", 1, "Science", "t6", "112"),
        ("9-B", 2, "English", "t7", "112"),
        ("9-B", 3, "Mathematics", "t3", "112"),
        ("9-B", 4, "Mathematics", "t1", "112"),
        ("9-B", 6, "History", "t8", "112"),
        ("9-B", 7, "Physical Education", "t10", "Field"),
        ("10-A", 1, "Science", "t5", "118"),
        ("10-A", 2, "Mathematics", "t3", "204"),
        ("10-A", 3, "English", "t7", "204"),
        ("10-A", 4, "Physics", "t5", "118"),
        ("10-A", 6, "Mathematics", "t1", "204"),
        ("10-A", 7, "History", "t8", "204"),
        ("10-B", 1, "Mathematics", "t3", "205"),
        ("10-B", 2, "History", "t8", "205"),
        ("10-B", 3, "English", "t7", "205"),
        ("10-B", 4, "Physics", "t5", "118"),
        ("10-B", 6, "Science", "t5", "204"),
        ("10-B", 7, "Physical Education", "t10", "Field"),
    ]
    teachers = _teachers()
    out = {}
    for i, (cls, period, subject, tid, room) in enumerate(rows, start=1):
        sid = f"tt{i}"
        out[sid] = {
            "id": sid, "day": TODAY, "class_name": cls, "period": period,
            "subject": subject, "teacher_id": tid, "teacher_name": teachers[tid]["name"],
            "room": room, "status": "scheduled",
        }
    return out


def _documents():
    return {
        "doc1": {
            "id": "doc1", "type": "admission", "file_name": "Aarav_Mehta_Admission.pdf",
            "uploaded_at": "2026-08-12T09:20:00", "status": "review_required",
            "confidence_avg": 0.83, "verification": "pending",
            "fields": [
                {"key": "student_name", "label": "Student Name", "value": "Aarav Mehta", "confidence": 0.97},
                {"key": "class_applied", "label": "Class Applied", "value": "Grade 6", "confidence": 0.99},
                {"key": "guardian_name", "label": "Guardian Name", "value": "Kavita Mehta", "confidence": 0.79},
                {"key": "contact_number", "label": "Contact Number", "value": "+91 98450 22110", "confidence": 0.58},
            ],
        },
        "doc2": {
            "id": "doc2", "type": "fee_receipt", "file_name": "Fee_Receipt_2201.pdf",
            "uploaded_at": "2026-08-12T11:05:00", "status": "review_required",
            "confidence_avg": 0.78, "verification": "pending",
            "fields": [
                {"key": "student_name", "label": "Student Name", "value": "Sara Fernandes", "confidence": 0.95},
                {"key": "amount_paid", "label": "Amount Paid", "value": "18500", "confidence": 0.69},
                {"key": "receipt_no", "label": "Receipt No.", "value": "FR-2201", "confidence": 0.88},
                {"key": "payment_mode", "label": "Payment Mode", "value": "Online Transfer", "confidence": 0.74},
            ],
        },
        "doc3": {
            "id": "doc3", "type": "transfer_certificate", "file_name": "Diya_Sharma_TC.pdf",
            "uploaded_at": "2026-08-11T16:40:00", "status": "review_required",
            "confidence_avg": 0.88, "verification": "pending",
            "fields": [
                {"key": "student_name", "label": "Student Name", "value": "Diya Sharma", "confidence": 0.96},
                {"key": "last_class", "label": "Last Class", "value": "Grade 8", "confidence": 0.98},
                {"key": "reason", "label": "Reason for Transfer", "value": "Relocation", "confidence": 0.70},
            ],
        },
        "doc4": {
            "id": "doc4", "type": "leave", "file_name": "Sunita_Verma_Leave.pdf",
            "uploaded_at": "2026-08-11T08:10:00", "status": "review_required",
            "confidence_avg": 0.90, "verification": "pending",
            "fields": [
                {"key": "teacher_name", "label": "Teacher", "value": "Sunita Verma", "confidence": 0.97},
                {"key": "start_date", "label": "Leave Date", "value": TODAY, "confidence": 0.98},
                {"key": "reason", "label": "Reason", "value": "Family emergency", "confidence": 0.76},
            ],
        },
        "doc5": {
            "id": "doc5", "type": "admission", "file_name": "Kabir_Rao_Admission.pdf",
            "uploaded_at": "2026-08-10T10:00:00", "status": "verified",
            "confidence_avg": 0.95, "verification": "verified",
            "fields": [
                {"key": "student_name", "label": "Student Name", "value": "Kabir Rao", "confidence": 0.96},
                {"key": "class_applied", "label": "Class Applied", "value": "Grade 4", "confidence": 0.99},
                {"key": "guardian_name", "label": "Guardian Name", "value": "Nisha Rao", "confidence": 0.91},
            ],
        },
    }


def _conflicts():
    return {
        "c1": {
            "id": "c1", "severity": "critical", "status": "open",
            "title": "Teacher Sunita Verma is absent today",
            "problem": "Sunita Verma (Science) is on approved leave for today.",
            "impact": "1 class affected — 9-A Period 3, 9-B Period 1.",
            "teacher_id": "t6", "subject": "Science",
            "slot_ids": ["tt3", "tt7"],
            "created_at": "2026-08-13T07:30:00",
        },
        "c2": {
            "id": "c2", "severity": "warning", "status": "open",
            "title": "Teacher Farah Sheikh is absent today",
            "problem": "Farah Sheikh (English) is on approved leave for today.",
            "impact": "3 classes affected — 9-A P1, 9-B P2, 10-A P3.",
            "teacher_id": "t7", "subject": "English",
            "slot_ids": ["tt1", "tt8", "tt13"],
            "created_at": "2026-08-13T07:32:00",
        },
        "c3": {
            "id": "c3", "severity": "resolved", "status": "resolved",
            "title": "Exam scheduling clash — Class 10 Science mid-term",
            "problem": "Class 10 Science mid-term overlapped with the Class 10 Sports Day slot.",
            "impact": "46 students affected across two Class 10 sections.",
            "teacher_id": None, "subject": None, "slot_ids": [],
            "created_at": "2026-08-11T15:00:00",
            "resolved_note": "Rescheduled exam to 18 Aug, 10:00 AM. Resolved by Anitha Rao.",
        },
    }


def _activities():
    return {
        "a1": {"id": "a1", "action": "conflict_detected", "user": "system",
               "text": "Conflict detected — Farah Sheikh absence affects 3 classes",
               "timestamp": "2026-08-13T07:32:00", "entity": "c2"},
        "a2": {"id": "a2", "action": "conflict_detected", "user": "system",
               "text": "Conflict detected — Sunita Verma absence affects 2 classes",
               "timestamp": "2026-08-13T07:30:00", "entity": "c1"},
        "a3": {"id": "a3", "action": "conflict_resolved", "user": "Anitha Rao",
               "text": "Exam scheduling clash resolved — Class 10 Science", "timestamp": "2026-08-11T17:40:00",
               "entity": "c3"},
        "a4": {"id": "a4", "action": "document_uploaded", "user": "Anitha Rao",
               "text": "Fee receipt FR-2201 uploaded and queued for review", "timestamp": "2026-08-12T11:05:00",
               "entity": "doc2"},
    }


def build_seed() -> dict:
    return {
        "users": {"u1": {"id": "u1", "name": "Anitha Rao", "email": "admin@greenwood.edu", "role": "administrator"}},
        "teachers": _teachers(),
        "students": {},
        "documents": _documents(),
        "extractedData": {},
        "timetable": _timetable(),
        "rooms": {},
        "conflicts": _conflicts(),
        "recommendations": {},
        "approvals": {},
        "activities": _activities(),
    }


def seed_if_empty(db):
    existing = db.collection("teachers").list()
    if existing:
        return
    seed = build_seed()
    if hasattr(db, "reset"):
        db.reset(seed)
    else:  # Firestore — write collection by collection
        for coll_name, docs in seed.items():
            coll = db.collection(coll_name)
            for doc_id, data in docs.items():
                coll.create({k: v for k, v in data.items() if k != "id"}, doc_id=doc_id)
