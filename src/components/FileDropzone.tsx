"use client";

import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { UploadCloud, FileText, X, AlertCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { DISCLAIMERS } from "@/lib/mock-data";
import type { CustomerId } from "@/types/domain";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
]);
const ALLOWED_EXT = /\.(pdf|png|jpe?g|txt)$/i;

interface FileDropzoneProps {
  selectedFile: File | null;
  onFileSelect: (file: File) => void;
  onFileRemove: () => void;
  disabled?: boolean;
  customerId?: CustomerId;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileDropzone({
  selectedFile,
  onFileSelect,
  onFileRemove,
  disabled = false,
  customerId = "user_402",
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndAccept = (file: File | undefined) => {
    if (!file || disabled) return;
    setIsValidating(true);
    setError(null);

    const validMime = ALLOWED_MIME.has(file.type) || ALLOWED_EXT.test(file.name);
    if (!validMime) {
      const msg = "Unsupported file type. Allowed: PDF, PNG, JPG/JPEG, TXT.";
      setError(msg);
      setIsValidating(false);
      toast.error(msg);
      return;
    }

    if (file.size > MAX_BYTES) {
      const msg = `File exceeds 4 MB limit (${formatBytes(file.size)}).`;
      setError(msg);
      setIsValidating(false);
      toast.error(msg);
      return;
    }

    setIsValidating(false);
    onFileSelect(file);
    toast.success(`Attached ${file.name} for ${customerId}`);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndAccept(e.dataTransfer.files?.[0]);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndAccept(e.target.files?.[0]);
    e.target.value = "";
  };

  const handleRemove = () => {
    setError(null);
    onFileRemove();
    toast.info("Attachment removed");
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface-base p-4 shadow-[0_4px_24px_rgba(47,28,106,0.06)]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-brand-dark">Layer 2 Evidence Attachment</h2>
        <span className="font-mono text-xs text-text-secondary">
          {customerId} · Max 4 MB
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.txt"
        disabled={disabled || isValidating}
        onChange={handleChange}
        className="sr-only"
        aria-label="Upload Layer 2 evidence artifact"
      />

      {isValidating ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-brand-soft p-4">
          <div className="h-4 w-32 animate-pulse rounded bg-brand-lilac" />
          <div className="h-10 animate-pulse rounded-lg bg-brand-lilac" />
        </div>
      ) : error ? (
        <div className="flex flex-col items-start gap-2.5 rounded-xl border border-accent-danger/30 bg-accent-danger-bg p-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-accent-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setError(null);
              inputRef.current?.click();
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-primary px-4 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover md:min-h-9 md:text-sm"
          >
            <RefreshCw className="h-4 w-4 shrink-0" />
            <span>Try Another File</span>
          </button>
        </div>
      ) : selectedFile ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-success/30 bg-accent-success-bg/50 p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-lilac text-brand-primary">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-brand-dark">{selectedFile.name}</p>
              <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-text-secondary">
                <span>{formatBytes(selectedFile.size)}</span>
                <span className="rounded bg-brand-soft px-1.5 py-0.5 text-brand-dark">
                  {selectedFile.name.split(".").pop()?.toUpperCase() ?? "FILE"}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={handleRemove}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-accent-danger/30 bg-accent-danger-bg px-3 text-base font-semibold text-accent-danger transition-colors hover:bg-accent-danger/15 md:min-h-9 md:text-sm"
          >
            <X className="h-4 w-4 shrink-0" />
            <span>Remove</span>
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            isDragging
              ? "border-brand-primary bg-brand-lilac/40"
              : "border-border-subtle bg-brand-soft/50"
          }`}
        >
          <UploadCloud className="h-6 w-6 text-brand-primary" />
          <p className="text-base font-medium text-brand-dark md:text-sm">
            Drag & drop PDF, PNG, JPG, or TXT (max 4 MB)
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-11 items-center rounded-xl bg-brand-primary px-4 text-base font-semibold text-white transition-colors hover:bg-brand-primary-hover focus-visible:ring-2 focus-visible:ring-brand-primary disabled:opacity-50 md:min-h-9 md:text-sm"
          >
            Browse Files
          </button>
        </div>
      )}

      <p className="text-xs text-text-secondary">
        {DISCLAIMERS.guidanceOnly} {DISCLAIMERS.scopeLimitation}
      </p>
    </section>
  );
}

