"""Request/response schemas for the FastAPI routes. Kept intentionally
lightweight — the datastore itself stores plain dicts (see
app/firebase/store.py); these schemas validate what crosses the HTTP
boundary."""
from typing import Any, Optional
from pydantic import BaseModel, Field


class FieldEdit(BaseModel):
    key: str
    value: str


class VerifyDocumentRequest(BaseModel):
    edits: list[FieldEdit] = Field(default_factory=list)


class RejectDocumentRequest(BaseModel):
    reason: Optional[str] = None


class SimulateRequest(BaseModel):
    candidate_name: Optional[str] = None


class ApproveRequest(BaseModel):
    candidate_name: Optional[str] = None


class CopilotQuery(BaseModel):
    message: str


class TimetableSlotUpdate(BaseModel):
    teacher_id: Optional[str] = None
    teacher_name: Optional[str] = None
    room: Optional[str] = None
    status: Optional[str] = None


class TimetableSlotCreate(BaseModel):
    day: str
    class_name: str
    period: int
    subject: str
    teacher_id: str
    room: str = ""


class TeacherCreate(BaseModel):
    name: str
    subject: str
    status: str = "available"  # available | on_leave
    workload: int = 0
    active: bool = True


class TeacherUpdate(BaseModel):
    name: Optional[str] = None
    subject: Optional[str] = None
    status: Optional[str] = None
    workload: Optional[int] = None
    active: Optional[bool] = None


class LoginRequest(BaseModel):
    email: str
    password: str
