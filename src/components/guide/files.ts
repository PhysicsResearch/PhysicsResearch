/**
 * Images and videos uploaded to a guide page. They live in the private "training-media" bucket under
 * guide/<page id>/<random id>/<file name>, and appear in the page text as ![…](media:<path>).
 * Safe in browser code too: callers pass their own Supabase client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const GUIDE_MEDIA_BUCKET = "training-media";

export const guideFileFolder = (pageId: string) => `guide/${pageId}`;

export type GuideFile = {
  path: string;
  name: string;
  size: number | null;
  createdAt: string | null;
  kind: "image" | "video" | "other";
};

const VIDEO_FILE = /\.(mp4|m4v|webm|mov)$/i;
const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i;

export const isVideoPath = (path: string) => VIDEO_FILE.test(path);

function kindOf(name: string, mimetype: string | undefined): GuideFile["kind"] {
  if (mimetype?.startsWith("video/") || VIDEO_FILE.test(name)) return "video";
  if (mimetype?.startsWith("image/") || IMAGE_FILE.test(name)) return "image";
  return "other";
}

/** Every file uploaded to a page, oldest first. */
export async function listGuideFiles(storage: SupabaseClient["storage"], pageId: string): Promise<GuideFile[]> {
  const bucket = storage.from(GUIDE_MEDIA_BUCKET);
  const folder = guideFileFolder(pageId);
  const listFolder = async (dir: string) => {
    const { data, error } = await bucket.list(dir, { limit: 1000 });
    if (error) throw new Error(error.message);
    return data.map((entry) => ({ entry, dir }));
  };
  const top = await listFolder(folder);
  // Each upload sits in its own sub-folder (entries without an id are folders).
  const nested = await Promise.all(top.filter(({ entry }) => entry.id === null).map(({ entry }) => listFolder(`${folder}/${entry.name}`)));
  return [...top, ...nested.flat()]
    .filter(({ entry }) => entry.id !== null && !entry.name.startsWith("."))
    .map(({ entry, dir }) => ({
      path: `${dir}/${entry.name}`,
      name: entry.name,
      size: typeof entry.metadata?.size === "number" ? entry.metadata.size : null,
      createdAt: entry.created_at,
      kind: kindOf(entry.name, entry.metadata?.mimetype),
    }))
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
}

/** The text without the image/video lines (or inline references) that point to this file. */
export function removeMediaRef(content: string, path: string) {
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const ref = `!?\\[[^\\]\\n]*\\]\\(media:${escaped}\\)`;
  const stripped = content
    .replace(new RegExp(`[\\r\\n]*^[ \\t]*${ref}[ \\t\\r]*$[\\r\\n]*`, "gm"), "\n\n")
    .replace(new RegExp(ref, "g"), "");
  return stripped === content ? content : stripped.trim();
}

export function formatFileSize(bytes: number | null) {
  if (bytes === null) return null;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
