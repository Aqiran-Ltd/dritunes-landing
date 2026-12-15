'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { ArrowPathIcon, PencilSquareIcon, PhotoIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Select } from '@/components/ui/Select';
import TypeCheck from '@/components/trade/TypeCheck';
import { fetchRates, type GiftCard } from '@/lib/ratesService';
import { resubmitTrade } from '@/lib/tradeService';
import { cardTypeKey, cardTypeLabel, type CardTypeKey } from '@/lib/cardType';
import { parseAmountRule, validateAmount, getHelperText, cardCount } from '@/lib/validation';
import CardTally from '@/components/trade/CardTally';
import {
  ALLOWED_TRADE_IMAGE_TYPES,
  MAX_CODE_LENGTH,
  MAX_TRADE_IMAGES,
  MAX_TRADE_IMAGE_BYTES,
  MIN_CODE_LENGTH,
  TYPE_NEEDS,
  needIsMet,
} from '@/lib/submissionRules';

interface ResubmitTrade {
  trade_number: string;
  asset_name: string;
  rate_id: number;
  card_type?: string | null;
  amount: string;
  code: string | null;
  attachments: string[] | string | null;
  admin_notes: string | null;
  can_resubmit?: boolean;
  resubmission_count?: number;
  rate?: { type: string; country_code?: string };
}

interface Props {
  trade: ResubmitTrade;
  /** Called after the server accepted the trade again, so the page can reload it. */
  onResubmitted: () => void;
}

const inputBase =
  'w-full p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 focus:border-gold-500 dark:focus:border-gold-400 focus:ring-4 focus:ring-gold-500/15 text-gray-900 dark:text-white outline-none transition-all';

/**
 * An admin sent this trade back instead of rejecting it. Shows why, lets the customer fix the card type,
 * amount, code or images, and sends it for review again at the current rate.
 */
