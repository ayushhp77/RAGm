"use client";

import { Fragment, useEffect, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen } from "lucide-react";

import type { SourceRef, UiMessage } from "@/lib/types";
import { formatScore } from "@/lib/format";

/** Editorial markdown styles for assistant responses. */
const MARKDOWN =
  "break-words text-[13.5px] leading-[1.65] text-[#191919] " +
  "[&_p]:my-2.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 " +
  "[&_ul]:my-2.5 [&_ul]:list-disc [&_ul]:pl-5 " +
  "[&_ol]:my-2.5 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_li]:my-1 [&_li]:marker:text-[#526B62] " +
  // Highlight system (matches prompts.py): important, feature, example.
  "[&_strong]:rounded-[4px] [&_strong]:bg-[#F2E6E4] [&_strong]:px-1 [&_strong]:py-0.5 " +
  "[&_strong]:font-semibold [&_strong]:text-[#6B2D28] " +
  "[&_em]:rounded-[4px] [&_em]:bg-[#F3ECD8] [&_em]:px-1 [&_em]:py-0.5 [&_em]:italic " +
  "[&_em]:text-[#6A521D] " +
  "[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:border-b [&_h1]:border-[#DAD7CE] [&_h1]:pb-1 [&_h1]:text-[15px] [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:text-[#191919] " +
  "[&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2]:text-[14px] [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-[#191919] " +
  "[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-[13.5px] [&_h3]:font-semibold [&_h3]:text-[#526B62] " +
  "[&_a]:text-[#526B62] [&_a]:underline [&_a]:underline-offset-2 " +
  "[&_code]:rounded-[4px] [&_code]:bg-[#E6ECE9] [&_code]:px-1 [&_code]:py-0.5 " +
  "[&_code]:font-mono [&_code]:text-[12px] [&_code]:font-medium [&_code]:text-[#334941] " +
  "[&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-[6px] [&_pre]:border [&_pre]:border-[#DAD7CE] [&_pre]:bg-[#F5F3ED] [&_pre]:p-3 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:font-mono [&_pre_code]:text-[12px] [&_pre_code]:text-[#191919] " +
  "[&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-[#526B62] [&_blockquote]:pl-3 [&_blockquote]:text-[#77756F] " +
  "[&_table]:w-full [&_table]:border-collapse [&_table]:text-[12.5px] " +
  "[&_th]:border-b [&_th]:border-[#DAD7CE] [&_th]:bg-[#EAE8E1] [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-medium [&_th]:text-[#191919] " +
  "[&_td]:border-t [&_td]:border-[#DAD7CE]/70 [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:align-top " +
  "[&_hr]:my-4 [&_hr]:border-[#DAD7CE]";

/**
 * Tables get a horizontal-scroll wrapper so wide tables scroll cleanly
 * inside the assistant pane.
 */
const MARKDOWN_COMPONENTS: Components = {
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-[6px] border border-[#DAD7CE] bg-[#FFFFFF]">
      <table className="w-full border-collapse text-[12.5px] leading-relaxed">
        {children}
      </table>
    </div>
  ),
};

/** Explains the semantic highlight convention used in assistant responses. */
export function HighlightLegend() {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-[#77756F]"
      aria-label="Highlight legend"
    >
      <span className="font-mono text-[10px] uppercase tracking-wider">
        Markup:
      </span>
      <span className="rounded-[4px] bg-[#F2E6E4] px-1.5 py-0.5 font-medium text-[#6B2D28]">
        Key term
      </span>
      <span className="rounded-[4px] bg-[#F3ECD8] px-1.5 py-0.5 italic text-[#6A521D]">
        Feature
      </span>
      <span className="rounded-[4px] bg-[#E6ECE9] px-1.5 py-0.5 font-mono text-[10px] text-[#334941]">
        Example
      </span>
    </div>
  );
}

function SourceChips({
  sources,
  onFocusCitation,
}: {
  sources?: SourceRef[];
  onFocusCitation?: (source: SourceRef) => void;
}) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="mt-3.5 border-t border-[#DAD7CE]/60 pt-2.5" aria-label="Sources">
      <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
        Citations
      </p>
      <div className="flex flex-wrap gap-1.5">
        {sources.map((source, index) => {
          const score = formatScore(source.score);
          return (
            <button
              key={`${source.source}-${source.page}-${index}`}
              type="button"
              onClick={() => onFocusCitation?.(source)}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#DAD7CE] bg-[#F5F3ED] px-2 py-0.5 font-mono text-[11px] text-[#191919] transition-colors hover:border-[#526B62] hover:bg-[#EAE8E1]"
              title={score ? `${source.source} · ${score}` : source.source}
            >
              <BookOpen className="h-3 w-3 text-[#526B62]" aria-hidden />
              <span className="max-w-[150px] truncate">{source.source}</span>
              <span className="text-[#526B62]">p.{source.page}</span>
              {score ? (
                <span className="shrink-0 whitespace-nowrap text-[#77756F]">
                  · {score}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MessageEntry({
  message,
  onFocusCitation,
}: {
  message: UiMessage;
  onFocusCitation?: (source: SourceRef) => void;
}) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <div className="bg-[#F5F3ED]/60 px-4 py-3">
        <p className="font-mono text-[10px] uppercase tracking-wider text-[#77756F]">
          Question
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium leading-relaxed text-[#191919]">
          {message.content}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[#FFFFFF] px-4 py-4">
      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[#526B62]">
        Response
      </p>
      <div className={MARKDOWN}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={MARKDOWN_COMPONENTS}
        >
          {message.content}
        </ReactMarkdown>
      </div>
      <SourceChips sources={message.sources} onFocusCitation={onFocusCitation} />
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="bg-[#FFFFFF] px-4 py-4" aria-label="Assistant is thinking">
      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[#526B62]">
        Response
      </p>
      <div className="flex items-center gap-2 text-xs text-[#77756F]">
        <span className="inline-flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#526B62]"
              style={{ animationDelay: `${i * 180}ms` }}
            />
          ))}
        </span>
        <span>Searching indexed passages…</span>
      </div>
    </div>
  );
}

export function MessageList({
  messages,
  isSending,
  onFocusCitation,
}: {
  messages: UiMessage[];
  isSending: boolean;
  onFocusCitation?: (source: SourceRef) => void;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  return (
    <div>
      {messages.map((message) => (
        <Fragment key={message.id}>
          <MessageEntry
            message={message}
            onFocusCitation={onFocusCitation}
          />
        </Fragment>
      ))}
      {isSending ? <TypingIndicator /> : null}
      <div ref={bottomRef} />
    </div>
  );
}
