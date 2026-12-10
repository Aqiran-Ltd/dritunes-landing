'use client';

import React from 'react';
import { CheckIcon } from '@heroicons/react/24/solid';
import { cardTypeKey, cardTypeLabel, type CardTypeKey } from '@/lib/cardType';
import { TYPE_NEEDS, confirmationSentence, needIsMet } from '@/lib/submissionRules';

// A card has to arrive as what its type is made of. This is the last look before sending:
// what the type needs (ticks as it is provided) and a one-line confirmation that the card
// really is what the customer picked. The server re-checks both, and so does the review desk.

const RAIL: Record<CardTypeKey, string> = {
  physical: 'border-l-gold-500',
  ecode: 'border-l-blue-500',
  ecode_image: 'border-l-violet-500',
};

interface Props {
  type: string | null | undefined;
  brand: string;
  region?: string;
  code: string;
  imageCount: number;
  confirmed: boolean;
  onConfirmedChange: (value: boolean) => void;
  /** Resubmitting: the trade already holds images the customer may keep. */
  keptImages?: number;
}

function Tick({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-all duration-200 ${
        done
          ? 'scale-100 border-green-500 bg-green-500 text-white'
          : 'border-gray-300 bg-transparent dark:border-gray-600'
      }`}
    >
      {done && <CheckIcon className="h-3 w-3" />}
    </span>
  );
}

export default function TypeCheck({ type, brand, region, code, imageCount, confirmed, onConfirmedChange, keptImages = 0 }: Props) {
  const key = cardTypeKey(type);
  if (!key) return null;

  const need = TYPE_NEEDS[key];
  const provided = needIsMet(key, code, imageCount + keptImages);

  return (
    <fieldset className={`rounded-xl border border-l-4 border-gray-200 bg-gray-50/70 p-4 dark:border-gray-700 dark:bg-gray-800/50 ${RAIL[key]}`}>
      <legend className="px-1 text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">
        Before you send · {cardTypeLabel(key)}
      </legend>

      <ul className="space-y-3">
        <li className="flex gap-3" aria-live="polite">
          <Tick done={provided} />
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${provided ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-200'}`}>{need.label}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{need.hint}</p>
          </div>
        </li>

        <li>
          <label className="flex cursor-pointer gap-3">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={e => onConfirmedChange(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition-all duration-200 peer-focus-visible:ring-4 peer-focus-visible:ring-gold-500/30 ${
                confirmed ? 'border-gold-500 bg-gold-500 text-ink' : 'border-gray-300 dark:border-gray-600'
              }`}
            >
              {confirmed && <CheckIcon className="h-3.5 w-3.5" />}
            </span>
            <span className="text-sm text-gray-700 dark:text-gray-200">
              {confirmationSentence(key, brand, region)}
              <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">
                A card sent as the wrong type is sent back to you, which delays your payout.
              </span>
            </span>
          </label>
        </li>
      </ul>
    </fieldset>
  );
}
