"use client";

import { useActionState, useRef, useState } from "react";
import { FileUpload } from "@/components/file-upload";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import type { GuidePage } from "@/lib/types";
import { createGuidePage, updateGuidePage } from "./actions";
import { GUIDE_MEDIA_BUCKET, guideFileFolder, isVideoPath, removeMediaRef } from "./files";
import { PageFiles } from "./page-files";
import { type GuideSection, guideSites } from "./utils";

export type ParentOption = { value: string; label: string };

/** Create or edit a guide page. `parents` are the pages it can be placed in (never itself or its own sub-pages). */
export function GuidePageForm({
  section,
  page,
  parents,
  defaultParentId = null,
  isHome = false,
}: {
  section: GuideSection;
  page?: GuidePage;
  parents: ParentOption[];
  defaultParentId?: string | null;
  isHome?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(
    page ? updateGuidePage.bind(null, section, page.id) : createGuidePage.bind(null, section),
    undefined,
  );
  const base = guideSites[section].basePath;
  const onSubmit = useFormSubmit(dispatch);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  // Until someone clicks in the text, its cursor sits at the very start: add uploads at the end instead.
  const cursorPlaced = useRef(false);
  const [uploadKey, setUploadKey] = useState(0);
  // The editor's current text, to show which uploaded files it uses.
  const [text, setText] = useState(page?.content ?? "");

  function insertMedia(path: string | null) {
    const textarea = contentRef.current;
    if (!path || !textarea) return;
    const what = isVideoPath(path) ? "video" : "image";
    const position = cursorPlaced.current ? textarea.selectionStart : textarea.value.length;
    const before = textarea.value.slice(0, position).replace(/\s+$/, "");
    const after = textarea.value.slice(position).replace(/^\s+/, "");
    const snippet = `![Describe the ${what}](media:${path})`;
    textarea.value = [before, snippet, after].filter(Boolean).join("\n\n");
    const end = (before ? before.length + 2 : 0) + snippet.length;
    textarea.focus();
    textarea.setSelectionRange(end, end);
    cursorPlaced.current = true;
    setText(textarea.value);
  }

  /** A deleted file is also taken out of the text being edited (the saved page was already updated). */
  function removeFromText(path: string) {
    const textarea = contentRef.current;
    if (!textarea) return;
    textarea.value = removeMediaRef(textarea.value, path);
    setText(textarea.value);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="title" required>
          <input id="title" name="title" required defaultValue={page?.title} className={inputClass} />
        </Field>
        {isHome ? (
          <Field label="Web address" hint="This is the start page of the guide.">
            <p className="py-2 text-sm text-slate-600">{base}</p>
          </Field>
        ) : (
          <Field
            label="Web address"
            htmlFor="slug"
            hint={page ? `${base}/… Changing it breaks links to the old address.` : `${base}/… Leave empty to make it from the title.`}
          >
            <input
              id="slug"
              name="slug"
              defaultValue={page?.slug}
              placeholder={page ? undefined : "made from the title"}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              title="Lowercase letters, digits and dashes"
              className={inputClass}
            />
          </Field>
        )}
      </div>

      {!isHome && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Put it in" htmlFor="parent_id" hint="A page inside another page shows up under it in the contents.">
            <select id="parent_id" name="parent_id" defaultValue={page?.parent_id ?? defaultParentId ?? ""} className={inputClass}>
              <option value="">— Top level —</option>
              {parents.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Order" htmlFor="sort_order" hint="Lower numbers come first among pages at the same level.">
            <input id="sort_order" name="sort_order" type="number" step={1} defaultValue={page?.sort_order ?? 100} className={inputClass} />
          </Field>
        </div>
      )}

      <Field
        label="Text"
        htmlFor="content"
        hint={
          <>
            Markdown: <code>## Heading</code>, <code>**bold**</code>, <code>- list item</code>, <code>[link](https://…)</code>, a link to another
            page: <code>[Title]({base}/web-address)</code>, a note: <code>&gt; text</code>, a YouTube or Vimeo video:{" "}
            <code>![Video title](https://youtu.be/…)</code>.
          </>
        }
      >
        <textarea
          id="content"
          ref={contentRef}
          onFocus={() => (cursorPlaced.current = true)}
          onChange={(event) => setText(event.target.value)}
          name="content"
          rows={18}
          defaultValue={page?.content}
          className={`${inputClass} font-mono text-[13px]`}
        />
      </Field>

      {page ? (
        <Field
          label="Images and videos"
          hint="Click in the text where it should go, then upload a file, or click “Insert” next to a file already on this page (images, or MP4/WebM videos of at most 50 MB). It appears in the text as a ![…](media:…) line: cut and paste that line to move it. Save the page to see it. Deleting a file removes it at once, also from the saved page."
        >
          <div className="space-y-3">
            <FileUpload
              key={uploadKey}
              bucket={GUIDE_MEDIA_BUCKET}
              name="_ignored_image"
              folder={guideFileFolder(page.id)}
              accept="image/*,video/mp4,video/webm,video/quicktime"
              onUploaded={(path) => {
                insertMedia(path);
                setUploadKey((k) => k + 1);
              }}
            />
            <PageFiles
              section={section}
              pageId={page.id}
              text={text}
              reloadKey={uploadKey}
              onInsert={insertMedia}
              onDeleted={removeFromText}
            />
          </div>
        </Field>
      ) : (
        <p className="text-xs text-slate-500">You can add images and videos after the page has been created.</p>
      )}

      <label className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
        <input type="checkbox" name="is_published" defaultChecked={page?.is_published ?? true} className="mt-0.5 h-4 w-4" />
        <span>
          <span className="font-medium text-slate-900">Published</span>
          <span className="block text-slate-500">Members can see this page. Unpublished pages (and the pages inside them) are only visible to admins.</span>
        </span>
      </label>

      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">
        {page ? "Save page" : "Create page"}
      </SubmitButton>
    </form>
  );
}
