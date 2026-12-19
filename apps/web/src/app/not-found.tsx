import Link from "next/link";
import { FileText } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F5F3ED] px-6 text-center text-[#191919]">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#DAD7CE] bg-[#FFFFFF] text-[#526B62]">
        <FileText className="h-5 w-5" aria-hidden />
      </div>
      <p className="mt-5 font-mono text-xs uppercase tracking-widest text-[#77756F]">
        404
      </p>
      <h1 className="mt-1.5 text-lg font-medium tracking-tight text-[#191919]">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-[#77756F]">
        This route doesn&apos;t exist in Something About Study.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-[#526B62] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#435951]"
      >
        Back to the workspace
      </Link>
    </main>
  );
}
