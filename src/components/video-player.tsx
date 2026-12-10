import type { VideoSource } from "@/lib/media";

/** Plays an uploaded video file, embeds a YouTube/Vimeo player, or links to any other video page. */
export function VideoPlayer({ source, title }: { source: VideoSource; title: string }) {
  if (source.kind === "file") {
    return (
      <video
        src={source.src}
        controls
        preload="metadata"
        playsInline
        aria-label={title}
        className="aspect-video w-full rounded-md border border-slate-200 bg-black"
      />
    );
  }
  if (source.kind === "embed") {
    // A span (shown as a block), not a div: in Markdown text the player sits inside a paragraph.
    return (
      <span className="block aspect-video overflow-hidden rounded-md border border-slate-200">
        <iframe
          src={source.src}
          title={title}
          className="h-full w-full"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </span>
    );
  }
  return (
    <p className="text-sm">
      <a href={source.src} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
        Watch the video ↗
      </a>
    </p>
  );
}
