"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, Plus } from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";

export function UploadZone({
  workspace,
  variant = "compact",
}: {
  workspace: Workspace;
  variant?: "hero" | "compact";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { uploadState, uploadFiles } = workspace;

  function handleFiles(files: FileList | null) {
    if (files && files.length > 0) uploadFiles(files);
  }

  const isHero = variant === "hero";

  return (
    <div>
      <button
        type="button"
        aria-label="Upload PDF documents"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`group flex w-full flex-col transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#526B62] ${
          isHero
            ? "items-center justify-center rounded-[10px] border border-dashed px-6 py-12 text-center"
            : "gap-2.5 rounded-[8px] border border-dashed px-3.5 py-3 text-left"
        } ${
          isDragging
            ? "border-[#526B62] bg-[#EAE8E1]"
            : "border-[#DAD7CE] bg-[#FFFFFF] hover:border-[#526B62] hover:bg-[#EAE8E1]/40"
        }`}
      >
        {isHero ? (
          <>
            <span className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#DAD7CE] bg-[#F5F3ED] text-[#526B62] transition-colors group-hover:border-[#526B62]/40 group-hover:bg-[#FFFFFF]">
              {uploadState ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
              ) : (
                <FileUp className="h-5 w-5" aria-hidden />
              )}
            </span>
            <span className="mt-4 block text-base font-medium tracking-tight text-[#191919]">
              {uploadState ? "Indexing document…" : "Drop PDF documents here"}
            </span>
            <span className="mt-1 block text-sm text-[#77756F]">
              or click to browse from your computer
            </span>
            <span className="mt-3 inline-flex items-center gap-2 rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] px-2.5 py-1 font-mono text-[11px] text-[#77756F]">
              PDF format · Up to 25 MB per file
            </span>
          </>
        ) : (
          <span className="flex w-full items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] text-[#526B62]">
              {uploadState ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <FileUp className="h-4 w-4" aria-hidden />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-[#191919]">
                {uploadState ? "Indexing…" : "Upload PDF"}
              </span>
              <span className="block truncate font-mono text-[11px] text-[#77756F]">
                Drop or browse · 25 MB max
              </span>
            </span>
            <Plus
              className="h-4 w-4 shrink-0 text-[#77756F] transition-colors group-hover:text-[#191919]"
              aria-hidden
            />
          </span>
        )}

        {uploadState ? (
          <span className={isHero ? "mt-5 w-full max-w-sm" : "w-full"}>
            <span className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#77756F]">
              <span className="truncate">{uploadState.filename}</span>
              <span className="shrink-0">
                {uploadState.progress < 100
                  ? `${uploadState.progress}%`
                  : "Processing…"}
              </span>
            </span>
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[#EAE8E1]">
              <span
                className="block h-full rounded-full bg-[#526B62] transition-[width] duration-200"
                style={{ width: `${uploadState.progress}%` }}
              />
            </span>
          </span>
        ) : null}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = ""; // allow re-uploading the same file
        }}
      />
    </div>
  );
}
