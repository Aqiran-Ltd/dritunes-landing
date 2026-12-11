import { api } from './api';

export type BoardKind = 'referrers' | 'traders';
export type BoardPeriod = 'week' | 'month' | 'all';

export interface LeaderboardEntry {
  rank: number;
  name: string;
  value: number;
  trades: number;
  is_you: boolean;
}

export interface Leaderboard {
  enabled: boolean;
  /** The viewer has asked to be kept off the boards. */
  hidden?: boolean;
  board?: BoardKind;
  period?: BoardPeriod;
  entries?: LeaderboardEntry[];
  you?: { rank: number; value: number; trades: number } | null;
}

// Boards change every few minutes at most (the server caches them for 5), so flipping back to a tab
// you just looked at should be instant. Keyed by token so another account never sees this one's "you".
const BOARD_TTL_MS = 90_000;
const boardCache = new Map<string, { at: number; data: Leaderboard }>();

export function clearLeaderboardCache() {
  boardCache.clear();
}

export async function fetchLeaderboard(
  token: string,
  params: { board: BoardKind; period: BoardPeriod },
): Promise<Leaderboard | null> {
  const cacheKey = `${token.slice(-16)}|${params.board}|${params.period}`;
  const hit = boardCache.get(cacheKey);
  if (hit && Date.now() - hit.at < BOARD_TTL_MS) return hit.data;

  try {
    const q = new URLSearchParams({ board: params.board, period: params.period });
    const res = await api.get<{ data: Leaderboard }>(`/leaderboard?${q.toString()}`, token);
    if (res.data) boardCache.set(cacheKey, { at: Date.now(), data: res.data });
    return res.data ?? null;
  } catch {
    return null;
  }
}

export async function setLeaderboardHidden(token: string, hidden: boolean): Promise<boolean> {
  try {
    await api.post('/leaderboard/visibility', { hidden }, token);
    // Every cached board may now include or omit this customer.
    clearLeaderboardCache();
    return true;
  } catch {
    return false;
  }
}
