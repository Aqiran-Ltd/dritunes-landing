import { api } from './api';

export type BoardKind = 'referrers' | 'traders';
export type BoardPeriod = 'week' | 'month' | 'all';
export type BoardCountry = 'Ghana' | 'Nigeria';

export interface LeaderboardEntry {
  rank: number;
  name: string;
  value: number;
  trades: number;
  is_you: boolean;
}

export interface Leaderboard {
  enabled: boolean;
  board?: BoardKind;
  period?: BoardPeriod;
  entries?: LeaderboardEntry[];
  you?: { rank: number; value: number; trades: number } | null;
}

export async function fetchLeaderboard(
  token: string,
  params: { board: BoardKind; period: BoardPeriod; country?: BoardCountry },
): Promise<Leaderboard | null> {
  try {
    const q = new URLSearchParams({ board: params.board, period: params.period });
    if (params.country) q.set('country', params.country);
    const res = await api.get<{ data: Leaderboard }>(`/leaderboard?${q.toString()}`, token);
    return res.data ?? null;
  } catch {
    return null;
  }
}

/** Whether the signed-in customer has asked to be kept off the public boards. */
export async function fetchLeaderboardHidden(token: string): Promise<boolean | null> {
  try {
    const res = await api.get<{ data: { hidden: boolean } }>('/leaderboard/visibility', token);
    return !!res.data?.hidden;
  } catch {
    return null;
  }
}

export async function setLeaderboardHidden(token: string, hidden: boolean): Promise<boolean> {
  try {
    await api.post('/leaderboard/visibility', { hidden }, token);
    return true;
  } catch {
    return false;
  }
}
