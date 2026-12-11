"use client";

import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { deleteGuideFile } from "./actions";
import { formatFileSize, GUIDE_MEDIA_BUCKET, type GuideFile, listGuideFiles } from "./files";
import type { GuideSection } from "./utils";

type FileWithUrl = GuideFile & { url: string | null };

async function loadFiles(pageId: string): Promise<FileWithUrl[]> {
  const supabase = createClient();
  const files = await listGuideFiles(supabase.storage, pageId);
  if (files.length === 0) return [];
  const { data } = await supabase.storage.from(GUIDE_MEDIA_BUCKET).createSignedUrls(
    files.map((f) => f.path),
    3600,
  );
  const urls = new Map((data ?? []).map((item) => [item.path, item.signedUrl]));
  return files.map((f) => ({ ...f, url: urls.get(f.path) ?? null }));
}

/**
 * The images and videos uploaded to a guide page: preview, put one in the text, or delete it.
 * `text` is the editor's current text (to show which files it uses); `reloadKey` changes after each upload.
 */
export function PageFiles({
  section,
  pageId,
  text,
  reloadKey,
  onInsert,
  onDeleted,
}: {
  section: GuideSection;
  pageId: string;
  text: string;
  reloadKey: number;
  onInsert: (path: string) => void;
  onDeleted: (path: string) => void;
}) {
  const [files, setFiles] = useState<FileWithUrl[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadFiles(pageId).then(
      (result) => {
        if (cancelled) return;
        setFiles(result);
        setError(null);
      },
      (reason: unknown) => {
        if (!cancelled) setError(`Could not load the files: ${reason instanceof Error ? reason.message : String(reason)}`);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pageId, reloadKey]);

  async function remove(file: FileWithUrl) {
    const inText = text.includes(`media:${file.path}`);
    const question = inText
      ? `Delete “${file.name}”? It is used in the text: it is taken out of the page as well. This cannot be undone.`
      : `Delete “${file.name}”? This cannot be undone.`;
    if (!window.confirm(question)) return;
    setDeleting(file.path);
    setError(null);
    try {
      const result = await deleteGuideFile(section, pageId, file.path);
      if (result.error) {
        setError(result.error);
        return;
      }
      setFiles((current) => current?.filter((f) => f.path !== file.path) ?? null);
      onDeleted(file.path);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="rounded-md border border-slate-200">
      <p className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Files on this page{files && ` (${files.length})`}
      </p>
      {error && <p className="px-3 py-2 text-sm text-red-700">{error}</p>}
      {files === null ? (
        !error && <p className="px-3 py-3 text-sm text-slate-500">Loading files…</p>
      ) : files.length === 0 ? (
        <p className="px-3 py-3 text-sm text-slate-500">No images or videos have been uploaded to this page yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {files.map((file) => {
            const inText = text.includes(`media:${file.path}`);
            const details = [
              file.kind === "video" ? "Video" : file.kind === "image" ? "Image" : "File",
              formatFileSize(file.size),
              file.createdAt && `added ${formatDate(file.createdAt)}`,
            ].filter(Boolean);
            return (
              <li key={file.path} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <Preview file={file} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {details.join(" · ")} ·{" "}
                    {inText ? <span className="text-emerald-700">in the text</span> : <span className="text-amber-700">not in the text</span>}
                  </p>
                </div>
                <div className="flex gap-1">
                  {file.kind !== "other" && (
                    <button
                      type="button"
                      className={`${buttonClass.small} text-indigo-600 hover:bg-indigo-50`}
                      onClick={() => onInsert(file.path)}
                    >
                      Insert
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={deleting !== null}
                    className={`${buttonClass.small} text-red-600 hover:bg-red-50 disabled:opacity-50`}
                    onClick={() => remove(file)}
                  >
                    {deleting === file.path ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Preview({ file }: { file: FileWithUrl }) {
  const box = "flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-100";
  if (!file.url) return <span className={`${box} text-lg`} aria-hidden>📄</span>;
  return (
    <a href={file.url} target="_blank" rel="noopener noreferrer" className={box} title="Open in a new tab">
      {file.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link to a private file
        <img src={file.url} alt="" className="h-full w-full object-cover" />
      ) : file.kind === "video" ? (
        // #t=0.1 makes the browser show the first frame instead of a black box.
        <video src={`${file.url}#t=0.1`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
      ) : (
        <span className="text-lg" aria-hidden>
          📄
        </span>
      )}
    </a>
  );
}
