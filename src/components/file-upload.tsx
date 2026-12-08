"use client";

import { useId, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fileNameFromPath, safeFileName } from "@/lib/utils";
import { buttonClass } from "./ui";

/**
 * Uploads a file straight from the browser to a Supabase Storage bucket and
 * stores the resulting path in a hidden form field called `name`.
 * (Uploading directly avoids the request-size limits of server functions.)
 */
export function FileUpload({
  bucket,
  name,
  initialPath,
  accept,
  folder,
  onUploaded,
  hint,
}: {
  bucket: string;
  name: string;
  initialPath?: string | null;
  accept?: string;
  /** Optional folder inside the bucket. */
  folder?: string;
  onUploaded?: (path: string | null) => void;
  hint?: string;
}) {
  const [path, setPath] = useState<string | null>(initialPath ?? null);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  async function handleFile(file: File) {
    setStatus("uploading");
    setError(null);
    const objectPath = [folder, crypto.randomUUID(), safeFileName(file.name)].filter(Boolean).join("/");
    const { error: uploadError } = await createClient()
      .storage.from(bucket)
      .upload(objectPath, file, { contentType: file.type || undefined, upsert: false });
    if (uploadError) {
      setStatus("error");
      setError(uploadError.message);
      return;
    }
    setStatus("idle");
    setPath(objectPath);
    onUploaded?.(objectPath);
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={path ?? ""} />
      {path ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
          <span aria-hidden>📄</span>
          <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{fileNameFromPath(path)}</span>
          <label htmlFor={inputId} className={`${buttonClass.small} cursor-pointer text-indigo-600 hover:bg-indigo-50`}>
            Replace
          </label>
          <button
            type="button"
            className={`${buttonClass.small} text-red-600 hover:bg-red-50`}
            onClick={() => {
              setPath(null);
              onUploaded?.(null);
            }}
          >
            Remove
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className="flex cursor-pointer items-center justify-center rounded-md border border-dashed border-slate-300 bg-white px-3 py-4 text-sm text-slate-600 hover:border-indigo-400 hover:text-indigo-700"
        >
          {status === "uploading" ? "Uploading…" : "Choose a file to upload"}
        </label>
      )}
      <input
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={status === "uploading"}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      {status === "uploading" && path && <p className="text-xs text-slate-500">Uploading…</p>}
      {error && <p className="text-xs text-red-600">Upload failed: {error}</p>}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
