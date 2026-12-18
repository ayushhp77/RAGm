"use client";

import { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileSearch,
  FileText,
  FolderOpen,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";
import { formatBytes, formatDate } from "@/lib/format";

const ZOOM_STEPS = [75, 90, 100, 125, 150, 175];

export function PdfViewer({ workspace }: { workspace: Workspace }) {
  const {
    documents,
    activeDocumentId,
    localPdfUrls,
    viewerPage,
    setViewerPage,
    attachLocalPdf,
    sendMessage,
    isSending,
    healthState,
  } = workspace;

  const [zoom, setZoom] = useState(100);
  const attachInputRef = useRef<HTMLInputElement>(null);

  const activeDoc =
    documents.find((d) => d.id === activeDocumentId) ?? documents[0] ?? null;

  if (!activeDoc) {
    return (
      <section
        aria-label="Document viewer"
        className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-[10px] border border-[#DAD7CE] bg-[#EAE8E1]/60 p-8 text-center"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] text-[#77756F]">
          <FileSearch className="h-5 w-5" aria-hidden />
        </div>
        <h2 className="mt-4 text-base font-medium text-[#191919]">
          No document selected
        </h2>
        <p className="mt-1 max-w-sm text-sm text-[#77756F]">
          Upload a PDF or select one from the document navigation panel to
          inspect it here.
        </p>
      </section>
    );
  }

  const localUrl = localPdfUrls[activeDoc.id] ?? null;
  const totalPages = Math.max(1, activeDoc.pages);
  const clampedPage = Math.min(Math.max(1, viewerPage), totalPages);
  const apiOffline = healthState.status === "offline";

  const zoomIndex = ZOOM_STEPS.indexOf(zoom);
  const canZoomOut = zoomIndex > 0;
  const canZoomIn = zoomIndex >= 0 && zoomIndex < ZOOM_STEPS.length - 1;

  return (
    <section
      aria-label="Document viewer"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-[#DAD7CE] bg-[#FFFFFF]"
    >
      {/* Document Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DAD7CE] bg-[#FFFFFF] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] text-[#526B62]">
            <FileText className="h-3.5 w-3.5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2
              className="truncate text-sm font-medium text-[#191919]"
              title={activeDoc.filename}
            >
              {activeDoc.filename}
            </h2>
            <p className="font-mono text-[11px] text-[#77756F]">
              {activeDoc.pages} {activeDoc.pages === 1 ? "page" : "pages"} ·{" "}
              {activeDoc.chunks} chunks · {formatBytes(activeDoc.size_bytes)}
            </p>
          </div>
        </div>

        {/* Page navigation + Zoom + Summarize */}
        <div className="flex flex-wrap items-center gap-1.5">
          {localUrl ? (
            <>
              <div className="inline-flex items-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewerPage(Math.max(1, clampedPage - 1))}
                  disabled={clampedPage <= 1}
                  className="rounded-[4px] p-1 text-[#191919] transition-colors hover:bg-[#FFFFFF] disabled:opacity-35"
                  aria-label="Previous page"
                  title="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="px-2 font-mono text-[11px] text-[#191919]">
                  {clampedPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewerPage(Math.min(totalPages, clampedPage + 1))
                  }
                  disabled={clampedPage >= totalPages}
                  className="rounded-[4px] p-1 text-[#191919] transition-colors hover:bg-[#FFFFFF] disabled:opacity-35"
                  aria-label="Next page"
                  title="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>

              <div className="inline-flex items-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] p-0.5">
                <button
                  type="button"
                  onClick={() => canZoomOut && setZoom(ZOOM_STEPS[zoomIndex - 1])}
                  disabled={!canZoomOut}
                  className="rounded-[4px] p-1 text-[#191919] transition-colors hover:bg-[#FFFFFF] disabled:opacity-35"
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="min-w-[42px] px-1 text-center font-mono text-[11px] text-[#191919]">
                  {zoom}%
                </span>
                <button
                  type="button"
                  onClick={() => canZoomIn && setZoom(ZOOM_STEPS[zoomIndex + 1])}
                  disabled={!canZoomIn}
                  className="rounded-[4px] p-1 text-[#191919] transition-colors hover:bg-[#FFFFFF] disabled:opacity-35"
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => attachInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] px-2.5 py-1 text-xs font-medium text-[#191919] transition-colors hover:border-[#526B62] hover:bg-[#EAE8E1]"
              title="Attach the local PDF file to view its pages in this browser"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#526B62]" aria-hidden />
              Preview local PDF
            </button>
          )}

          <button
            type="button"
            disabled={apiOffline || isSending}
            onClick={() =>
              void sendMessage(
                `Summarize the key ideas and structure of "${activeDoc.filename}".`,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#526B62] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#435951] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Summarize
          </button>
        </div>
      </div>

      {/* Document Stage */}
      <div className="min-h-0 flex-1 overflow-auto bg-[#EAE8E1] p-3 sm:p-4">
        {localUrl ? (
          <div className="mx-auto h-full min-h-[480px] w-full overflow-hidden rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF]">
            <iframe
              key={`${activeDoc.id}-${clampedPage}-${zoom}`}
              src={`${localUrl}#page=${clampedPage}&zoom=${zoom}`}
              title={activeDoc.filename}
              className="h-full w-full border-0 bg-[#FFFFFF]"
            />
          </div>
        ) : (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center py-8">
            <div className="w-full rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4 border-b border-[#DAD7CE] pb-5">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#526B62]">
                    Indexed Document
                  </p>
                  <h3 className="mt-1.5 text-lg font-medium tracking-tight text-[#191919] break-all">
                    {activeDoc.filename}
                  </h3>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] text-[#526B62]">
                  <FileText className="h-5 w-5" aria-hidden />
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-[6px] border border-[#DAD7CE]/80 bg-[#F5F3ED]/60 p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
                    Pages
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-[#191919]">
                    {activeDoc.pages}
                  </dd>
                </div>
                <div className="rounded-[6px] border border-[#DAD7CE]/80 bg-[#F5F3ED]/60 p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
                    Chunks
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-[#191919]">
                    {activeDoc.chunks}
                  </dd>
                </div>
                <div className="rounded-[6px] border border-[#DAD7CE]/80 bg-[#F5F3ED]/60 p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
                    Size
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-[#191919]">
                    {formatBytes(activeDoc.size_bytes)}
                  </dd>
                </div>
                <div className="rounded-[6px] border border-[#DAD7CE]/80 bg-[#F5F3ED]/60 p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
                    Added
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-[#191919]">
                    {formatDate(activeDoc.uploaded_at) || "—"}
                  </dd>
                </div>
              </dl>

              <p className="mt-5 text-sm leading-relaxed text-[#77756F]">
                This document is indexed in your knowledge base and ready for
                question answering in the Document Assistant. Attach the local
                PDF file if you want to render its pages side-by-side in this
                session.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#DAD7CE]/80 pt-5">
                <button
                  type="button"
                  onClick={() => attachInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#191919] transition-colors hover:border-[#526B62] hover:bg-[#F5F3ED]"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#526B62]" aria-hidden />
                  Open local PDF for preview
                </button>
                <button
                  type="button"
                  disabled={apiOffline || isSending}
                  onClick={() =>
                    void sendMessage(
                      `Summarize the key ideas and structure of "${activeDoc.filename}".`,
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#526B62] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#435951] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  Generate summary
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <input
        ref={attachInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) attachLocalPdf(activeDoc.id, file);
          event.target.value = "";
        }}
      />
    </section>
  );
}
