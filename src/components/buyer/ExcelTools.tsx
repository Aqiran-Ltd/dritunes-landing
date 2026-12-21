"use client";

import { useRef, useState } from "react";
import { ArrowDownTrayIcon, ArrowUpTrayIcon, TableCellsIcon } from "@heroicons/react/24/outline";

interface Props {
  busy: boolean;
  onDownload: () => void;
  onFile: (file: File) => void;
}

/** Send prices from a spreadsheet: download the template, fill it in, drop it back here. */
export default function ExcelTools({ busy, onDownload, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const pick = (files: FileList | null) => {
    const file = files?.[0];
    if (file) onFile(file);
    if (input.current) input.current.value = ""; // lets the same file be chosen again
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files);
      }}
      className={`mt-4 rounded-2xl border border-dashed px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors ${
        over ? "border-gold bg-gold-50 dark:bg-gold-900/20" : "border-gray-300 dark:border-gray-800 bg-white/60 dark:bg-gray-900/60"
      }`}
    >
      <TableCellsIcon className="hidden sm:block w-6 h-6 shrink-0 text-gold-700 dark:text-gold" aria-hidden />
      <p className="flex-1 text-sm text-gray-600 dark:text-gray-300">
        <span className="font-semibold text-gray-900 dark:text-gray-100">Prefer Excel?</span> Download the template, type your prices,
        then drop the file here. You check everything before it is saved.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onDownload}
          disabled={busy}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 dark:border-gray-700 px-3.5 py-2.5 text-sm font-semibold hover:border-gold disabled:opacity-50 cursor-pointer transition-colors"
        >
          <ArrowDownTrayIcon className="w-5 h-5" aria-hidden />
          Template
        </button>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-ink text-gold px-3.5 py-2.5 text-sm font-semibold hover:bg-ink/90 disabled:opacity-50 cursor-pointer transition-colors"
        >
          <ArrowUpTrayIcon className="w-5 h-5" aria-hidden />
          Import from Excel
        </button>
        <input
          ref={input}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          tabIndex={-1}
          aria-label="Excel file with your rates"
          onChange={(e) => pick(e.target.files)}
        />
      </div>
    </div>
  );
}
