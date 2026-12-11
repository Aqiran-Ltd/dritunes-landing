'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import { toast } from 'react-hot-toast';
import { fetchReferralOverview, tierLabel, type ReferralOverview } from '@/lib/referralService';

const money = (n: number) => `₵${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The referral code on the dashboard home, one tap from sharing. Renders nothing while loading, when off, or on error. */
export default function ReferralTeaser() {
  const [data, setData] = useState<ReferralOverview | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    fetchReferralOverview(token).then(setData);
  }, []);

  if (!data?.enabled) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.share_url ?? data.code);
      setCopied(true);
      toast.success(data.share_url ? 'Invite link copied' : 'Code copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy. Open Refer & Earn to share your code.');
    }
  };

  return (
    <section aria-label="Refer and earn" className="relative overflow-hidden rounded-[2rem] bg-gold-500 text-ink">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full border-[20px] border-ink/[0.06]" />
      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-4 p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-ink/70">Invite friends · {data.tier.percent}% of our profit</p>
          <p className="mt-1 select-all font-mono text-2xl font-black tracking-[0.16em] sm:text-3xl">{data.code}</p>
        </div>

        <div className="flex items-center gap-6 sm:ml-auto">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-ink/70">{tierLabel(data.tier.name)} · earned</p>
            <p className="text-xl font-black">{money(data.earnings.released)}</p>
          </div>
          <button
            type="button"
            onClick={copy}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white transition-transform hover:bg-gray-800 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-gold-500"
          >
            {copied ? <><CheckIcon className="h-4 w-4" /> Copied</> : 'Copy link'}
          </button>
          <Link
            href="/dashboard/referrals"
            aria-label="Open Refer and Earn"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border-2 border-ink/80 transition-colors hover:bg-ink hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-gold-500"
          >
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
