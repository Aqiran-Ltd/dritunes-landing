import { cardTypeLabel, type CardTypeKey } from '@/lib/cardType';

// Mirrors the backend's per-type submission rules (TradeSubmissionRules): a card has to arrive as
// what its type is made of. The server still has the last word; this only stops mistakes early.

export interface TypeNeed {
  id: 'code' | 'images';
  /** What the customer must provide, as a short instruction. */
  label: string;
  /** Why the type needs it. */
  hint: string;
}

export const TYPE_NEEDS: Record<CardTypeKey, TypeNeed> = {
  physical: {
    id: 'images',
    label: 'Clear photos of the card',
    hint: 'Front and back, with the code area visible.',
  },
  ecode: {
    id: 'code',
    label: 'The e-code, typed in',
    hint: 'Only a screenshot of it? Pick E-Code (image) instead.',
  },
  ecode_image: {
    id: 'images',
    label: 'A screenshot of the e-code',
    hint: 'The whole screen, code readable.',
  },
};

export const MIN_CODE_LENGTH = 3;
export const MAX_CODE_LENGTH = 500;
export const MAX_TRADE_IMAGES = 10;
export const MAX_TRADE_IMAGE_BYTES = 5 * 1024 * 1024; // matches backend max:5120
export const ALLOWED_TRADE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

/** Is what the type needs actually there? */
export function needIsMet(type: CardTypeKey, code: string, imageCount: number): boolean {
  const need = TYPE_NEEDS[type];
  if (need.id === 'code') {
    const c = code.trim();
    return c.length >= MIN_CODE_LENGTH && c.length <= MAX_CODE_LENGTH;
  }
  return imageCount > 0 && imageCount <= MAX_TRADE_IMAGES;
}

/** The sentence the customer confirms before sending, e.g. "This is a US Apple card, sent as E-Code (image)". */
export function confirmationSentence(typeKey: CardTypeKey, brand: string, region?: string): string {
  const what = [region, brand].filter(Boolean).join(' ');
  return `This is a ${what || 'gift'} card, and I am sending it as ${cardTypeLabel(typeKey)}.`;
}
