"use client";

import { ArrowUpRight, FileText, Loader2, Trash2 } from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";
import type { DocumentOut } from "@/lib/types";
import { formatBytes, formatDate } from "@/lib/format";

function DocumentRow({
  document,
  workspace,
  isActive,
  onSelect,
}: {
  document: DocumentOut;
  workspace: Workspace;
  isActive: boolean;
  onSelect?: (documentId: string) => void;
}) {
  const isDeleting = workspace.deletingId === document.id;
  const hasLocalPreview = Boolean(workspace.localPdfUrls[document.id]);
  const msgCount = (workspace.messagesByDoc[document.id] ?? []).length;

  return (
    <li
      className={`group relative rounded-[8px] border transition-colors ${
        isActive
          ? "border-[#526B62]/45 bg-[#EAE8E1]"
          : "border-[#DAD7CE]/80 bg-[#FFFFFF] hover:border-[#DAD7CE] hover:bg-[#EAE8E1]/45"
      }`}
    >
      {isActive ? (
        <span
          aria-hidden
          className="absolute top-2 bottom-2 left-0 w-0.5 rounded-r bg-[#526B62]"
        />
      ) : null}

      <div className="flex items-start gap-2.5 p-2.5">
        <button
          type="button"
          onClick={() => {
            workspace.selectDocument(document.id, 1);
            onSelect?.(document.id);
          }}
          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
        >
          <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border ${
              isActive
                ? "border-[#526B62]/30 bg-[#FFFFFF] text-[#526B62]"
                : "border-[#DAD7CE] bg-[#F5F3ED] text-[#77756F]"
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden />
          </span>

          <span className="min-w-0 flex-1">
            <span
              className="block truncate text-[13px] font-medium text-[#191919]"
              title={document.filename}
            >
              {document.filename}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] text-[#77756F]">
              <span>
                {document.pages} {document.pages === 1 ? "p." : "pp."}
              </span>
              <span aria-hidden>·</span>
              <span>{formatBytes(document.size_bytes)}</span>
              {msgCount > 0 ? (
                <>
                  <span aria-hidden>·</span>
                  <span className="text-[#526B62]">{msgCount} msgs</span>
                </>
              ) : null}
              {hasLocalPreview ? (
                <>
                  <span aria-hidden>·</span>
                  <span className="text-[#526B62]">PDF ready</span>
                </>
              ) : null}
            </span>
          </span>
        </button>

        <button
          type="button"
          disabled={isDeleting}
          onClick={(event) => {
            event.stopPropagation();
            if (
              window.confirm(
                `Remove “${document.filename}” from your library? Answers will no longer cite it.`,
              )
            ) {
              void workspace.deleteDocument(document);
            }
          }}
          className="shrink-0 rounded-[6px] p-1 text-[#77756F] opacity-70 transition-colors hover:bg-[#F5F3ED] hover:text-[#8B3A3A] group-hover:opacity-100 disabled:opacity-40"
          aria-label={`Delete ${document.filename}`}
          title="Delete document"
        >
          {isDeleting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          )}
        </button>
      </div>
    </li>
  );
}

function DocumentGridCard({
  document,
  workspace,
  onSelect,
}: {
  document: DocumentOut;
  workspace: Workspace;
  onSelect?: (documentId: string) => void;
}) {
  const isDeleting = workspace.deletingId === document.id;

  return (
    <li className="group flex flex-col justify-between rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] p-4 transition-colors hover:border-[#526B62]">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            workspace.selectDocument(document.id, 1);
            onSelect?.(document.id);
          }}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] text-[#526B62]">
            <FileText className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span
              className="block truncate text-sm font-medium text-[#191919]"
              title={document.filename}
            >
              {document.filename}
            </span>
            <span className="mt-1 block font-mono text-[11px] text-[#77756F]">
              {document.pages} {document.pages === 1 ? "page" : "pages"} ·{" "}
              {document.chunks} chunks · {formatBytes(document.size_bytes)}
            </span>
          </span>
        </button>

        <button
          type="button"
          disabled={isDeleting}
          onClick={() => {
            if (
              window.confirm(
                `Remove “${document.filename}” from your library? Answers will no longer cite it.`,
              )
            ) {
              void workspace.deleteDocument(document);
            }
          }}
          className="shrink-0 rounded-[6px] p-1.5 text-[#77756F] transition-colors hover:bg-[#EAE8E1] hover:text-[#8B3A3A] disabled:opacity-40"
          aria-label={`Delete ${document.filename}`}
          title="Delete document"
        >
          {isDeleting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Trash2 className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[#DAD7CE]/70 pt-3">
        <span className="font-mono text-[11px] text-[#77756F]">
          Added {formatDate(document.uploaded_at)}
        </span>
        <button
          type="button"
          onClick={() => {
            workspace.selectDocument(document.id, 1);
            onSelect?.(document.id);
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#526B62] transition-colors hover:text-[#191919]"
        >
          Open
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </li>
  );
}

export function DocumentList({
  workspace,
  variant = "sidebar",
  onSelectDocument,
}: {
  workspace: Workspace;
  variant?: "sidebar" | "grid";
  onSelectDocument?: (documentId: string) => void;
}) {
  const { documents, documentsLoading, activeDocumentId } = workspace;

  if (documentsLoading) {
    return (
      <div
        className={
          variant === "grid"
            ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            : "space-y-2"
        }
        aria-label="Loading documents"
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-[64px] animate-pulse rounded-[8px] border border-[#DAD7CE]/60 bg-[#EAE8E1]"
          />
        ))}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="rounded-[8px] border border-dashed border-[#DAD7CE] bg-[#FFFFFF]/60 px-4 py-6 text-center">
        <p className="text-xs font-medium text-[#191919]">No documents indexed</p>
        <p className="mt-1 text-xs text-[#77756F]">
          Upload a PDF above to begin researching.
        </p>
      </div>
    );
  }

  if (variant === "grid") {
    return (
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {documents.map((document) => (
          <DocumentGridCard
            key={document.id}
            document={document}
            workspace={workspace}
            onSelect={onSelectDocument}
          />
        ))}
      </ul>
    );
  }

  return (
    <ul className="space-y-1.5">
      {documents.map((document) => (
        <DocumentRow
          key={document.id}
          document={document}
          workspace={workspace}
          isActive={document.id === activeDocumentId}
          onSelect={onSelectDocument}
        />
      ))}
    </ul>
  );
}
