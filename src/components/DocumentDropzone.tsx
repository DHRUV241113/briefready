"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Loader2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ExtractedFilePayload {
  text: string;
  fileName: string;
  fileType: string;
  pageCount: number | null;
  wordCount: number;
  warnings: string[];
}

interface DocumentDropzoneProps {
  disabled?: boolean;
  onExtracted: (payload: ExtractedFilePayload) => void;
}

const ACCEPTED = ".pdf,.docx,.txt,.md,.eml,.csv";

export function DocumentDropzone({ disabled = false, onExtracted }: DocumentDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedFile, setLoadedFile] = useState<{
    fileName: string;
    wordCount: number;
    pageCount: number | null;
  } | null>(null);

  const processFile = async (file: File) => {
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError("File exceeds the 5 MB upload limit.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/extract-document", {
        method: "POST",
        body: formData,
      });
      const raw = await res.text();
      let data: (ExtractedFilePayload & { error?: string }) | null = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch {
        throw new Error("Server returned an unexpected response while reading the file.");
      }

      if (!res.ok || !data?.text) {
        throw new Error(data?.error || "Could not extract text from this document.");
      }

      setLoadedFile({
        fileName: data.fileName,
        wordCount: data.wordCount,
        pageCount: data.pageCount,
      });
      onExtracted(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && !loading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled && !loading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !loading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled || loading) return;
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-center transition-all sm:flex-row sm:justify-between sm:text-left",
          dragging
            ? "border-teal-400 bg-teal-500/10"
            : "border-slate-700/80 bg-navy-950/60 hover:border-teal-400/60",
          (disabled || loading) && "cursor-not-allowed opacity-70"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED}
          className="hidden"
          disabled={disabled || loading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
          }}
        />

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-400/30 bg-teal-500/10 text-teal-400">
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : loadedFile ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <Upload className="h-5 w-5" />
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-white sm:text-sm">
              {loading
                ? "Extracting text from document..."
                : loadedFile
                  ? `Imported: ${loadedFile.fileName}`
                  : "Upload Client Document (PDF, DOCX, TXT, MD, EML)"}
            </p>
            <p className="text-[11px] text-slate-400">
              {loadedFile
                ? `${loadedFile.wordCount.toLocaleString()} words extracted${
                    loadedFile.pageCount ? ` · ${loadedFile.pageCount} page(s)` : ""
                  } — review below before analyzing.`
                : "Drag & drop or click to extract text directly (max 5 MB, text-based PDFs & Word docs)."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {loadedFile && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLoadedFile(null);
                setError(null);
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Clear uploaded document notice"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-slate-700 bg-navy-900 px-3 py-1.5 text-xs font-medium text-slate-200">
            <FileText className="h-3.5 w-3.5 text-teal-400" />
            {loadedFile ? "Replace File" : "Choose File"}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
