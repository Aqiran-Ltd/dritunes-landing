/* eslint-disable @next/next/no-img-element */
// Country flag from a 2-letter ISO code. Image-based because emoji flags don't render on Windows.
// "UK" is not an ISO code (flagcdn uses "gb"); "EU" is supported by flagcdn. Anything else
// (e.g. "Global") falls back to a globe so a row never shows a broken image.
const ALIAS: Record<string, string> = { UK: "gb" };

export function flagCode(code?: string | null): string | null {
  const c = (code ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return null;
  return (ALIAS[c] ?? c).toLowerCase();
}

let regionNames: Intl.DisplayNames | null = null;
/** Full country name for a 2-letter code ("US" -> "United States"); non-codes such as "Global" pass through. */
export function regionName(code?: string | null): string {
  const raw = (code ?? "").trim();
  if (!/^[A-Za-z]{2}$/.test(raw)) return raw;
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(raw.toUpperCase() === "UK" ? "GB" : raw.toUpperCase()) ?? raw;
  } catch {
    return raw;
  }
}

export default function Flag({ code, className = "" }: { code?: string | null; className?: string }) {
  const c = flagCode(code);
  if (!c) {
    return (
      <span aria-hidden className={`inline-flex h-[18px] w-6 shrink-0 items-center justify-center text-base leading-none ${className}`}>
        🌐
      </span>
    );
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${c}.png`}
      srcSet={`https://flagcdn.com/w80/${c}.png 2x`}
      alt=""
      width={24}
      height={18}
      loading="lazy"
      className={`h-[18px] w-6 shrink-0 rounded-[3px] object-cover ring-1 ring-black/10 ${className}`}
    />
  );
}
