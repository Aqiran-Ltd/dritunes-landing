'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { ArrowRightIcon, GiftIcon, TrophyIcon } from '@heroicons/react/24/outline';
import { fetchReferralOverview, type ReferralOverview } from '@/lib/referralService';
import CodeTicket from '@/components/referrals/CodeTicket';
import TierProgress from '@/components/referrals/TierProgress';
import { EarningsTiles, Friends, RecentEarnings } from '@/components/referrals/FriendsAndEarnings';

export default function ReferralsPage() {
  const [data, setData] = useState<ReferralOverview | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [friends, setFriends] = useState<ReferralOverview['referrals']>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (!token) return;
    fetchReferralOverview(token).then((res) => {
      setData(res);
      setFriends(res?.referrals ?? []);
      setState(res ? 'ready' : 'error');
    });
  }, []);

  const loadMore = async () => {
    const token = localStorage.getItem('access_token');
    if (!token || !data || loadingMore) return;
    setLoadingMore(true);
    const next = await fetchReferralOverview(token, data.page + 1);
    setLoadingMore(false);
    if (!next) {
      toast.error('Could not load more friends. Please try again.');
      return;
    }
    setFriends((prev) => [...prev, ...next.referrals]);
    // Earnings and tier come back fresh with every page; keep them current too.
    setData(next);
  };

  return (
    <div className="space-y-6 pb-10 animate-slide-in-up">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Refer &amp; Earn</h1>
        <p className="mt-1 text-gray-500 dark:text-gray-400">Friends who trade with your code earn you a share of our profit, paid into your wallet.</p>
      </div>

      {state === 'loading' && (
        <div className="space-y-6" aria-busy="true">
          <div className="h-56 animate-pulse rounded-[2rem] bg-gray-100 dark:bg-gray-900" />
          <div className="h-32 animate-pulse rounded-[2rem] bg-gray-100 dark:bg-gray-900" />
        </div>
      )}

      {state === 'error' && (
        <p className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-400">
          Your referral details could not be loaded. Refresh the page to try again.
        </p>
      )}

      {state === 'ready' && data && !data.enabled && (
        <div className="flex flex-col items-center gap-2 rounded-[2rem] border border-dashed border-gray-200 px-6 py-16 text-center dark:border-gray-800">
          <GiftIcon className="h-8 w-8 text-gray-300 dark:text-gray-600" />
          <p className="font-semibold text-gray-900 dark:text-white">The referral programme is paused</p>
          <p className="max-w-sm text-sm text-gray-500">Earnings you already have are safe. We will announce when it returns.</p>
        </div>
      )}

      {state === 'ready' && data?.enabled && (
        <>
          <CodeTicket data={data} />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <EarningsTiles earnings={data.earnings} />
              <TierProgress tier={data.tier} />
              <RecentEarnings rows={data.recent_earnings} />
            </div>
            <Friends friends={friends} total={data.total_referred} hasMore={data.has_more} loadingMore={loadingMore} onLoadMore={loadMore} />
          </div>
        </>
      )}

      <Link
        href="/dashboard/leaderboard"
        className="group flex items-center gap-4 rounded-[2rem] border border-gray-100 bg-white p-5 transition-colors hover:border-gold-500 dark:border-gray-800 dark:bg-gray-900 sm:p-6"
      >
        <span className="rounded-xl bg-gold-50 p-3 dark:bg-gold-900/20"><TrophyIcon className="h-6 w-6 text-gold-700 dark:text-gold-400" /></span>
        <span className="flex-1">
          <span className="block font-bold text-gray-900 dark:text-white">See the leaderboard</span>
          <span className="block text-sm text-gray-500 dark:text-gray-400">Who is cashing out the most this week, this month and all time.</span>
        </span>
        <ArrowRightIcon className="h-5 w-5 text-gray-400 transition-transform group-hover:translate-x-1 group-hover:text-gold-700 motion-reduce:transition-none" />
      </Link>
    </div>
  );
}
