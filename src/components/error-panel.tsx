"use client";

import { buttonClass } from "./ui";

/** Error message with hints for the most common setup mistakes. */
export function ErrorPanel({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const message = error.message || "An unexpected error occurred.";
  const missingTables = /relation .* does not exist|Could not find the table|schema cache/i.test(message);
  const missingGrants = /permission denied/i.test(message);

  return (
    <div className="mx-auto my-12 max-w-xl rounded-lg border border-red-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-red-700">Something went wrong</h1>
      <p className="mt-2 text-sm text-slate-700">{message}</p>
      {missingTables && (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          The database tables were not found. Run the files in <code>supabase/migrations</code> (in order) in the Supabase SQL
          Editor. See the README.
        </p>
      )}
      {missingGrants && (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          The database refused access. Run <code>supabase/migrations/20261208000000_grant_api_access.sql</code> in the Supabase
          SQL Editor, then reload this page.
        </p>
      )}
      <button type="button" onClick={reset} className={`${buttonClass.secondary} mt-4`}>
        Try again
      </button>
    </div>
  );
}
