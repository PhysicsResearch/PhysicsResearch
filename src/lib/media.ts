import "server-only";
import { mediaRefPath } from "./media-ref";
import type { createClient } from "./supabase/server";
import { videoEmbedUrl } from "./utils";

type Client = Awaited<ReturnType<typeof createClient>>;

export const SDS_BUCKET = "sds";
export const MEDIA_BUCKET = "training-media";

/** Matches `media:<path>` references used in training texts. */
const MEDIA_REF = /media:([\w\-./]+)/g;

/** Short-lived download links for files in a private bucket. */
export async function signedUrls(supabase: Client, bucket: string, paths: (string | null | undefined)[], expiresIn = 3600) {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const urls = new Map<string, string>();
  if (unique.length === 0) return urls;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(unique, expiresIn);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

/** Replaces `media:<path>` references in Markdown with signed image links. */
export async function resolveMediaLinks(supabase: Client, markdown: string) {
  const paths = [...markdown.matchAll(MEDIA_REF)].map((m) => m[1]);
  if (paths.length === 0) return markdown;
  const urls = await signedUrls(supabase, MEDIA_BUCKET, paths);
  return markdown.replace(MEDIA_REF, (match, path: string) => urls.get(path) ?? match);
}

/** How to show a video: an uploaded file, an embedded YouTube/Vimeo player, or a plain link. */
export type VideoSource = { kind: "file" | "embed" | "link"; src: string };

/**
 * Turns a video field (a YouTube/Vimeo link, another link, or `media:<path>` for an uploaded file) into
 * something playable. Returns null when there is no video, or when the uploaded file does not exist (yet).
 */
export async function videoSource(supabase: Client, value: string | null | undefined): Promise<VideoSource | null> {
  if (!value) return null;
  const path = mediaRefPath(value);
  if (path) {
    const src = (await signedUrls(supabase, MEDIA_BUCKET, [path])).get(path);
    return src ? { kind: "file", src } : null;
  }
  const embed = videoEmbedUrl(value);
  return embed ? { kind: "embed", src: embed } : { kind: "link", src: value };
}
