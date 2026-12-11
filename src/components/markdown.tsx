import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { VideoSource } from "@/lib/media";
import { videoEmbedUrl } from "@/lib/utils";
import { VideoPlayer } from "./video-player";

const VIDEO_FILE = /\.(mp4|m4v|webm|mov|ogv)(?:[?#]|$)/i;

/** `![title](…)` pointing to a video file or a YouTube/Vimeo page is shown as a player instead of an image. */
function inlineVideo(url: string): VideoSource | null {
  if (VIDEO_FILE.test(url)) return { kind: "file", src: url };
  const embed = videoEmbedUrl(url);
  return embed ? { kind: "embed", src: embed } : null;
}

/** Renders Markdown text (headings, lists, links, images, videos, tables…). */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const external = href?.startsWith("http");
            return (
              <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {children}
              </a>
            );
          },
          img: ({ src, alt, title }) => {
            const url = typeof src === "string" ? src : undefined;
            // A deleted upload leaves no link (media:… could not be resolved): show nothing rather than a broken image.
            if (!url) return null;
            const video = inlineVideo(url);
            if (video) return <VideoPlayer source={video} title={alt || title || "Video"} />;
            // eslint-disable-next-line @next/next/no-img-element -- signed storage links and outside images, not optimisable
            return <img src={url} alt={alt ?? ""} title={title} />;
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
