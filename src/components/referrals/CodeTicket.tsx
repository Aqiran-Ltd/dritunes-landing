'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckIcon, DocumentDuplicateIcon, LinkIcon, ShareIcon } from '@heroicons/react/24/outline';
import { toast } from 'react-hot-toast';
import { tierLabel, type ReferralOverview } from '@/lib/referralService';

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
    return true;
  } catch {
    toast.error('Could not copy. Select the text and copy it by hand.');
    return false;
  }
}

function CopyButton({ label, done, text, icon: Icon }: { label: string; done: string; text: string; icon: typeof LinkIcon }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copy(text, done)) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }
      }}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white transition-transform active:scale-[0.97] hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-gold-500"
    >
      <span className="relative h-4 w-4">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={copied ? 'ok' : 'icon'}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            {copied ? <CheckIcon className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
          </motion.span>
        </AnimatePresence>
      </span>
      {copied ? 'Copied' : label}
    </button>
  );
}

/**
 * The code, drawn as one of the gift cards we buy: gold face, punched stub, code printed in the middle.
 */
export default function CodeTicket({ data }: { data: ReferralOverview }) {
  const link = data.share_url;
  const message = `Trade your gift cards for cash on Aqiran Xchange. Sign up with my code ${data.code}${link ? `: ${link}` : ''}`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <section aria-label="Your referral code" className="relative overflow-hidden rounded-[2rem] bg-gold-500 text-ink shadow-xl shadow-gold-500/20">
      {/* card-face guilloche: soft concentric rings, no image asset */}
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[28px] border-ink/[0.06]" />
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rounded-full border-[18px] border-ink/[0.06]" />

      <div className="relative grid md:grid-cols-[1fr_auto]">
        <div className="p-6 sm:p-8">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-ink/70">Your code</p>
          <p
            className="mt-2 select-all break-all font-mono text-4xl font-black tracking-[0.18em] sm:text-5xl"
            aria-label={`Your referral code is ${data.code.split('').join(' ')}`}
          >
            {data.code}
          </p>
          {link && <p className="mt-3 truncate text-sm font-medium text-ink/70">{link.replace(/^https?:\/\//, '')}</p>}

          <div className="mt-6 flex flex-wrap gap-2">
            <CopyButton label="Copy code" done="Code copied" text={data.code} icon={DocumentDuplicateIcon} />
            {link && <CopyButton label="Copy link" done="Link copied" text={link} icon={LinkIcon} />}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-ink/80 px-4 text-sm font-semibold transition-transform active:scale-[0.97] hover:bg-ink hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-gold-500"
            >
              WhatsApp
            </a>
            {canShare && (
              <button
                type="button"
                onClick={() => navigator.share({ title: 'Aqiran Xchange', text: message }).catch(() => {})}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-ink/80 px-4 text-sm font-semibold transition-transform active:scale-[0.97] hover:bg-ink hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-gold-500"
              >
                <ShareIcon className="h-4 w-4" /> Share
              </button>
            )}
          </div>
        </div>

        {/* punched stub */}
        <div className="relative flex items-center gap-4 border-t-2 border-dashed border-ink/30 px-6 py-5 md:min-w-52 md:flex-col md:justify-center md:border-l-2 md:border-t-0 md:px-8 md:text-center">
          <span aria-hidden className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-gray-50 dark:bg-black" />
          <span aria-hidden className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-gray-50 dark:bg-black md:-bottom-3 md:right-auto md:-left-3 md:top-auto" />
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-ink/70">{tierLabel(data.tier.name)} tier</p>
            <p className="font-black leading-none tracking-tight"><span className="text-5xl">{data.tier.percent}</span><span className="text-2xl">%</span></p>
          </div>
          <p className="max-w-44 text-xs font-medium leading-snug text-ink/75">of our profit on every trade your friends complete</p>
        </div>
      </div>
    </section>
  );
}
