import numpy as np

from app.core.config import Settings
from app.main import create_app
from app.rag.embeddings import EmbeddingService
from app.rag.generator import AnswerGenerator
from app.rag.models import Chunk, DocumentRecord
from app.rag.service import RagService
from app.rag.store import VectorStore


class StubEmbedder(EmbeddingService):
    def __init__(self) -> None:
        pass

    @property
    def is_configured(self) -> bool:
        return True

    def embed_texts(self, texts, task_type="retrieval_document"):
        # Produce deterministic orthogonal-ish vectors based on text content
        vecs = []
        for t in texts:
            lower = t.lower()
            if "alpha" in lower:
                vecs.append([1.0, 0.0, 0.0, 0.0])
            elif "beta" in lower:
                vecs.append([0.0, 1.0, 0.0, 0.0])
            else:
                vecs.append([0.0, 0.0, 1.0, 0.0])
        return np.array(vecs, dtype="float32")


class StubGenerator(AnswerGenerator):
    def __init__(self) -> None:
        self.prompts: list[str] = []

    @property
    def is_configured(self) -> bool:
        return True

    def generate(self, prompt: str) -> str:
        self.prompts.append(prompt)
        if "alpha" in prompt.lower():
            return "Answer from Alpha."
        if "beta" in prompt.lower():
            return "Answer from Beta."
        return "Answer from Gamma."


def _make_service(tmp_path):
    settings = Settings(_env_file=None, data_dir=tmp_path / "data", gemini_api_key="test")
    store = VectorStore(settings.index_dir)
    embedder = StubEmbedder()
    generator = StubGenerator()
    service = RagService(settings, store, embedder, generator)
    service.load()
    return settings, store, service, generator


def _add_doc(store: VectorStore, service: RagService, doc_id: str, name: str, text: str, vec: list[float]):
    doc = DocumentRecord(
        id=doc_id,
        filename=name,
        stored_filename=f"{doc_id}.pdf",
        size_bytes=100,
        pages=1,
        chunks=1,
    )
    chunk = Chunk(
        id=store.next_chunk_id,
        text=text,
        source=name,
        page=1,
        document_id=doc_id,
    )
    store.add_document(doc, [chunk], np.array([vec], dtype="float32"))
    with service._sessions_lock:
        service._sessions[doc.session_id] = []
        service._save_sessions_locked()
    return doc


def test_independent_sessions_and_isolation_across_files(tmp_path):
    _, store, service, _ = _make_service(tmp_path)

    doc_a = _add_doc(store, service, "doc-a", "alpha.pdf", "Alpha topic details", [1.0, 0.0, 0.0, 0.0])
    doc_b = _add_doc(store, service, "doc-b", "beta.pdf", "Beta topic details", [0.0, 1.0, 0.0, 0.0])
    doc_c = _add_doc(store, service, "doc-c", "gamma.pdf", "Gamma topic details", [0.0, 0.0, 1.0, 0.0])

    # 3 distinct sessions
    assert len({doc_a.session_id, doc_b.session_id, doc_c.session_id}) == 3

    # Ask File A even with a query mentioning beta: must only cite alpha.pdf
    res_a = service.ask("Tell me about beta", session_id=doc_a.session_id, top_k=4, document_id=doc_a.id)
    assert res_a.session_id == doc_a.session_id
    assert [s.source for s in res_a.sources] == ["alpha.pdf"]

    # Ask File B: must only cite beta.pdf
    res_b = service.ask("Tell me about alpha", session_id=doc_b.session_id, top_k=4, document_id=doc_b.id)
    assert res_b.session_id == doc_b.session_id
    assert [s.source for s in res_b.sources] == ["beta.pdf"]

    # Histories are independent
    hist_a = service.get_document_session(doc_a.id)
    hist_b = service.get_document_session(doc_b.id)
    hist_c = service.get_document_session(doc_c.id)
    assert hist_a is not None and len(hist_a.messages) == 2
    assert hist_b is not None and len(hist_b.messages) == 2
    assert hist_c is not None and len(hist_c.messages) == 0

    # Persistence across restart
    _, _, reloaded_service, _ = _make_service(tmp_path)
    reloaded_a = reloaded_service.get_document_session(doc_a.id)
    reloaded_b = reloaded_service.get_document_session(doc_b.id)
    assert reloaded_a is not None and reloaded_a.session_id == doc_a.session_id
    assert len(reloaded_a.messages) == 2
    assert reloaded_b is not None and reloaded_b.session_id == doc_b.session_id
    assert len(reloaded_b.messages) == 2

    # Resetting File A only resets File A
    reset_a = reloaded_service.reset_document_session(doc_a.id)
    assert reset_a is not None
    assert reset_a.session_id != doc_a.session_id
    assert reset_a.messages == []
    still_b = reloaded_service.get_document_session(doc_b.id)
    assert still_b is not None and len(still_b.messages) == 2

    # Deleting File A leaves File B and C intact
    assert reloaded_service.delete_document(doc_a.id) is True
    assert reloaded_service.get_document_session(doc_a.id) is None
    assert reloaded_service.get_document_session(doc_b.id) is not None
    assert reloaded_service.get_document_session(doc_c.id) is not None


def test_document_session_endpoints(tmp_path):
    from fastapi.testclient import TestClient

    settings = Settings(_env_file=None, data_dir=tmp_path / "data", gemini_api_key=None)
    app = create_app(settings)
    with TestClient(app) as client:
        assert client.get("/api/v1/documents/missing/session").status_code == 404
        assert client.post("/api/v1/documents/missing/session/reset").status_code == 404
