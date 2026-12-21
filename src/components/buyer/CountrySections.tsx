"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDownIcon, CodeBracketIcon, CreditCardIcon, PhotoIcon } from "@heroicons/react/24/outline";
import Flag from "@/components/Flag";
import type { BuyerSheetItem } from "@/lib/buyerService";
import RateRow from "./RateRow";

const TYPES = [
  { id: "physical", label: "Physical cards", Icon: CreditCardIcon, line: "border-sky-400/60 dark:border-sky-400/50", icon: "text-sky-600 dark:text-sky-400" },
  { id: "ecode", label: "E-Codes", Icon: CodeBracketIcon, line: "border-violet-400/60 dark:border-violet-400/50", icon: "text-violet-600 dark:text-violet-400" },
  { id: "ecode_image", label: "E-Codes (image)", Icon: PhotoIcon, line: "border-teal-400/60 dark:border-teal-400/50", icon: "text-teal-600 dark:text-teal-400" },
] as const;

const OTHER = "—";

let regionNames: Intl.DisplayNames | null = null;
export const countryName = (code: string) => {
  if (code === OTHER) return "Other";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code === "UK" ? "GB" : code) ?? code;
  } catch {
    return code;
  }
};

interface Props {
  brand: string;
  items: BuyerSheetItem[];
  symbol: string;
  drafts: Record<number, string>;
  dirtyIds: number[];
  busy: boolean;
  /** Search and filters force everything open so no match is hidden. */
  forceOpen: boolean;
  onChangeRate: (rateId: number, value: string) => void;
  onCancelHold: (item: BuyerSheetItem) => void;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <ChevronDownIcon
      aria-hidden
      className={`w-5 h-5 shrink-0 text-gray-400 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    />
  );
}

function Collapse({ id, open, children }: { id: string; open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function CountrySections({ brand, items, symbol, drafts, dirtyIds, busy, forceOpen, onChangeRate, onCancelHold }: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const dirty = useMemo(() => new Set(dirtyIds), [dirtyIds]);

  const countries = useMemo(() => {
    const map = new Map<string, BuyerSheetItem[]>();
    for (const it of items) {
      const cc = it.country_code?.trim().toUpperCase() || OTHER;
      map.set(cc, [...(map.get(cc) ?? []), it]);
    }
    return [...map.entries()]
      .map(([code, rows]) => ({ code, name: countryName(code), rows }))
      .sort((a, b) => (a.code === OTHER ? 1 : b.code === OTHER ? -1 : a.name.localeCompare(b.name)));
  }, [items]);

  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const slug = (s: string) => `${brand}-${s}`.replace(/[^A-Za-z0-9]/g, "-");

  return (
    <div className="border-t border-gray-100 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
      {countries.map(({ code, name, rows }) => {
        const cKey = code;
        const hasDirty = rows.some((r) => dirty.has(r.rate_id));
        const cOpen = forceOpen || hasDirty || open.has(cKey);
        const quoted = rows.filter((r) => r.my_rate != null && !r.expired).length;
        const held = rows.filter((r) => r.pending_rate != null).length;

        return (
          <section key={code} aria-label={`${name} rates`}>
            <button
              type="button"
              onClick={() => toggle(cKey)}
              aria-expanded={cOpen}
              aria-controls={`c-${slug(code)}`}
              className={`w-full flex items-center gap-3 px-4 sm:px-5 py-3 text-left cursor-pointer transition-colors ${
                cOpen ? "bg-gray-50 dark:bg-gray-950/60" : "hover:bg-gray-50 dark:hover:bg-gray-950/40"
              }`}
            >
              <Flag code={code} className="!h-6 !w-8" />
              <span className="flex-1 min-w-0">
                <span className="block font-semibold truncate">
                  {name}
                  {code !== OTHER && <span className="ml-2 text-xs font-normal text-gray-400">{code}</span>}
                </span>
                <span className="block text-xs text-gray-500 dark:text-gray-400">
                  {rows.length} rate{rows.length === 1 ? "" : "s"} · {quoted} quoted
                  {held > 0 && <span className="text-amber-700 dark:text-amber-300 font-medium"> · {held} on hold</span>}
                  {hasDirty && <span className="text-gold-700 dark:text-gold font-medium"> · unsaved</span>}
                </span>
              </span>
              <Chevron open={cOpen} />
            </button>

            <Collapse id={`c-${slug(code)}`} open={cOpen}>
              <div className="pb-2 ml-4 sm:ml-5 space-y-1">
                {TYPES.map(({ id, label, Icon, line, icon }) => {
                  const list = rows.filter((r) => r.type === id);
                  if (list.length === 0) return null;
                  const tKey = `${code}|${id}`;
                  const tDirty = list.some((r) => dirty.has(r.rate_id));
                  const tOpen = forceOpen || tDirty || open.has(tKey);
                  return (
                    <div key={id} className={`pl-3 sm:pl-5 border-l-2 ${line}`}>
                      <button
                        type="button"
                        onClick={() => toggle(tKey)}
                        aria-expanded={tOpen}
                        aria-controls={`t-${slug(tKey)}`}
                        className="w-full flex items-center gap-2.5 pr-4 sm:pr-5 py-2.5 text-left cursor-pointer text-sm font-semibold text-gray-700 dark:text-gray-200 hover:text-ink dark:hover:text-white"
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${icon}`} aria-hidden />
                        <span className="flex-1">{label}</span>
                        <span className="text-xs font-normal text-gray-500 dark:text-gray-400 tabular-nums">{list.length}</span>
                        <Chevron open={tOpen} />
                      </button>
                      <Collapse id={`t-${slug(tKey)}`} open={tOpen}>
                        <ul className="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl bg-white dark:bg-gray-900 ring-1 ring-gray-100 dark:ring-gray-800 mb-2 mr-3 sm:mr-4">
                          {list.map((item) => (
                            <RateRow
                              key={item.rate_id}
                              item={item}
                              symbol={symbol}
                              label={item.denomination || "—"}
                              value={drafts[item.rate_id] ?? (item.my_rate != null ? String(item.my_rate) : "")}
                              changed={dirty.has(item.rate_id)}
                              busy={busy}
                              onChange={(v) => onChangeRate(item.rate_id, v)}
                              onCancelHold={() => onCancelHold(item)}
                            />
                          ))}
                        </ul>
                      </Collapse>
                    </div>
                  );
                })}
              </div>
            </Collapse>
          </section>
        );
      })}
    </div>
  );
}
