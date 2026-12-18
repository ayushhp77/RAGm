"use client";

import { useRef, useState } from "react";
import { ArrowUp, Loader2 } from "lucide-react";

const MAX_LENGTH = 4000;

export function Composer({
  disabled,
  isSending,
  hasDocuments,
  onSend,
}: {
  disabled: boolean;
  isSending: boolean;
  hasDocuments: boolean;
  onSend: (question: string) => void;
}) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const question = value.trim();
    if (!question || disabled || isSending) return;
    onSend(question);
    setValue("");
    textareaRef.current?.focus();
  }

  return (
    <div className="border-t border-[#DAD7CE] bg-[#F5F3ED]/70 p-3">
      <div className="flex items-end gap-2 rounded-[8px] border border-[#DAD7CE] bg-[#FFFFFF] p-2 transition-colors focus-within:border-[#526B62]">
        <label htmlFor="chat-question" className="sr-only">
          Ask a question about your documents
        </label>
        <textarea
          id="chat-question"
          ref={textareaRef}
          value={value}
          disabled={disabled || isSending}
          rows={2}
          maxLength={MAX_LENGTH}
          placeholder={
            hasDocuments
              ? "Ask a question about your documents…"
              : "Upload a PDF first to ask questions…"
          }
          className="max-h-36 flex-1 resize-none bg-transparent px-1.5 py-1 text-sm text-[#191919] outline-none placeholder:text-[#77756F]/70 disabled:opacity-60"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={disabled || isSending || value.trim().length === 0}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#526B62] text-white transition-colors hover:bg-[#435951] disabled:cursor-not-allowed disabled:bg-[#EAE8E1] disabled:text-[#77756F]"
          aria-label="Send question"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <ArrowUp className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>
      <p className="mt-1.5 text-center font-mono text-[10px] text-[#77756F]">
        Enter to send · Shift+Enter for new line
      </p>
    </div>
  );
}
