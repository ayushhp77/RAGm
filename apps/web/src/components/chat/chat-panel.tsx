"use client";

import { BookOpen, Loader2, Plus, Sparkles } from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";
import { Composer } from "./composer";
import { HighlightLegend, MessageList } from "./message-list";

const SUGGESTIONS = [
  "Summarize the key ideas in this document",
  "What are the most important concepts to revise?",
  "Explain the hardest idea in simple words",
  "List topics I should focus on for exams",
];

function EmptyState({ workspace }: { workspace: Workspace }) {
  const { activeDocument, sessionLoading } = workspace;
  const hasDocuments = workspace.documents.length > 0;

  if (sessionLoading) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-5 py-8 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-[#526B62]" aria-hidden />
        <p className="mt-3 text-xs text-[#77756F]">
          Loading agent session for {activeDocument?.filename ?? "document"}…
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-center px-5 py-8">
      <div className="mx-auto w-full max-w-sm">
        <div className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] text-[#526B62]">
          {hasDocuments ? (
            <Sparkles className="h-4 w-4" aria-hidden />
          ) : (
            <BookOpen className="h-4 w-4" aria-hidden />
          )}
        </div>

        <h3 className="mt-4 text-base font-medium tracking-tight text-[#191919]">
          {activeDocument
            ? `Ask about ${activeDocument.filename}`
            : hasDocuments
              ? "Interrogate your document"
              : "Upload a PDF to begin"}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#77756F]">
          {activeDocument
            ? "This dedicated agent session is isolated to the selected document and cites its exact source pages."
            : "Add a document from the library panel to ask questions and receive page-cited answers."}
        </p>

        {hasDocuments ? (
          <>
            <div className="mt-5 space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
                Suggested prompts
              </p>
              <div className="flex flex-col gap-1.5">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void workspace.sendMessage(suggestion)}
                    disabled={workspace.isSending}
                    className="rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF] px-3 py-2 text-left text-xs font-medium text-[#191919] transition-colors hover:border-[#526B62] hover:bg-[#EAE8E1]/50 disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <HighlightLegend />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function ChatPanel({ workspace }: { workspace: Workspace }) {
  const { activeDocument, messages, isSending, startNewChat, focusCitation } = workspace;
  const hasDocuments = workspace.documents.length > 0;

  return (
    <section
      aria-label="Document Assistant"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-[#DAD7CE] bg-[#FFFFFF]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#DAD7CE] bg-[#FFFFFF] px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className="text-sm font-medium tracking-tight text-[#191919]">
              Document Assistant
            </h2>
            {messages.length > 0 ? (
              <span className="font-mono text-[11px] text-[#77756F]">
                {messages.length}{" "}
                {messages.length === 1 ? "entry" : "entries"}
              </span>
            ) : null}
          </div>
          {activeDocument ? (
            <p
              className="mt-0.5 truncate font-mono text-[11px] text-[#526B62]"
              title={`Active session ${activeDocument.session_id} for ${activeDocument.filename}`}
            >
              {activeDocument.filename} · session {activeDocument.session_id.slice(0, 6)}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void startNewChat()}
          disabled={isSending || !activeDocument}
          className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] px-2.5 py-1 text-xs font-medium text-[#191919] transition-colors hover:border-[#526B62] hover:bg-[#EAE8E1] disabled:opacity-50"
          title="Reset conversation for this document only"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          New session
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <EmptyState workspace={workspace} />
        ) : (
          <div className="divide-y divide-[#DAD7CE]/70">
            <MessageList
              messages={messages}
              isSending={isSending}
              onFocusCitation={focusCitation}
            />
          </div>
        )}
      </div>

      {messages.length > 0 ? (
        <div className="border-t border-[#DAD7CE]/60 bg-[#F5F3ED]/60 px-4 py-2">
          <HighlightLegend />
        </div>
      ) : null}

      <Composer
        disabled={workspace.healthState.status === "offline" || !hasDocuments}
        isSending={isSending}
        hasDocuments={hasDocuments}
        onSend={(question) => void workspace.sendMessage(question)}
      />
    </section>
  );
}
