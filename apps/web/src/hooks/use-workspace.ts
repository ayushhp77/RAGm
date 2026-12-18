"use client";

/**
 * All workspace state lives here so the components stay presentational:
 * API health, document library, uploads (queued, with progress), chat
 * per session, and localStorage persistence of the conversation.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, api } from "@/lib/api";
import type { DocumentOut, HealthOut, SourceRef, UiMessage } from "@/lib/types";

const SESSION_KEY = "seekwell.sessionId";
const MESSAGES_KEY = "seekwell.messages";

type HealthState =
  | { status: "loading"; health: null }
  | { status: "online"; health: HealthOut }
  | { status: "offline"; health: null };

interface UploadState {
  filename: string;
  progress: number; // 0–100
}

function newSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [sessionId, setSessionId] = useState<string>("");
  const [isSending, setIsSending] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [localPdfUrls, setLocalPdfUrls] = useState<Record<string, string>>({});
  const [viewerPage, setViewerPage] = useState<number>(1);
  const uploadQueueRef = useRef<File[]>([]);
  const uploadingRef = useRef(false);
  const localPdfUrlsRef = useRef<Record<string, string>>({});

  // -- restore session + messages ---------------------------------------
  useEffect(() => {
    let storedSession: string | null = null;
    try {
      storedSession = window.localStorage.getItem(SESSION_KEY);
      const storedMessages = window.localStorage.getItem(MESSAGES_KEY);
      if (storedMessages) {
        const parsed: unknown = JSON.parse(storedMessages);
        // Restoring browser-owned storage after mount is the hydration-safe
        // pattern (reading it during render would mismatch SSR output).
        // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional post-mount restore from localStorage
        if (Array.isArray(parsed)) setMessages(parsed as UiMessage[]);
      }
    } catch {
      // Corrupt/unavailable storage: start a fresh session.
    }
    setSessionId(storedSession ?? newSessionId());
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    try {
      window.localStorage.setItem(SESSION_KEY, sessionId);
    } catch {
      // Storage full/blocked: chat still works in-memory.
    }
  }, [sessionId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MESSAGES_KEY, JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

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
    // documentsLoading starts as `true`, so no synchronous setState is
    // needed before the fetch on mount.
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
    // Initial load + 30s health poll. `refreshHealth`/`refreshDocuments` only
    // call setState after `await`, so nothing runs synchronously here — but the
    // lint rule's interprocedural heuristic still flags direct calls in an
    // effect body (it prefers Server Components for initial data; this panel
    // must poll a browser-reachable API, so the client fetch is intentional).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshHealth();
    void refreshDocuments();
    const id = setInterval(() => void refreshHealth(), 30_000);
    return () => clearInterval(id);
  }, [refreshHealth, refreshDocuments]);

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
          const objectUrl = URL.createObjectURL(file);
          setLocalPdfUrls((prev) => ({
            ...prev,
            [result.document.id]: objectUrl,
          }));
          setDocuments((prev) => [result.document, ...prev]);
          setActiveDocumentId(result.document.id);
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

  // -- chat ---------------------------------------------------------------
  const sendMessage = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || isSending) return;

      const userMessage: UiMessage = {
        id: newSessionId(),
        role: "user",
        content: question,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setIsSending(true);
      setBannerError(null);

      try {
        const response = await api.askQuestion({
          question,
          session_id: sessionId || undefined,
        });
        if (response.session_id) setSessionId(response.session_id);
        setMessages((prev) => [
          ...prev,
          {
            id: newSessionId(),
            role: "assistant",
            content: response.answer,
            sources: response.sources,
            createdAt: new Date().toISOString(),
          },
        ]);
      } catch (error) {
        setBannerError(errorMessage(error, "The assistant could not answer."));
        setMessages((prev) =>
          prev.filter((m) => m.id !== userMessage.id),
        );
      } finally {
        setIsSending(false);
      }
    },
    [isSending, sessionId],
  );

  const startNewChat = useCallback(() => {
    setMessages([]);
    setSessionId(newSessionId());
    setBannerError(null);
  }, []);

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
    messages,
    isSending,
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
