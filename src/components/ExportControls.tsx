"use client";

import { Copy, FileDown, FileJson } from "lucide-react";
import { toast } from "sonner";

interface ExportControlsProps {
  filenameBase: string;
  markdownContent: string;
  jsonPayload: Record<string, unknown>;
  disabled?: boolean;
}

export function ExportControls({
  filenameBase,
  markdownContent,
  jsonPayload,
  disabled = false,
}: ExportControlsProps) {
  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownContent);
      toast.success("Markdown report copied to clipboard");
    } catch {
      toast.error("Failed to copy Markdown report");
    }
  };

  const triggerDownload = (content: string, ext: "md" | "json", mime: string) => {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filenameBase}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filenameBase}.${ext}`);
    } catch {
      toast.error(`Failed to download .${ext} report`);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={handleCopyMarkdown}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border-subtle bg-brand-soft px-3 text-base font-semibold text-brand-dark transition-colors hover:bg-brand-lilac focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
      >
        <Copy className="h-4 w-4 shrink-0 text-brand-primary" />
        <span>Copy Markdown</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => triggerDownload(markdownContent, "md", "text/markdown;charset=utf-8")}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border-subtle bg-brand-soft px-3 text-base font-semibold text-brand-dark transition-colors hover:bg-brand-lilac focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
      >
        <FileDown className="h-4 w-4 shrink-0 text-brand-primary" />
        <span>Download Report (.md)</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          triggerDownload(JSON.stringify(jsonPayload, null, 2), "json", "application/json")
        }
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-primary px-3 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
      >
        <FileJson className="h-4 w-4 shrink-0" />
        <span>Download Report (.json)</span>
      </button>
    </div>
  );
}

