// How a trade status reads to the customer, so the raw API value ("needs_changes") never reaches the screen.

const LABELS: Record<string, string> = {
  pending: 'Pending',
  in_progress: 'In review',
  needs_changes: 'Changes requested',
  approved: 'Approved',
  rejected: 'Rejected',
  disputed: 'Disputed',
  paid: 'Paid',
  failed: 'Failed',
};

export function statusLabel(status: string | null | undefined): string {
  const s = (status || '').toLowerCase();
  return LABELS[s] ?? s.replace(/_/g, ' ');
}

export const STATUS_NEEDS_CHANGES = 'needs_changes';
