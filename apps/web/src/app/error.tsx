"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F5F3ED] px-6 text-center text-[#191919]">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#DAD7CE] bg-[#FFFFFF] text-[#8B3A3A]">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </div>
      <h1 className="mt-5 text-lg font-medium tracking-tight text-[#191919]">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#77756F]">
        The workspace failed to load. Your uploaded documents are stored in the
        API and will still be there once you retry.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#526B62] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#435951]"
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
        Try again
      </button>
    </main>
  );
}
