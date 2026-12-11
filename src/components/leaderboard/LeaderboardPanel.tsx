'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TrophyIcon } from '@heroicons/react/24/outline';
import Flag from '@/components/Flag';
import { fetchLeaderboard, type BoardCountry, type BoardKind, type BoardPeriod, type Leaderboard, type LeaderboardEntry } from '@/lib/leaderboardService';

// Traders come first: that is the board most customers care about. Referrers is the second tab.
const KINDS: { id: BoardKind; label: string }[] = [
  { id: 'traders', label: 'Top traders' },
  { id: 'referrers', label: 'Top referrers' },
];
const PERIODS: { id: BoardPeriod; label: string }[] = [
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All time' },
];
const COUNTRIES: { id: BoardCountry; code: string }[] = [
  { id: 'Ghana', code: 'GH' },
  { id: 'Nigeria', code: 'NG' },
];
const SYMBOL: Record<BoardCountry, string> = { Ghana: '₵', Nigeria: '₦' };

function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { id: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 sm:text-sm ${
            value === o.id ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-950 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Podium({ top, show, unit }: { top: LeaderboardEntry[]; show: (v: number) => string; unit: string }) {
  // Second, first, third: the winner stands in the middle and tallest.
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const height: Record<number, string> = { 1: 'h-32 sm:h-40', 2: 'h-24 sm:h-28', 3: 'h-20 sm:h-24' };
  return (
    <ol className="mx-auto grid max-w-xl grid-cols-3 items-end gap-2 sm:gap-4" aria-label="Top three">
      {order.map((e, i) => (
        <motion.li
          key={e.rank}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1], delay: i * 0.08 }}
          className="flex min-w-0 flex-col items-center text-center"
        >
          <p className="max-w-full truncate text-xs font-bold text-gray-900 dark:text-white sm:text-sm">{e.name}</p>
          <p className="mb-2 text-xs font-black tabular-nums text-gold-700 dark:text-gold-400 sm:text-sm">{show(e.value)}</p>
          <div
            className={`flex w-full items-start justify-center rounded-t-2xl pt-3 ${height[e.rank] ?? 'h-20'} ${MEDAL[e.rank - 1]} ${e.is_you ? 'ring-4 ring-ink dark:ring-white' : ''}`}
          >
            <span className="text-2xl font-black sm:text-3xl">{e.rank}</span>
          </div>
          <span className="sr-only">{unit}{e.is_you ? ', this is you' : ''}</span>
        </motion.li>
      ))}
    </ol>
  );
}

const MEDAL = ['bg-gold-500 text-ink', 'bg-gray-300 text-ink', 'bg-orange-300 text-ink'];

export default function LeaderboardPanel({ defaultCountry, showTitle = true }: { defaultCountry?: string; showTitle?: boolean }) {
  const [kind, setKind] = useState<BoardKind>('traders');
  const [period, setPeriod] = useState<BoardPeriod>('month');
  const [country, setCountry] = useState<BoardCountry>(defaultCountry === 'Nigeria' ? 'Nigeria' : 'Ghana');
  const [loaded, setLoaded] = useState<{ key: string; data: Leaderboard | null } | null>(null);
  const key = `${kind}|${period}|${country}`;
  // Still fetching whenever what is on screen belongs to a different selection.
  const loading = loaded?.key !== key;
  const data = loaded?.data ?? null;
  const failed = loaded !== null && !loading && loaded.data === null;

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    let stale = false;
    // Payout boards must share one currency, so the country always applies.
    fetchLeaderboard(token, { board: kind, period, country }).then((res) => {
      if (stale) return;
      setLoaded({ key, data: res });
    });
    return () => { stale = true; };
  }, [kind, period, country, key]);

  if (data && !data.enabled) return null;

  const entries = data?.entries ?? [];
  const youInList = entries.some((e) => e.is_you);
  const show = (value: number) => (kind === 'traders' ? `${SYMBOL[country]}${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : `${value}`);
  const unit = kind === 'traders' ? 'cashed out' : 'friends traded';
  const detail = (trades: number) => `${trades} ${trades === 1 ? 'trade' : 'trades'}`;

  return (
    <section aria-label="Leaderboard" className="rounded-[2rem] border border-gray-100 bg-white p-6 dark:border-gray-800 dark:bg-gray-900 sm:p-8">
      {showTitle && (
        <div className="mb-5 flex items-center gap-3">
          <span className="rounded-xl bg-gold-50 p-2 dark:bg-gold-900/20"><TrophyIcon className="h-5 w-5 text-gold-700 dark:text-gold-400" /></span>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Leaderboard</h2>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Segmented label="Ranking" value={kind} options={KINDS} onChange={setKind} />
        <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
        <Segmented
          label="Country"
          value={country}
          options={COUNTRIES.map((c) => ({ id: c.id, label: <span className="inline-flex items-center gap-1.5"><Flag code={c.code} />{c.id}</span> }))}
          onChange={setCountry}
        />
      </div>

      <div className="mt-6 min-h-48" aria-live="polite" aria-busy={loading}>
        {loading && !data ? (
          <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-800" />)}</div>
        ) : failed ? (
          <p className="py-10 text-center text-sm text-gray-500">The leaderboard could not be loaded. Try again in a moment.</p>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-10 text-center">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">Nobody on the board yet</p>
            <p className="text-sm text-gray-500">The first paid trade of the period takes rank one.</p>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.ol
              key={key}
              initial={{ opacity: 0 }}
              animate={{ opacity: loading ? 0.5 : 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="space-y-2"
            >
              {entries.length >= 3 && (
                <li className="list-none pb-4">
                  <Podium top={entries.slice(0, 3)} show={show} unit={unit} />
                </li>
              )}
              {entries.slice(entries.length >= 3 ? 3 : 0).map((e, idx) => {
                const i = idx + (entries.length >= 3 ? 3 : 0);
                return (
                <motion.li
                  key={e.rank}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut', delay: Math.min(i, 9) * 0.03 }}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-3 sm:px-4 ${
                    e.is_you ? 'bg-gold-50 ring-2 ring-gold-500 dark:bg-gold-500/10' : i < 3 ? 'bg-gray-50 dark:bg-gray-800/60' : ''
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black ${MEDAL[i] ?? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'}`}>{e.rank}</span>
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {e.name}
                    {e.is_you && <span className="ml-2 rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-ink">You</span>}
                  </p>
                  <div className="text-right">
                    <p className="text-sm font-black tabular-nums text-gray-900 dark:text-white">{show(e.value)}</p>
                    <p className="text-[11px] text-gray-500">{detail(e.trades)}</p>
                  </div>
                </motion.li>
                );
              })}
            </motion.ol>
          </AnimatePresence>
        )}

        {data?.you && !youInList && (
          <p className="mt-4 rounded-2xl border border-dashed border-gold-500/60 px-4 py-3 text-center text-sm text-gray-700 dark:text-gray-200">
            You are ranked <span className="font-black">#{data.you.rank}</span> with {show(data.you.value)} {unit} across {detail(data.you.trades)}.
          </p>
        )}
      </div>
    </section>
  );
}
