import { api } from './api';

export interface ReferralTier {
  name: string;
  min: number;
  percent: number;
}

export interface ReferralEarningRow {
  type: 'commission' | 'first_trade_bonus' | 'welcome_bonus';
  amount: string;
  // 'reversed': staff took a paid earning back out of the wallet.
  status: 'pending' | 'held' | 'released' | 'reversed';
  release_at: string | null;
  released_at: string | null;
  created_at: string;
}

export interface ReferralOverview {
  enabled: boolean;
  code: string;
  share_url: string | null;
  tier: {
    name: string;
    percent: number;
    active_referrals: number;
    next: ReferralTier | null;
  };
  earnings: { released: number; pending: number };
  /** Everyone who joined with the code; `referrals` holds one page of them, newest first. */
  total_referred: number;
  has_more: boolean;
  page: number;
  referrals: { name: string; joined_at: string; has_traded: boolean }[];
  recent_earnings: ReferralEarningRow[];
}

export interface CodeCheck {
  valid: boolean;
  referrer: string | null;
  label: string | null;
  welcome_bonus: number;
  /** Paid trades needed before the welcome bonus can be withdrawn; 0 or absent = no lock. */
  bonus_unlock_trades?: number;
}

export async function fetchReferralOverview(token: string, page = 1): Promise<ReferralOverview | null> {
  try {
    const res = await api.get<{ data: ReferralOverview }>(page > 1 ? `/referrals?page=${page}` : '/referrals', token);
    return res.data ?? null;
  } catch {
    return null;
  }
}

export async function checkReferralCode(code: string): Promise<CodeCheck | null> {
  try {
    const res = await api.get<{ data: CodeCheck }>(`/referrals/check?code=${encodeURIComponent(code)}`);
    return res.data ?? null;
  } catch {
    return null;
  }
}

// A friend's link is opened long before they finish signing up, so the code is kept until it is used.
const REF_KEY = 'pending_referral_code';
const CODE_SHAPE = /^[A-Za-z0-9]{1,20}$/;

export function rememberReferralCode(code: string | null | undefined) {
  if (typeof window === 'undefined' || !code || !CODE_SHAPE.test(code)) return;
  try { localStorage.setItem(REF_KEY, code.toUpperCase()); } catch { /* storage blocked */ }
}

export function readReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try { return localStorage.getItem(REF_KEY) ?? ''; } catch { return ''; }
}

export function clearReferralCode() {
  if (typeof window === 'undefined') return;
  try { localStorage.removeItem(REF_KEY); } catch { /* storage blocked */ }
}

export const TIER_LABEL: Record<string, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  standard: 'Standard',
};

export const tierLabel = (name: string) => TIER_LABEL[name] ?? name.charAt(0).toUpperCase() + name.slice(1);
