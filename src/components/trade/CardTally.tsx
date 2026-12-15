'use client';

import React from 'react';

// When the amount stands for several cards of one value, show the count as a row of card
// outlines that fill in as photos arrive. It never blocks sending: photos arrive in all
// shapes (two cards in one shot, one card across two), so fewer photos than cards is only
// flagged, and the reviewer decides.

interface Props {
  cards: number;
  type: string;
  photos: number;
}

const MAX_SLOTS = 10;

export default function CardTally({ cards, type, photos }: Props) {
  const isCode = type === 'ecode';
  const slots = Math.min(cards, MAX_SLOTS);
  const filled = Math.min(photos, slots);
  const short = !isCode && photos > 0 && photos < cards;

  return (
    <div
      aria-live="polite"
      className={`rounded-xl border border-l-4 p-3 ${
        short
          ? 'border-amber-300 border-l-amber-500 bg-amber-50 dark:border-amber-700/60 dark:border-l-amber-500 dark:bg-amber-500/10'
          : 'border-gray-200 border-l-gold-500 bg-gray-50/70 dark:border-gray-700 dark:bg-gray-800/50'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-gray-900 dark:text-white">{cards} cards in this trade</p>
        {!isCode && (
          <div className="flex items-center gap-1" aria-hidden>
            {Array.from({ length: slots }, (_, i) => (
              <span
                key={i}
                className={`h-5 w-3.5 rounded-[3px] border transition-colors duration-200 ${
                  i < filled ? 'border-gold-500 bg-gold-500' : 'border-gray-300 dark:border-gray-600'
                }`}
              />
            ))}
            {cards > MAX_SLOTS && <span className="ml-1 text-xs font-bold text-gray-500">+{cards - MAX_SLOTS}</span>}
          </div>
        )}
      </div>
      <p className={`mt-1 text-xs ${short ? 'text-amber-800 dark:text-amber-300' : 'text-gray-500 dark:text-gray-400'}`}>
        {isCode
          ? `Enter all ${cards} codes in the code field, separated by commas.`
          : short
            ? `${photos} photo${photos === 1 ? '' : 's'} for ${cards} cards. That's fine if some share a photo, as long as every card and its code area is clearly readable.`
            : 'Several cards can share one photo. Just make sure each card and its code area is clearly readable.'}
      </p>
    </div>
  );
}
