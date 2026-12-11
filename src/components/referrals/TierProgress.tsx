'use client';

import { motion } from 'framer-motion';
import { tierLabel, type ReferralOverview } from '@/lib/referralService';

/** How far the customer is from the next commission rate. Counts friends who have paid a trade, not sign-ups. */
export default function TierProgress({ tier }: { tier: ReferralOverview['tier'] }) {
  const { next, active_referrals: active } = tier;
  // Progress is measured across the whole stretch to the next tier; the floor of this tier is not exposed.
  const pct = next ? Math.min(100, Math.round((active / next.min) * 100)) : 100;
  const remaining = next ? Math.max(0, next.min - active) : 0;

  return (
    <section aria-label="Commission tier" className="rounded-[2rem] border border-gray-100 bg-white p-6 dark:border-gray-800 dark:bg-gray-900 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400">Commission rate</p>
          <p className="mt-1 text-2xl font-black text-gray-900 dark:text-white">
            {tierLabel(tier.name)} <span className="text-gold-700 dark:text-gold-400">· {tier.percent}%</span>
          </p>
        </div>
        {next && (
          <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">
            Next: {tierLabel(next.name)} · {next.percent}%
          </p>
        )}
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={next ? `${active} of ${next.min} active friends needed for ${tierLabel(next.name)}` : 'Top tier reached'}
        className="mt-5 h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
      >
        <motion.div
          className="h-full rounded-full bg-gold-500"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </div>

      <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
        {next ? (
          <>
            <span className="font-bold text-gray-900 dark:text-white">{active}</span> of {next.min} friends have traded.{' '}
            {remaining === 1 ? 'One more' : `${remaining} more`} unlocks {next.percent}% on every trade, including the ones you have already earned from going forward.
          </>
        ) : (
          <>You are on our top rate. <span className="font-bold text-gray-900 dark:text-white">{active}</span> friends have traded.</>
        )}
      </p>
    </section>
  );
}
