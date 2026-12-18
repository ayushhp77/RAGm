"""Request/response contracts shared by the API and the Next.js frontend."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    session_id: str | None = Field(default=None, max_length=64)
    document_id: str | None = Field(default=None, max_length=64)
    top_k: int = Field(default=4, ge=1, le=10)

    @field_validator("question")
    @classmethod
    def _strip_question(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Question must not be empty.")
        return value


class SourceRef(BaseModel):
    """One cited document page behind an answer."""

    document_id: str | None = None
    source: str
    page: int
    score: float | None = None


class AskResponse(BaseModel):
    answer: str
    sources: list[SourceRef] = []
    session_id: str


class DocumentOut(BaseModel):
    id: str
    filename: str
    pages: int
    chunks: int
    size_bytes: int
    uploaded_at: datetime
    session_id: str


class DocumentSessionOut(BaseModel):
    document_id: str
    session_id: str
    messages: list[ChatMessage] = []


class UploadResponse(BaseModel):
    document: DocumentOut
    chunks_added: int


class HealthOut(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    gemini_configured: bool
    documents: int
    chunks: int