export default function ResubmitPanel({ trade, onResubmitted }: Props) {
  const [card, setCard] = useState<GiftCard | null>(null);
  const [ratesLoaded, setRatesLoaded] = useState(false);

  const currentKey = cardTypeKey(trade.card_type ?? trade.rate?.type) ?? 'physical';
  const [typeKey, setTypeKey] = useState<CardTypeKey>(currentKey);
  const [amount, setAmount] = useState(String(parseFloat(trade.amount)));
  const [code, setCode] = useState(trade.code ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const sendingRef = useRef(false);

  const keptImages = Array.isArray(trade.attachments) ? trade.attachments.length : 0;
  const used = trade.resubmission_count ?? 0;
  const locked = trade.can_resubmit === false;

  // Find the card this trade was made on, so the customer can switch between the types it has a rate for.
  useEffect(() => {
    let alive = true;
    fetchRates()
      .then(({ categories }) => {
        if (!alive) return;
        for (const c of categories) {
          const hit = c.cards.find(g => [g.physicalId, g.ecodeId, g.ecodeImageId].includes(trade.rate_id));
          if (hit) { setCard(hit); break; }
        }
      })
      .catch(() => {})
      .finally(() => alive && setRatesLoaded(true));
    return () => { alive = false; };
  }, [trade.rate_id]);

  const typeOptions = useMemo(() => {
    if (!card) return [{ id: currentKey, name: cardTypeLabel(currentKey) }];
    return ([
      ['physical', card.physicalId],
      ['ecode', card.ecodeId],
      ['ecode_image', card.ecodeImageId],
    ] as [CardTypeKey, number | undefined][])
      .filter(([, id]) => !!id)
      .map(([k]) => ({ id: k, name: cardTypeLabel(k) }));
  }, [card, currentKey]);

  const rateId = card
    ? (typeKey === 'physical' ? card.physicalId : typeKey === 'ecode_image' ? card.ecodeImageId : card.ecodeId) ?? trade.rate_id
    : trade.rate_id;

  // A different type means a different promise: confirm again.
  useEffect(() => { setConfirmed(false); }, [typeKey]);

  const amountCheck = useMemo(() => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt < 0.01 || amt > 100000) return { ok: false, message: 'Enter a valid amount.', helper: '', cards: null as number | null };
    if (!card) return { ok: true, message: '', helper: '', cards: null as number | null };
    const rule = parseAmountRule(card.amount);
    const res = validateAmount(amt, rule, { multiples: true });
    return { ok: res.isValid, message: res.message || '', helper: getHelperText(rule, { multiples: true }), cards: res.isValid ? cardCount(amt, rule) : null };
  }, [amount, card]);

  const needsImages = TYPE_NEEDS[typeKey].id === 'images';
  const imagesKept = files.length === 0 ? keptImages : 0;
  const hasWhatItNeeds = needIsMet(typeKey, code, files.length + imagesKept);
  const canSend = !locked && !submitting && amountCheck.ok && hasWhatItNeeds && confirmed;

  const addFiles = (list: FileList | File[]) => {
    const next: File[] = [];
    for (const file of Array.from(list)) {
      if (files.length + next.length >= MAX_TRADE_IMAGES) { toast.error(`You can upload up to ${MAX_TRADE_IMAGES} images per trade.`); break; }
      if (!ALLOWED_TRADE_IMAGE_TYPES.includes(file.type.toLowerCase())) { toast.error(`"${file.name}" is not a supported image (use JPG, PNG, GIF, or WEBP).`); continue; }
      if (file.size > MAX_TRADE_IMAGE_BYTES) { toast.error(`"${file.name}" exceeds the 5MB size limit.`); continue; }
      next.push(file);
    }
    if (next.length) setFiles(prev => [...prev, ...next]);
  };

  const submit = async () => {
    const token = localStorage.getItem('access_token');
    if (!token || !canSend || sendingRef.current) return;
    sendingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      await resubmitTrade(token, trade.trade_number, {
        rate_id: rateId,
        amount: parseFloat(amount),
        ...(typeKey === 'ecode' ? { code: code.trim() } : {}),
        ...(files.length ? { attachments: files } : {}),
        confirm_card_type: 1,
      });
      toast.success('Sent back for review.');
      onResubmitted(); // the panel unmounts once the trade reloads; stay locked until then
      return;
    } catch (err: any) {
      sendingRef.current = false;
      const msg = err.message || 'Could not resubmit this trade.';
      setError(msg);
      toast.error(msg);
    } finally {
      if (!sendingRef.current) setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="resubmit-title"
      className="rounded-[2.5rem] border border-amber-200 bg-amber-50/60 p-8 shadow-sm dark:border-amber-900/50 dark:bg-amber-900/10"
    >
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-amber-100 p-3 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
          <PencilSquareIcon className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="resubmit-title" className="text-lg font-black text-gray-900 dark:text-white">We need one fix before we can pay this out</h2>
          {trade.admin_notes ? (
            <blockquote className="mt-3 border-l-2 border-amber-400 pl-4 text-sm font-medium leading-relaxed text-amber-900 dark:text-amber-200">
              {trade.admin_notes}
            </blockquote>
          ) : (
            <p className="mt-2 text-sm text-amber-900/80 dark:text-amber-200/80">Check the card type, amount and what you uploaded, then send it again.</p>
          )}
          <p className="mt-3 text-xs font-semibold text-amber-800/70 dark:text-amber-300/60">
            {locked
              ? 'This trade has been resubmitted too many times.'
              : used > 0 ? `Resubmitted ${used} time${used === 1 ? '' : 's'} so far. Your payout is recalculated at today's rate.` : "Your payout is recalculated at today's rate."}
          </p>
        </div>
      </div>

      {locked ? (
        <p className="mt-6 rounded-xl bg-white/70 p-4 text-sm font-medium text-gray-700 dark:bg-gray-900/60 dark:text-gray-300">
          Please use the chat below to reach support. They can help finish this trade.
        </p>
      ) : (
        <div className="mt-8 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Select
              label="Card type"
              options={typeOptions}
              value={typeOptions.find(o => o.id === typeKey) ?? null}
              onChange={o => setTypeKey(o.id as CardTypeKey)}
              disabled={!ratesLoaded}
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-500" htmlFor="resubmit-amount">Total amount ($)</label>
              <input
                id="resubmit-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100000"
                step="any"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                className={`${inputBase} text-lg font-bold ${amount.trim() && !amountCheck.ok ? '!border-red-500' : ''}`}
              />
              <p className={`mt-1.5 min-h-[1.25rem] text-xs font-medium ${amount.trim() && !amountCheck.ok ? 'text-red-500' : 'text-gray-500 dark:text-gray-400'}`}>
                {amount.trim() && !amountCheck.ok ? amountCheck.message : amountCheck.helper}
              </p>
            </div>
          </div>

          {amountCheck.cards && amountCheck.cards > 1 && (
            <CardTally cards={amountCheck.cards} type={typeKey} photos={files.length + imagesKept} />
          )}

          {typeKey === 'ecode' ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-500" htmlFor="resubmit-code">E-Code</label>
              <input
                id="resubmit-code"
                type="text"
                value={code}
                minLength={MIN_CODE_LENGTH}
                maxLength={MAX_CODE_LENGTH}
                onChange={e => setCode(e.target.value)}
                className={`${inputBase} font-mono`}
                placeholder="Enter your gift card code..."
              />
            </div>
          ) : needsImages && (
            <div>
              <span className="mb-1 block text-sm font-medium text-gray-500">
                {typeKey === 'ecode_image' ? 'E-code screenshot' : 'Card photos'}
              </span>
              {files.length === 0 && keptImages > 0 && (
                <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                  Your {keptImages} earlier image{keptImages === 1 ? '' : 's'} will be kept. Add new ones to replace them.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {files.map((file, i) => (
                  <div key={`${file.name}-${i}`} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={URL.createObjectURL(file)} alt={file.name} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))}
                      className="absolute right-1 top-1 rounded-full bg-ink/70 p-0.5 text-white"
                      aria-label={`Remove ${file.name}`}
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <label className="flex h-20 min-w-[5rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 px-3 text-xs font-medium text-gold-700 hover:border-gold-500 dark:border-gray-700 dark:text-gold-400">
                  <PhotoIcon className="h-5 w-5 text-gray-400" />
                  {files.length ? 'Add more' : 'Upload'}
                  <input
                    type="file"
                    className="sr-only"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    multiple
                    onChange={e => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ''; }}
                  />
                </label>
              </div>
            </div>
          )}

          <TypeCheck
            type={typeKey}
            brand={trade.asset_name.split('_')[0]}
            region={trade.rate?.country_code}
            code={code}
            imageCount={files.length}
            keptImages={imagesKept}
            confirmed={confirmed}
            onConfirmedChange={setConfirmed}
          />

          {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}

          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gold-500 py-3 font-bold text-ink shadow-lg shadow-gold-500/20 transition-all hover:bg-gold-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-8"
          >
            {submitting && <ArrowPathIcon className="h-5 w-5 animate-spin" />}
            {submitting ? 'Sending...' : 'Send back for review'}
          </button>
        </div>
      )}
    </section>
  );
}
