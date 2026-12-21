"use client";

import { CheckCircleIcon, ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline";
import type { ImportIssue, ImportResult } from "@/lib/buyerExcel";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Issues({ title, items }: { title: string; items: ImportIssue[] }) {
  if (items.length === 0) return null;
  const shown = items.slice(0, 8);
  return (
    <div className="mt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{title}</p>
      <ul className="mt-1 space-y-1 text-sm">
        {shown.map((i) => (
          <li key={`${i.row}-${i.label}`} className="flex gap-2">
            <span className="shrink-0 tabular-nums text-gray-400">Row {i.row}</span>
            <span className="min-w-0 break-words">
              {i.label}
              {i.reason && <span className="text-gray-500 dark:text-gray-400"> — {i.reason}</span>}
            </span>
          </li>
        ))}
      </ul>
      {items.length > shown.length && <p className="mt-1 text-xs text-gray-500">and {items.length - shown.length} more</p>}
    </div>
  );
}

/** What the import did, and which rows it left out, so nothing is silently skipped. */
export default function ImportReport({ result, fileName, onClose }: { result: ImportResult; fileName: string; onClose: () => void }) {
  const problems = result.unknown.length + result.invalid.length;
  const nothing = result.changed === 0;

  return (
    <section
      role="status"
      aria-label="Excel import result"
      className={`mt-3 rounded-2xl border-l-4 bg-white dark:bg-gray-900 px-4 py-3.5 shadow-sm ${
        problems > 0 ? "border-amber-400" : nothing ? "border-gray-300 dark:border-gray-700" : "border-emerald-500"
      }`}
    >
      <div className="flex items-start gap-2.5">
        {problems > 0 ? (
          <ExclamationTriangleIcon className="w-5 h-5 shrink-0 text-amber-500" aria-hidden />
        ) : (
          <CheckCircleIcon className={`w-5 h-5 shrink-0 ${nothing ? "text-gray-400" : "text-emerald-500"}`} aria-hidden />
        )}
        <div className="flex-1 min-w-0 text-sm">
          <p className="font-semibold break-words">
            {nothing ? "No price changes found" : `${plural(result.changed, "price")} ready to review`}
            <span className="font-normal text-gray-500 dark:text-gray-400"> from {fileName}</span>
          </p>
          <p className="mt-0.5 text-gray-600 dark:text-gray-300">
            {nothing
              ? "Every price in the file matches what is already live."
              : "They are filled in below but not saved yet. Check them, then press Save."}
            {result.withdrawn > 0 && ` ${plural(result.withdrawn, "price")} will be taken down.`}
            {result.unchanged > 0 && ` ${plural(result.unchanged, "row")} already matched.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss import result"
          className="shrink-0 -m-1.5 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>
      </div>
      <Issues title="Not imported" items={[...result.invalid, ...result.unknown].sort((a, b) => a.row - b.row)} />
      <Issues title="Heads up" items={result.duplicates} />
    </section>
  );
}
