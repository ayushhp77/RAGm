"""RagService: orchestrates ingestion and question answering.

This replaces the prototype's module-level globals (``all_chunks``,
``vector_index``, and a single shared ``chat_history``) with an explicit
service object holding per-session conversation state.
"""

from __future__ import annotations

import json
import logging
import threading
import uuid
from pathlib import Path

from app.core.config import Settings
from app.rag.chunking import chunk_pages, load_pdf
from app.rag.embeddings import EmbeddingService
from app.rag.generator import AnswerGenerator
from app.rag.models import DocumentRecord
from app.rag.prompts import NOT_FOUND_MESSAGE, build_prompt
from app.rag.store import VectorStore
from app.schemas import (
    AskResponse,
    ChatMessage,
    DocumentOut,
    DocumentSessionOut,
    SourceRef,
)

logger = logging.getLogger(__name__)


class RagService:
    def __init__(
        self,
        settings: Settings,
        store: VectorStore,
        embedder: EmbeddingService,
        generator: AnswerGenerator,
    ) -> None:
        self._settings = settings
        self._store = store
        self._embedder = embedder
        self._generator = generator
        self._sessions: dict[str, list[ChatMessage]] = {}
        self._sessions_lock = threading.Lock()

    def load(self) -> None:
        """Restore any persisted index and session histories from disk."""
        self._store.load()
        self._load_sessions()

    @property
    def _sessions_path(self) -> Path:
        return self._settings.index_dir / "sessions.json"

    def _load_sessions(self) -> None:
        with self._sessions_lock:
            if not self._sessions_path.exists():
                return
            try:
                raw = json.loads(self._sessions_path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    self._sessions = {
                        sid: [ChatMessage(**m) for m in msgs]
                        for sid, msgs in raw.items()
                        if isinstance(msgs, list)
                    }
            except Exception:
                logger.exception("Failed to load persisted sessions; starting empty.")
                self._sessions = {}

    def _save_sessions_locked(self) -> None:
        self._settings.index_dir.mkdir(parents=True, exist_ok=True)
        payload = {
            sid: [m.model_dump() for m in msgs]
            for sid, msgs in self._sessions.items()
        }
        tmp = self._sessions_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        tmp.replace(self._sessions_path)

    # -- documents -------------------------------------------------------

    def ingest_pdf(self, file_path: Path, filename: str, size_bytes: int) -> DocumentRecord:
        """Extract -> chunk -> embed -> index one PDF. Raises ValueError for
        unreadable/text-less PDFs, RuntimeError when Gemini is not configured."""
        pages = load_pdf(file_path, source_name=filename)
        if not pages:
            raise ValueError(f"No extractable text found in '{filename}'.")

        document_id = uuid.uuid4().hex
        chunks = chunk_pages(
            pages,
            document_id=document_id,
            first_chunk_id=self._store.next_chunk_id,
            chunk_size_words=self._settings.chunk_size_words,
            overlap_words=self._settings.chunk_overlap_words,
        )
        embeddings = self._embedder.embed_texts(
            [c.text for c in chunks], task_type="retrieval_document"
        )

        session_id = uuid.uuid4().hex
        document = DocumentRecord(
            id=document_id,
            filename=filename,
            stored_filename=file_path.name,
            size_bytes=size_bytes,
            pages=len(pages),
            chunks=len(chunks),
            session_id=session_id,
        )
        self._store.add_document(document, chunks, embeddings)
        with self._sessions_lock:
            self._sessions.setdefault(session_id, [])
            self._save_sessions_locked()
        logger.info(
            "Indexed %s: %d pages, %d chunks (session=%s).",
            filename,
            len(pages),
            len(chunks),
            session_id,
        )
        return document

    def list_documents(self) -> list[DocumentOut]:
        return [
            DocumentOut(
                id=doc.id,
                filename=doc.filename,
                pages=doc.pages,
                chunks=doc.chunks,
                size_bytes=doc.size_bytes,
                uploaded_at=doc.uploaded_at,
                session_id=doc.session_id,
            )
            for doc in self._store.list_documents()
        ]

    def delete_document(self, document_id: str) -> bool:
        document = self._store.remove_document(document_id)
        if document is None:
            return False
        with self._sessions_lock:
            if document.session_id in self._sessions:
                del self._sessions[document.session_id]
                self._save_sessions_locked()
        stored = self._settings.uploads_dir / document.stored_filename
        stored.unlink(missing_ok=True)
        logger.info("Deleted document %s (%s).", document_id, document.filename)
        return True

    def get_document_session(self, document_id: str) -> DocumentSessionOut | None:
        doc = self._store.get_document(document_id)
        if doc is None:
            return None
        return DocumentSessionOut(
            document_id=doc.id,
            session_id=doc.session_id,
            messages=self._history(doc.session_id),
        )

    def reset_document_session(self, document_id: str) -> DocumentSessionOut | None:
        doc = self._store.get_document(document_id)
        if doc is None:
            return None
        old_session_id = doc.session_id
        new_session_id = uuid.uuid4().hex
        self._store.set_document_session(document_id, new_session_id)
        with self._sessions_lock:
            self._sessions.pop(old_session_id, None)
            self._sessions[new_session_id] = []
            self._save_sessions_locked()
        return DocumentSessionOut(
            document_id=document_id,
            session_id=new_session_id,
            messages=[],
        )

    # -- chat ------------------------------------------------------------

    def _history(self, session_id: str) -> list[ChatMessage]:
        with self._sessions_lock:
            return list(self._sessions.get(session_id, []))

    def _record(self, session_id: str, question: str, answer: str) -> None:
        with self._sessions_lock:
            history = self._sessions.setdefault(session_id, [])
            history.append(ChatMessage(role="user", content=question))
            history.append(ChatMessage(role="assistant", content=answer))
            # Bound memory: keep only the most recent exchanges in RAM.
            overflow = len(history) - self._settings.max_history_turns * 2
            if overflow > 0:
                del history[:overflow]
            self._save_sessions_locked()

    def ask(
        self,
        question: str,
        session_id: str | None,
        top_k: int,
        document_id: str | None = None,
    ) -> AskResponse:
        target_doc_id: str | None = None
        get_doc = getattr(self._store, "get_document", None)
        get_doc_by_session = getattr(self._store, "get_document_by_session", None)

        if document_id and callable(get_doc):
            doc = get_doc(document_id)
            if doc is not None:
                target_doc_id = doc.id
                session_id = doc.session_id
        elif session_id and callable(get_doc_by_session):
            doc = get_doc_by_session(session_id)
            if doc is not None:
                target_doc_id = doc.id

        session_id = session_id or uuid.uuid4().hex
        history = self._history(session_id)

        if self._store.chunk_count == 0:
            answer, sources = NOT_FOUND_MESSAGE, []
        else:
            query_embedding = self._embedder.embed_texts(
                [question], task_type="retrieval_query"
            )
            retrieved = (
                self._store.search(query_embedding, top_k=top_k, document_id=target_doc_id)
                if target_doc_id is not None
                else self._store.search(query_embedding, top_k=top_k)
            )
            if not retrieved:
                answer, sources = NOT_FOUND_MESSAGE, []
            else:
                prompt = build_prompt(
                    question,
                    retrieved,
                    history,
                    max_history_turns=self._settings.max_history_turns,
                )
                answer = self._generator.generate(prompt)
                # A not-found reply has nothing to cite; do not attach loosely
                # related retrieval matches to it as if they were sources.
                sources = [] if self._hide_sources(answer) else self._unique_sources(retrieved)

        self._record(session_id, question, answer)
        return AskResponse(answer=answer, sources=sources, session_id=session_id)

    @staticmethod
    def _hide_sources(answer: str) -> bool:
        text = answer.strip().lstrip("*# ").strip()
        return text == NOT_FOUND_MESSAGE

    @staticmethod
    def _unique_sources(retrieved) -> list[SourceRef]:
        """One citation per (document, page), keeping the best score, in rank order."""
        seen: dict[tuple[str | None, str, int], SourceRef] = {}
        for item in retrieved:
            key = (item.chunk.document_id, item.chunk.source, item.chunk.page)
            if key not in seen:
                seen[key] = SourceRef(
                    document_id=item.chunk.document_id,
                    source=item.chunk.source,
                    page=item.chunk.page,
                    score=item.score,
                )
        return list(seen.values())

    # -- health ----------------------------------------------------------

    @property
    def is_configured(self) -> bool:
        return self._embedder.is_configured and self._generator.is_configured

    def health(self) -> dict:
        configured = self.is_configured
        return {
            "status": "ok" if configured else "degraded",
            "service": self._settings.app_name,
            "version": self._settings.app_version,
            "environment": self._settings.environment,
            "gemini_configured": configured,
            "documents": len(self._store.list_documents()),
            "chunks": self._store.chunk_count,
        }
