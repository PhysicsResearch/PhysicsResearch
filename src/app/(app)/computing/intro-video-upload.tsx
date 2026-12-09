"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { buttonClass } from "@/components/ui";
import { MAX_MEDIA_BYTES } from "@/lib/media-ref";
import { createClient } from "@/lib/supabase/client";

/**
 * Admin button that uploads (or replaces) a section's intro video. The file always goes to the same
 * storage path, so every page and training part that shows this video picks up the new one.
 */
export function IntroVideoUpload({ path, hasVideo }: { path: string; hasVideo: boolean }) {
  const router = useRouter();
  const inputId = useId();
  const [status, setStatus] = useState<"idle" | "uploading" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (file.size > MAX_MEDIA_BYTES) {
      setError(`The file is ${Math.round(file.size / 1024 / 1024)} MB; the limit is 50 MB. Export a smaller version.`);
      return;
    }
    setStatus("uploading");
    const { error: uploadError } = await createClient()
      .storage.from("training-media")
      // Short cache time, so a replaced video shows up within minutes.
      .upload(path, file, { contentType: file.type || "video/mp4", upsert: true, cacheControl: "300" });
    if (uploadError) {
      setStatus("idle");
      setError(uploadError.message);
      return;
    }
    setStatus("done");
    router.refresh();
  }

  return (
    <div className="space-y-1">
      <label
        htmlFor={inputId}
        className={`${buttonClass.secondary} cursor-pointer ${status === "uploading" ? "pointer-events-none opacity-60" : ""}`}
      >
        {status === "uploading" ? "Uploading… (this can take a minute)" : hasVideo ? "Replace video" : "Upload intro video"}
      </label>
      <input
        id={inputId}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="sr-only"
        disabled={status === "uploading"}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      {status === "done" && <p className="text-xs text-emerald-700">Video uploaded.</p>}
      {error && <p className="text-xs text-red-600">Upload failed: {error}</p>}
      <p className="text-xs text-slate-500">MP4, at most 50 MB. Only signed-in members can watch it.</p>
    </div>
  );
}
