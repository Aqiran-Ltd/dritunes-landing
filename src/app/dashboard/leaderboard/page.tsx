'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Switch } from '@headlessui/react';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import LeaderboardPanel from '@/components/leaderboard/LeaderboardPanel';
import { fetchLeaderboardHidden, setLeaderboardHidden } from '@/lib/leaderboardService';

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  // The panel reloads when this changes, so the board reflects the choice at once.
  const [boardVersion, setBoardVersion] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) fetchLeaderboardHidden(token).then(setHidden);
  }, []);

  const toggle = async (show: boolean) => {
    const token = localStorage.getItem('access_token');
    if (!token || saving) return;
    setSaving(true);
    const ok = await setLeaderboardHidden(token, !show);
    setSaving(false);
    if (!ok) {
      toast.error('Could not save that. Please try again.');
      return;
    }
    setHidden(!show);
    setBoardVersion((v) => v + 1);
    toast.success(show ? 'You are on the leaderboard' : 'You are hidden from the leaderboard');
  };

  return (
    <div className="space-y-6 pb-10 animate-slide-in-up">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Leaderboard</h1>
        <p className="mt-1 text-gray-500 dark:text-gray-400">Who is cashing out the most. Only paid trades count, and names are shortened.</p>
      </div>

      <LeaderboardPanel key={boardVersion} defaultCountry={user?.country} showTitle={false} />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] border border-gray-100 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="font-bold text-gray-900 dark:text-white">Show me on the leaderboard</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">Others see your first name and last initial only. Turn this off to leave every board.</p>
        </div>
        <Switch
          checked={hidden === false}
          disabled={hidden === null || saving}
          onChange={toggle}
          aria-label="Show me on the leaderboard"
          className={`${hidden === false ? 'bg-gold-500' : 'bg-gray-200 dark:bg-gray-700'} relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <span aria-hidden className={`${hidden === false ? 'translate-x-5' : 'translate-x-0'} inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none`} />
        </Switch>
      </div>

      <Link href="/dashboard/referrals" className="inline-block text-sm font-semibold text-gold-700 hover:text-gold-800 dark:text-gold-400">
        Refer friends to climb the referrers board →
      </Link>
    </div>
  );
}
