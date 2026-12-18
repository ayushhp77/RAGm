"use client";

/**
 * All workspace state lives here so the components stay presentational:
 * API health, document library, uploads (queued, with progress), per-document
 * agent sessions, and localStorage persistence of each file's conversation.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError, api } from "@/lib/api";
import type { DocumentOut, HealthOut, SourceRef, UiMessage } from "@/lib/types";

const MESSAGES_BY_DOC_KEY = "seekwell.messagesByDoc";

type HealthState =
  | { status: "loading"; health: null }
  | { status: "online"; health: HealthOut }
  | { status: "offline"; health: null };

interface UploadState {
  filename: string;
  progress: number; // 0–100
}

function newMessageId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function useWorkspace() {
  const [healthState, setHealthState] = useState<HealthState>({
    status: "loading",
    health: null,
  });
  const [documents, setDocuments] = useState<DocumentOut[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [messagesByDoc, setMessagesByDoc] = useState<Record<string, UiMessage[]>>({});
  const [sendingByDoc, setSendingByDoc] = useState<Record<string, boolean>>({});
  const [sessionLoadingDocId, setSessionLoadingDocId] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<UploadState | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [localPdfUrls, setLocalPdfUrls] = useState<Record<string, string>>({});
  const [viewerPage, setViewerPage] = useState<number>(1);
  const uploadQueueRef = useRef<File[]>([]);
  const uploadingRef = useRef(false);
  const localPdfUrlsRef = useRef<Record<string, string>>({});
  const hydratedSessionsRef = useRef<Set<string>>(new Set());

  // -- restore per-document messages from localStorage -------------------
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(MESSAGES_BY_DOC_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional post-mount restore from localStorage
          setMessagesByDoc(parsed as Record<string, UiMessage[]>);
        }
      }
    } catch {
      // Corrupt/unavailable storage: start with empty sessions.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        MESSAGES_BY_DOC_KEY,
        JSON.stringify(messagesByDoc),
      );
    } catch {
      // Storage full/blocked: chat still works in-memory.
    }
  }, [messagesByDoc]);

  // -- health + documents -------------------------------------------------
  const refreshHealth = useCallback(async () => {
    try {
      const health = await api.getHealth();
      setHealthState({ status: "online", health });
    } catch {
      setHealthState({ status: "offline", health: null });
    }
  }, []);

  useEffect(() => {
    localPdfUrlsRef.current = localPdfUrls;
  }, [localPdfUrls]);

  useEffect(() => {
    return () => {
      Object.values(localPdfUrlsRef.current).forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, []);

  const refreshDocuments = useCallback(async () => {
    try {
      const list = await api.listDocuments();
      setDocuments(list);
      setActiveDocumentId((prev) => {
        if (prev && list.some((doc) => doc.id === prev)) return prev;
        return list.length > 0 ? list[0].id : null;
      });
    } catch (error) {
      setBannerError(errorMessage(error, "Could not load your documents."));
    } finally {
      setDocumentsLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshHealth();
    void refreshDocuments();
    const id = setInterval(() => void refreshHealth(), 30_000);
    return () => clearInterval(id);
  }, [refreshHealth, refreshDocuments]);

  // Hydrate the active document's persisted session from the backend if not yet loaded locally.
  useEffect(() => {
    if (!activeDocumentId) return;
    if (hydratedSessionsRef.current.has(activeDocumentId)) return;
    const localExisting = messagesByDoc[activeDocumentId];
    if (localExisting && localExisting.length > 0) {
      hydratedSessionsRef.current.add(activeDocumentId);
      return;
    }

    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessionLoadingDocId(activeDocumentId);
    void api
      .getDocumentSession(activeDocumentId)
      .then((session) => {
        if (cancelled) return;
        hydratedSessionsRef.current.add(activeDocumentId);
        if (session.messages.length > 0) {
          setMessagesByDoc((prev) => {
            if ((prev[activeDocumentId] ?? []).length > 0) return prev;
            return {
              ...prev,
              [activeDocumentId]: session.messages.map((m, idx) => ({
                id: `${session.session_id}-${idx}`,
                role: m.role,
                content: m.content,
                createdAt: new Date().toISOString(),
              })),
            };
          });
        }
      })
      .catch(() => {
        // Non-fatal: session may not exist on older servers or offline state.
      })
      .finally(() => {
        if (!cancelled) {
          setSessionLoadingDocId((cur) => (cur === activeDocumentId ? null : cur));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeDocumentId, messagesByDoc]);

  const activeDocument = useMemo(
    () => documents.find((d) => d.id === activeDocumentId) ?? documents[0] ?? null,
    [documents, activeDocumentId],
  );

  const messages = useMemo(
    () => (activeDocument ? (messagesByDoc[activeDocument.id] ?? []) : []),
    [activeDocument, messagesByDoc],
  );

  const isSending = activeDocument ? Boolean(sendingByDoc[activeDocument.id]) : false;
  const sessionLoading =
    activeDocument !== null && sessionLoadingDocId === activeDocument.id;

  // -- uploads (sequential queue with progress) ---------------------------
  const processQueue = useCallback(async () => {
    if (uploadingRef.current) return;
    uploadingRef.current = true;
    try {
      while (uploadQueueRef.current.length > 0) {
        const file = uploadQueueRef.current.shift() as File;
        setUploadState({ filename: file.name, progress: 0 });
        try {
          const result = await api.uploadDocument(file, (progress) =>
            setUploadState({ filename: file.name, progress }),
          );
          const doc = result.document;
          const objectUrl = URL.createObjectURL(file);
          setLocalPdfUrls((prev) => ({
            ...prev,
            [doc.id]: objectUrl,
          }));
          setDocuments((prev) =>
            prev.some((d) => d.id === doc.id) ? prev : [doc, ...prev],
          );
          setMessagesByDoc((prev) =>
            doc.id in prev ? prev : { ...prev, [doc.id]: [] },
          );
          hydratedSessionsRef.current.add(doc.id);
          setActiveDocumentId(doc.id);
          setViewerPage(1);
          setBannerError(null);
        } catch (error) {
          setBannerError(
            `Upload failed for “${file.name}”: ${errorMessage(error, "Unknown error.")}`,
          );
        }
      }
    } finally {
      uploadingRef.current = false;
      setUploadState(null);
      void refreshHealth();
    }
  }, [refreshHealth]);

  const uploadFiles = useCallback(
    (files: FileList | File[]) => {
      const pdfs = Array.from(files).filter((f) =>
        f.name.toLowerCase().endsWith(".pdf"),
      );
      if (pdfs.length === 0) {
        setBannerError("Only PDF files can be uploaded.");
        return;
      }
      uploadQueueRef.current.push(...pdfs);
      void processQueue();
    },
    [processQueue],
  );

  // -- documents ----------------------------------------------------------
  const deleteDocument = useCallback(
    async (document: DocumentOut) => {
      setDeletingId(document.id);
      try {
        await api.deleteDocument(document.id);
        setLocalPdfUrls((prev) => {
          const existing = prev[document.id];
          if (existing) URL.revokeObjectURL(existing);
          const next = { ...prev };
          delete next[document.id];
          return next;
        });
        setMessagesByDoc((prev) => {
          const next = { ...prev };
          delete next[document.id];
          return next;
        });
        setSendingByDoc((prev) => {
          const next = { ...prev };
          delete next[document.id];
          return next;
        });
        hydratedSessionsRef.current.delete(document.id);
        setDocuments((prev) => {
          const remaining = prev.filter((d) => d.id !== document.id);
          setActiveDocumentId((current) => {
            if (current !== document.id) return current;
            return remaining.length > 0 ? remaining[0].id : null;
          });
          return remaining;
        });
        void refreshHealth();
      } catch (error) {
        setBannerError(
          `Could not delete “${document.filename}”: ${errorMessage(error, "Unknown error.")}`,
        );
      } finally {
        setDeletingId(null);
      }
    },
    [refreshHealth],
  );

  // -- per-document chat --------------------------------------------------
  const sendMessage = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      const targetDoc = activeDocument;
      if (!question || !targetDoc || sendingByDoc[targetDoc.id]) return;

      const docId = targetDoc.id;
      const userMessage: UiMessage = {
        id: newMessageId(),
        role: "user",
        content: question,
        createdAt: new Date().toISOString(),
      };
      setMessagesByDoc((prev) => ({
        ...prev,
        [docId]: [...(prev[docId] ?? []), userMessage],
      }));
      setSendingByDoc((prev) => ({ ...prev, [docId]: true }));
      setBannerError(null);

      try {
        const response = await api.askQuestion({
          question,
          session_id: targetDoc.session_id,
          document_id: docId,
        });
        if (response.session_id && response.session_id !== targetDoc.session_id) {
          setDocuments((prev) =>
            prev.map((d) =>
              d.id === docId ? { ...d, session_id: response.session_id } : d,
            ),
          );
        }
        setMessagesByDoc((prev) => ({
          ...prev,
          [docId]: [
            ...(prev[docId] ?? []),
            {
              id: newMessageId(),
              role: "assistant",
              content: response.answer,
              sources: response.sources,
              createdAt: new Date().toISOString(),
            },
          ],
        }));
      } catch (error) {
        setBannerError(errorMessage(error, "The assistant could not answer."));
        setMessagesByDoc((prev) => ({
          ...prev,
          [docId]: (prev[docId] ?? []).filter((m) => m.id !== userMessage.id),
        }));
      } finally {
        setSendingByDoc((prev) => ({ ...prev, [docId]: false }));
      }
    },
    [activeDocument, sendingByDoc],
  );

  const startNewChat = useCallback(async () => {
    const targetDoc = activeDocument;
    if (!targetDoc || sendingByDoc[targetDoc.id]) return;

    const docId = targetDoc.id;
    setMessagesByDoc((prev) => ({ ...prev, [docId]: [] }));
    setBannerError(null);
    try {
      const reset = await api.resetDocumentSession(docId);
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId ? { ...d, session_id: reset.session_id } : d,
        ),
      );
    } catch {
      // Even if offline, the local history for this file is cleared without affecting others.
    }
  }, [activeDocument, sendingByDoc]);

  const selectDocument = useCallback((documentId: string, page = 1) => {
    setActiveDocumentId(documentId);
    setViewerPage(Math.max(1, page));
  }, []);

  const attachLocalPdf = useCallback((documentId: string, file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setBannerError("Only PDF files can be previewed.");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalPdfUrls((prev) => {
      const existing = prev[documentId];
      if (existing) URL.revokeObjectURL(existing);
      return { ...prev, [documentId]: objectUrl };
    });
    setActiveDocumentId(documentId);
    setViewerPage(1);
    setBannerError(null);
  }, []);

  const focusCitation = useCallback(
    (source: SourceRef) => {
      const match =
        documents.find((d) => source.document_id && d.id === source.document_id) ??
        documents.find((d) => d.filename === source.source);
      if (match) {
        setActiveDocumentId(match.id);
        const targetPage = Number.isFinite(source.page)
          ? Math.min(Math.max(1, source.page), Math.max(1, match.pages))
          : 1;
        setViewerPage(targetPage);
      }
    },
    [documents],
  );

  return {
    healthState,
    documents,
    documentsLoading,
    activeDocument,
    messages,
    messagesByDoc,
    isSending,
    sessionLoading,
    uploadState,
    deletingId,
    bannerError,
    setBannerError,
    activeDocumentId,
    localPdfUrls,
    viewerPage,
    setViewerPage,
    selectDocument,
    attachLocalPdf,
    focusCitation,
    refreshHealth,
    refreshDocuments,
    uploadFiles,
    deleteDocument,
    sendMessage,
    startNewChat,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
