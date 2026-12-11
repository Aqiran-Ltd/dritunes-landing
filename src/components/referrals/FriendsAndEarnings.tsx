'use client';

import { motion } from 'framer-motion';
import { ClockIcon, UserPlusIcon } from '@heroicons/react/24/outline';
import type { ReferralOverview } from '@/lib/referralService';

const money = (n: number | string) => `₵${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const EARNING_LABEL: Record<string, string> = {
  commission: 'Trade commission',
  first_trade_bonus: "Friend's first trade bonus",
  welcome_bonus: 'Welcome bonus',
};

export function EarningsTiles({ earnings }: { earnings: ReferralOverview['earnings'] }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="rounded-[2rem] bg-gray-900 p-6 text-white dark:bg-black dark:ring-1 dark:ring-gray-800">
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">In your wallet</p>
        <p className="mt-2 text-2xl font-black tracking-tight text-green-400 sm:text-3xl">{money(earnings.released)}</p>
      </div>
      <div className="rounded-[2rem] border border-gray-100 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
        <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">On its way</p>
        <p className="mt-2 text-2xl font-black tracking-tight text-amber-600 dark:text-amber-400 sm:text-3xl">{money(earnings.pending)}</p>
      </div>
    </div>
  );
}

export function Friends({ friends, total, hasMore, loadingMore, onLoadMore }: {
  friends: ReferralOverview['referrals'];
  total: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  return (
    <section aria-label="Friends you referred" className="rounded-[2rem] border border-gray-100 bg-white p-6 dark:border-gray-800 dark:bg-gray-900 sm:p-8">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white">
        Your friends{total && total > 0 ? <span className="ml-2 text-sm font-semibold text-gray-400">{total}</span> : null}
      </h2>
      {friends.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-gray-200 px-4 py-10 text-center dark:border-gray-800">
          <UserPlusIcon className="h-8 w-8 text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Nobody has joined with your code yet</p>
          <p className="max-w-xs text-sm text-gray-500 dark:text-gray-400">Send your code to a friend who sells gift cards. You earn once their first trade is paid.</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
          {friends.map((f, i) => (
            <motion.li
              key={`${f.name}-${f.joined_at}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut', delay: Math.min(i, 8) * 0.03 }}
              className="flex items-center gap-3 py-3"
            >
              <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-100 font-bold text-gold-800 dark:bg-gold-900/30 dark:text-gold-300">
                {f.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{f.name}</p>
                <p className="text-xs text-gray-500">Joined {day(f.joined_at)}</p>
              </div>
              {f.has_traded ? (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800 dark:bg-green-900/30 dark:text-green-300">Has traded</span>
              ) : (
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300">Not yet</span>
              )}
            </motion.li>
          ))}
        </ul>
      )}
      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loadingMore}
          className="mt-4 w-full min-h-11 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 disabled:opacity-60 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          {loadingMore ? 'Loading…' : `Show older friends (${friends.length} of ${total})`}
        </button>
      )}
    </section>
  );
}

export function RecentEarnings({ rows }: { rows: ReferralOverview['recent_earnings'] }) {
  if (rows.length === 0) return null;
  return (
    <section aria-label="Recent earnings" className="rounded-[2rem] border border-gray-100 bg-white p-6 dark:border-gray-800 dark:bg-gray-900 sm:p-8">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white">Recent earnings</h2>
      <ul className="mt-4 divide-y divide-gray-100 dark:divide-gray-800">
        {rows.map((r, i) => {
          const released = r.status === 'released';
          const reversed = r.status === 'reversed';
          return (
            <li key={`${r.created_at}-${i}`} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{EARNING_LABEL[r.type] ?? 'Referral earning'}</p>
                <p className="flex items-center gap-1 text-xs text-gray-500">
                  {reversed ? (
                    <>Taken back from your wallet</>
                  ) : released ? (
                    <>Paid {day(r.released_at ?? r.created_at)}</>
                  ) : (
                    <>
                      <ClockIcon className="h-3.5 w-3.5" />
                      {r.status === 'pending' && r.release_at ? `Reaches your wallet ${day(r.release_at)}` : 'On its way to your wallet'}
                    </>
                  )}
                </p>
              </div>
              <p className={`text-sm font-black ${reversed ? 'text-gray-400 line-through' : released ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {reversed ? '' : '+'}{money(r.amount)}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
