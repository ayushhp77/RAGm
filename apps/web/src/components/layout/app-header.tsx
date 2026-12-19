import { BookOpenCheck, FileText, LayoutGrid, PanelLeft } from "lucide-react";

import { api } from "@/lib/api";
import type { Workspace } from "@/hooks/use-workspace";

function healthLabel(workspace: Workspace): { text: string; dotClass: string } {
  const { healthState } = workspace;
  if (healthState.status === "loading") {
    return { text: "Connecting", dotClass: "bg-[#9A6B2F] animate-pulse" };
  }
  if (healthState.status === "offline") {
    return { text: "API offline", dotClass: "bg-[#8B3A3A]" };
  }
  return healthState.health.gemini_configured
    ? {
        text: "API online",
        dotClass: "bg-[#526B62]",
      }
    : {
        text: "No API key",
        dotClass: "bg-[#9A6B2F]",
      };
}

export function AppHeader({
  workspace,
  viewMode,
  onChangeView,
}: {
  workspace: Workspace;
  viewMode?: "home" | "workspace";
  onChangeView?: (view: "home" | "workspace") => void;
}) {
  const health = healthLabel(workspace);
  const hasDocuments = workspace.documents.length > 0;

  return (
    <header className="sticky top-0 z-20 border-b border-[#DAD7CE] bg-[#F5F3ED]/95 backdrop-blur-sm">
      <div className="flex h-13 w-full items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChangeView?.("home")}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-80"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#526B62] text-white">
              <FileText className="h-4 w-4" aria-hidden />
            </span>
            <span className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-tight text-[#191919]">
                Something About Study
              </span>
              <span className="hidden font-mono text-[11px] text-[#77756F] sm:inline">
                Document Intelligence
              </span>
            </span>
          </button>

          {hasDocuments && onChangeView && viewMode ? (
            <nav
              aria-label="Workspace view"
              className="ml-2 hidden items-center rounded-[6px] border border-[#DAD7CE] bg-[#EAE8E1] p-0.5 sm:inline-flex"
            >
              <button
                type="button"
                onClick={() => onChangeView("home")}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === "home"
                    ? "bg-[#FFFFFF] text-[#191919] shadow-[0_1px_2px_rgba(25,25,25,0.06)]"
                    : "text-[#77756F] hover:text-[#191919]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
                Library
              </button>
              <button
                type="button"
                onClick={() => onChangeView("workspace")}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === "workspace"
                    ? "bg-[#FFFFFF] text-[#191919] shadow-[0_1px_2px_rgba(25,25,25,0.06)]"
                    : "text-[#77756F] hover:text-[#191919]"
                }`}
              >
                <PanelLeft className="h-3.5 w-3.5" aria-hidden />
                Workspace
              </button>
            </nav>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex items-center gap-2 rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#77756F]"
            title={`FastAPI: ${api.baseUrl}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${health.dotClass}`} aria-hidden />
            {health.text}
          </span>
          <a
            href={`${api.baseUrl}/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-[6px] border border-transparent px-2.5 py-1 text-xs font-medium text-[#77756F] transition-colors hover:border-[#DAD7CE] hover:bg-[#FFFFFF] hover:text-[#191919] sm:inline-flex"
          >
            <BookOpenCheck className="h-3.5 w-3.5" aria-hidden />
            API docs
          </a>
        </div>
      </div>
    </header>
  );
}
