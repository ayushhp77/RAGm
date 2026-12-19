"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  FileSearch,
  LayoutGrid,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";

import { useWorkspace } from "@/hooks/use-workspace";
import { ChatPanel } from "@/components/chat/chat-panel";
import { DocumentList } from "@/components/documents/document-list";
import { PdfViewer } from "@/components/documents/pdf-viewer";
import { UploadZone } from "@/components/documents/upload-zone";
import { AppHeader } from "@/components/layout/app-header";

function Banners({ workspace }: { workspace: ReturnType<typeof useWorkspace> }) {
  const { healthState, bannerError, setBannerError, refreshHealth } = workspace;
  const degraded =
    healthState.status === "online" && !healthState.health.gemini_configured;

  if (
    healthState.status !== "offline" &&
    !degraded &&
    !bannerError
  ) {
    return null;
  }

  return (
    <div className="space-y-2">
      {healthState.status === "offline" ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#D8B4B4] bg-[#FBF5F5] px-4 py-2.5 text-xs text-[#6B2D28]"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            <span>
              The API is not reachable. Start it with{" "}
              <code className="rounded bg-[#F2E6E4] px-1.5 py-0.5 font-mono text-[11px]">
                uvicorn app.main:app --port 8000
              </code>{" "}
              in <code className="font-mono text-[11px]">services/api</code>.
            </span>
          </span>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border border-[#D8B4B4] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#6B2D28] transition-colors hover:bg-[#F2E6E4]"
          >
            <RefreshCw className="h-3 w-3" aria-hidden />
            Retry
          </button>
        </div>
      ) : null}

      {degraded ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[8px] border border-[#DFCEAA] bg-[#FBF8EE] px-4 py-2.5 text-xs text-[#6A521D]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            The API is running <strong>without a Gemini key</strong>, so uploads
            and questions return <strong>503</strong>. Set{" "}
            <code className="rounded bg-[#F3ECD8] px-1.5 py-0.5 font-mono text-[11px]">
              GEMINI_API_KEY
            </code>{" "}
            in <code className="font-mono text-[11px]">services/api/.env</code>{" "}
            and restart the API.
          </span>
        </div>
      ) : null}

      {bannerError ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-[8px] border border-[#D8B4B4] bg-[#FBF5F5] px-4 py-2.5 text-xs text-[#6B2D28]"
        >
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{bannerError}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="shrink-0 rounded-[4px] p-0.5 transition-colors hover:bg-[#F2E6E4]"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function LandingHome({
  workspace,
  onOpenWorkspace,
}: {
  workspace: ReturnType<typeof useWorkspace>;
  onOpenWorkspace: () => void;
}) {
  const { documents } = workspace;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Editorial Hero */}
      <div className="max-w-2xl">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[#526B62]">
          Research &amp; Synthesis Workspace
        </p>
        <h1 className="mt-3 text-3xl font-medium tracking-tight text-[#191919] sm:text-4xl">
          Read, summarize, and interrogate your PDF documents.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#77756F]">
          Upload textbooks, papers, or technical reports. Something About Study
          indexes your pages and answers questions strictly from your
          documents, with verifiable page citations.
        </p>
      </div>

      {/* Prominent Upload Zone */}
      <div className="mt-8">
        <UploadZone workspace={workspace} variant="hero" />
      </div>

      {/* Supported Functionality Strip */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#191919]">
            <Upload className="h-3.5 w-3.5 text-[#526B62]" aria-hidden />
            Upload &amp; Index
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#77756F]">
            PDFs are parsed by page, split into overlapping passages, and
            indexed in a vector store for fast retrieval.
          </p>
        </div>
        <div className="rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#191919]">
            <FileSearch className="h-3.5 w-3.5 text-[#526B62]" aria-hidden />
            Document Summaries
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#77756F]">
            Generate structured overviews, key concepts, and structured tables
            directly from your uploaded material.
          </p>
        </div>
        <div className="rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#191919]">
            <BookOpen className="h-3.5 w-3.5 text-[#526B62]" aria-hidden />
            Page-Cited Q&amp;A
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#77756F]">
            Every answer cites the exact source document and page number—or
            explicitly states when evidence is absent.
          </p>
        </div>
      </div>

      {/* Recently Uploaded Documents */}
      <section className="mt-10 border-t border-[#DAD7CE] pt-8">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-medium text-[#191919]">
              Document Library
            </h2>
            <p className="font-mono text-[11px] text-[#77756F]">
              {documents.length}{" "}
              {documents.length === 1 ? "document" : "documents"} indexed
            </p>
          </div>
          {documents.length > 0 ? (
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#526B62] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#435951]"
            >
              Open workspace
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <DocumentList
          workspace={workspace}
          variant="grid"
          onSelectDocument={() => onOpenWorkspace()}
        />
      </section>
    </div>
  );
}

export function Workspace() {
  const workspace = useWorkspace();
  const { documents, documentsLoading, healthState, messages } = workspace;

  const [viewMode, setViewMode] = useState<"home" | "workspace">("home");
  const [hasAutoEntered, setHasAutoEntered] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<"library" | "document" | "assistant">(
    "document",
  );

  // Automatically enter the three-panel workspace once documents are present on initial load or upload.
  useEffect(() => {
    if (!documentsLoading && documents.length > 0 && !hasAutoEntered) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time transition when library populates
      setViewMode("workspace");
      setHasAutoEntered(true);
    }
    if (!documentsLoading && documents.length === 0) {
      setViewMode("home");
      setHasAutoEntered(false);
    }
  }, [documents.length, documentsLoading, hasAutoEntered]);

  const totalChunks =
    healthState.status === "online"
      ? healthState.health.chunks
      : documents.reduce((sum, doc) => sum + doc.chunks, 0);

  const showHome = viewMode === "home" || documents.length === 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F3ED] text-[#191919]">
      <AppHeader
        workspace={workspace}
        viewMode={showHome ? "home" : "workspace"}
        onChangeView={(mode) => setViewMode(mode)}
      />

      {showHome ? (
        <main className="flex-1">
          <div className="mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6">
            <Banners workspace={workspace} />
          </div>
          <LandingHome
            workspace={workspace}
            onOpenWorkspace={() => setViewMode("workspace")}
          />
        </main>
      ) : (
        <main className="flex min-h-0 flex-1 flex-col gap-2.5 p-2.5 sm:p-3 lg:h-[calc(100vh-53px)] lg:overflow-hidden">
          <Banners workspace={workspace} />

          {/* Mobile / Tablet Panel Switcher */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <div
              role="tablist"
              aria-label="Workspace panels"
              className="grid w-full grid-cols-3 rounded-[8px] border border-[#DAD7CE] bg-[#EAE8E1] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "library"}
                onClick={() => setMobileTab("library")}
                className={`flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-xs font-medium transition-colors ${
                  mobileTab === "library"
                    ? "bg-[#FFFFFF] text-[#191919] shadow-[0_1px_2px_rgba(25,25,25,0.06)]"
                    : "text-[#77756F]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
                Library ({documents.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "document"}
                onClick={() => setMobileTab("document")}
                className={`flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-xs font-medium transition-colors ${
                  mobileTab === "document"
                    ? "bg-[#FFFFFF] text-[#191919] shadow-[0_1px_2px_rgba(25,25,25,0.06)]"
                    : "text-[#77756F]"
                }`}
              >
                <FileSearch className="h-3.5 w-3.5" aria-hidden />
                Document
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "assistant"}
                onClick={() => setMobileTab("assistant")}
                className={`flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-xs font-medium transition-colors ${
                  mobileTab === "assistant"
                    ? "bg-[#FFFFFF] text-[#191919] shadow-[0_1px_2px_rgba(25,25,25,0.06)]"
                    : "text-[#77756F]"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                Assistant{messages.length > 0 ? ` (${messages.length})` : ""}
              </button>
            </div>
          </div>

          {/* Three-Panel Desktop Workspace / Tabbed Mobile Workspace */}
          <div className="flex min-h-0 flex-1 gap-2.5">
            {/* Left Sidebar — Document Navigation */}
            <aside
              aria-label="Document navigation"
              className={`${
                mobileTab === "library" ? "flex w-full" : "hidden"
              } lg:flex lg:flex-col lg:transition-all lg:duration-200 ${
                sidebarOpen ? "lg:w-[260px] lg:shrink-0" : "lg:hidden"
              }`}
            >
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-[#DAD7CE] bg-[#FFFFFF]">
                <div className="flex items-center justify-between border-b border-[#DAD7CE] px-3.5 py-2.5">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#77756F]">
                    Documents
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewMode("home")}
                    className="inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium text-[#526B62] transition-colors hover:bg-[#EAE8E1]"
                  >
                    <LayoutGrid className="h-3 w-3" aria-hidden />
                    Overview
                  </button>
                </div>

                <div className="border-b border-[#DAD7CE]/70 p-2.5">
                  <UploadZone workspace={workspace} variant="compact" />
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
                  <DocumentList
                    workspace={workspace}
                    variant="sidebar"
                    onSelectDocument={() => setMobileTab("document")}
                  />
                </div>

                <div className="border-t border-[#DAD7CE] bg-[#F5F3ED]/60 px-3.5 py-2 font-mono text-[11px] text-[#77756F]">
                  {documents.length}{" "}
                  {documents.length === 1 ? "doc" : "docs"} · {totalChunks}{" "}
                  chunks
                </div>
              </div>
            </aside>

            {/* Center Panel — PDF Viewer */}
            <div
              className={`${
                mobileTab === "document" ? "flex" : "hidden"
              } min-h-0 min-w-0 flex-1 flex-col gap-1.5 lg:flex`}
            >
              {/* Subtle Desktop Panel Controls */}
              <div className="hidden items-center justify-between px-0.5 lg:flex">
                <button
                  type="button"
                  onClick={() => setSidebarOpen((open) => !open)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#77756F] transition-colors hover:border-[#526B62] hover:text-[#191919]"
                  title={sidebarOpen ? "Hide document list" : "Show document list"}
                >
                  {sidebarOpen ? (
                    <PanelLeftClose className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden />
                  )}
                  <span>{sidebarOpen ? "Hide library" : "Library"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAssistantOpen((open) => !open)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#77756F] transition-colors hover:border-[#526B62] hover:text-[#191919]"
                  title={
                    assistantOpen ? "Hide Document Assistant" : "Show Document Assistant"
                  }
                >
                  <span>
                    {assistantOpen ? "Hide assistant" : "Document Assistant"}
                  </span>
                  {assistantOpen ? (
                    <PanelRightClose className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <PanelRightOpen className="h-3.5 w-3.5" aria-hidden />
                  )}
                </button>
              </div>

              <PdfViewer workspace={workspace} />
            </div>

            {/* Right Panel — Document Assistant */}
            <div
              className={`${
                mobileTab === "assistant" ? "flex w-full" : "hidden"
              } min-h-[520px] flex-col lg:flex lg:min-h-0 ${
                assistantOpen ? "lg:w-[390px] lg:shrink-0 xl:w-[420px]" : "lg:hidden"
              }`}
            >
              <ChatPanel workspace={workspace} />
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
