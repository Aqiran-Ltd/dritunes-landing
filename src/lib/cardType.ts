// One label colour per gift card type, so a type reads the same everywhere:
// physical = gold, e-code = blue, e-code (image) = violet.

export type CardTypeKey = 'physical' | 'ecode' | 'ecode_image';

/** Accepts API values ('ecode_image') and display names ('E-Code (image)'). */
export function cardTypeKey(type: string | null | undefined): CardTypeKey | null {
  const t = (type || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (t === 'physical') return 'physical';
  if (t === 'ecode' || t === 'e_code') return 'ecode';
  if (t === 'ecode_image' || t === 'e_code_(image)' || t === 'e_code_image') return 'ecode_image';
  return null;
}

export function cardTypeLabel(type: string | null | undefined): string {
  switch (cardTypeKey(type)) {
    case 'physical': return 'Physical';
    case 'ecode': return 'E-Code';
    case 'ecode_image': return 'E-Code (image)';
    default: return type || 'Gift Card';
  }
}

/** Background + text colours for a type's badge, light and dark. */
export function cardTypeBadgeClasses(type: string | null | undefined): string {
  switch (cardTypeKey(type)) {
    case 'physical': return 'bg-gold-100 text-gold-700 dark:bg-gold-900/40 dark:text-gold-400';
    case 'ecode': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300';
    case 'ecode_image': return 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300';
    default: return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300';
  }
}
