"use client";

import { useActionState, useRef, useState } from "react";
import { FileUpload } from "@/components/file-upload";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import type { GuidePage } from "@/lib/types";
import { createGuidePage, updateGuidePage } from "./guide-actions";

export type ParentOption = { value: string; label: string };

/** Create or edit a guide page. `parents` are the pages it can be placed in (never itself or its own sub-pages). */
export function GuidePageForm({
  page,
  parents,
  defaultParentId = null,
  isHome = false,
}: {
  page?: GuidePage;
  parents: ParentOption[];
  defaultParentId?: string | null;
  isHome?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(page ? updateGuidePage.bind(null, page.id) : createGuidePage, undefined);
  const onSubmit = useFormSubmit(dispatch);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const [uploadKey, setUploadKey] = useState(0);

  function insertImage(path: string | null) {
    const textarea = contentRef.current;
    if (!path || !textarea) return;
    const snippet = `\n\n![Describe the image](media:${path})\n\n`;
    const position = textarea.selectionStart ?? textarea.value.length;
    textarea.value = textarea.value.slice(0, position) + snippet + textarea.value.slice(position);
    textarea.focus();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="title" required>
          <input id="title" name="title" required defaultValue={page?.title} className={inputClass} />
        </Field>
        {isHome ? (
          <Field label="Web address" hint="This is the start page of the guide.">
            <p className="py-2 text-sm text-slate-600">/computing</p>
          </Field>
        ) : (
          <Field
            label="Web address"
            htmlFor="slug"
            hint={page ? "/computing/… Changing it breaks links to the old address." : "/computing/… Leave empty to make it from the title."}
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
            page: <code>[Data storage](/computing/data-storage)</code>, a note: <code>&gt; text</code>.
          </>
        }
      >
        <textarea
          id="content"
          ref={contentRef}
          name="content"
          rows={18}
          defaultValue={page?.content}
          className={`${inputClass} font-mono text-[13px]`}
        />
      </Field>

      {page ? (
        <Field label="Insert image" hint="Uploads the image and adds it to the text where the cursor is.">
          <FileUpload
            key={uploadKey}
            bucket="training-media"
            name="_ignored_image"
            folder={`guide/${page.id}`}
            accept="image/*"
            onUploaded={(path) => {
              insertImage(path);
              setUploadKey((k) => k + 1);
            }}
          />
        </Field>
      ) : (
        <p className="text-xs text-slate-500">You can add images after the page has been created.</p>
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
