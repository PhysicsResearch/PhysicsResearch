/**
 * References to files in the private "training-media" bucket, written as `media:<path>`
 * (in training texts and in a part's video field). Safe to use in browser code.
 */
const MEDIA_REF = /^media:([\w\-./]+)$/;

export const mediaRef = (path: string) => `media:${path}`;

/** The storage path in a `media:<path>` reference, or null if the value is not one. */
export function mediaRefPath(value: string | null | undefined) {
  const path = value?.trim().match(MEDIA_REF)?.[1];
  return path && !path.split("/").includes("..") ? path : null;
}

/** Where the intro video of a section of the site is stored (one file per section, replaced on upload). */
export const sectionVideoPath = (section: string) => `sections/${section}/intro-video`;

/** Largest file the training-media bucket accepts (see the init migration). */
export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
