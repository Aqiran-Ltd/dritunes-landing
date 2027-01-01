'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { UserIcon, EnvelopeIcon, PhoneIcon, GlobeAltIcon, LockClosedIcon, ArrowRightIcon, TicketIcon, CheckBadgeIcon } from '@heroicons/react/24/outline';
import { checkReferralCode, clearReferralCode, readReferralCode, rememberReferralCode, type CodeCheck } from '@/lib/referralService';
import GuestGuard from '@/components/auth/GuestGuard';
import { toast } from 'react-hot-toast';
import Turnstile, { TURNSTILE_SITE_KEY } from '@/components/auth/Turnstile';

export default function RegisterPage() {
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone_number: '',
    country: '',
    password: '',
    password_confirmation: '',
    referral_code: '',
  });
  // The code to look up. Set when the field loses focus or arrives from a link, never per keystroke:
  // the backend counts misses against the caller's IP, and half-typed codes are all misses.
  const [toCheck, setToCheck] = useState('');
  // The answer is tagged with the code it was for, so a stale answer is never shown against newer input.
  const [checked, setChecked] = useState<{ code: string; result: CodeCheck | null } | null>(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);

  // A friend's link (?ref=CODE) pre-fills the field and is remembered in case they browse around first.
  useEffect(() => {
    rememberReferralCode(new URLSearchParams(window.location.search).get('ref'));
    const saved = readReferralCode();
    // Browser storage only exists after hydration, so this one-time read cannot be the initial state.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (saved) {
      setFormData((f) => ({ ...f, referral_code: saved }));
      setToCheck(saved);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const typedCode = formData.referral_code.trim();
  const codeLooksRight = /^[A-Za-z0-9]{3,20}$/.test(typedCode);
  // Answers already received this visit, so retyping or re-focusing never costs another request.
  const answers = useRef(new Map<string, CodeCheck | null>());
  useEffect(() => {
    if (!/^[A-Za-z0-9]{3,20}$/.test(toCheck)) return;
    let stale = false;
    (async () => {
      let result: CodeCheck | null;
      if (answers.current.has(toCheck)) {
        result = answers.current.get(toCheck) ?? null;
      } else {
        result = await checkReferralCode(toCheck);
        // A failed lookup (null) is not cached, so a network blip can be retried.
        if (result) answers.current.set(toCheck, result);
      }
      if (!stale) setChecked({ code: toCheck, result });
    })();
    return () => { stale = true; };
  }, [toCheck]);

  // Only an answer for exactly what is in the field is shown; editing the code hides the old answer.
  const codeCheck = codeLooksRight && checked?.code === typedCode ? checked.result : null;
  const checkingCode = codeLooksRight && toCheck === typedCode && checked?.code !== typedCode;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.name === 'referral_code' ? e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase() : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
    // Clear error for this field
    if (fieldErrors[e.target.name]) {
        const newErrors = { ...fieldErrors };
        delete newErrors[e.target.name];
        setFieldErrors(newErrors);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setFieldErrors({});

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      const msg = 'Please complete the security check.';
      setError(msg);
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    const trimmedName = formData.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 255) {
      const msg = "Please enter your full name (2 to 255 characters)";
      setError(msg);
      setFieldErrors({ name: [msg] });
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    const normalizedPhone = formData.phone_number.replace(/[\s()-]/g, '').trim();
    if (!/^\+?[0-9]{9,15}$/.test(normalizedPhone)) {
      const msg = "Enter a valid phone number (9 to 15 digits, optional leading +)";
      setError(msg);
      setFieldErrors({ phone_number: [msg] });
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    if (!['Ghana', 'Nigeria'].includes(formData.country)) {
      const msg = "Please select a valid country";
      setError(msg);
      setFieldErrors({ country: [msg] });
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    if (formData.password.length < 8 || formData.password.length > 256) {
      const msg = "Password must be at least 8 characters";
      setError(msg);
      setFieldErrors({ password: [msg] });
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    if (formData.password !== formData.password_confirmation) {
      const msg = "Passwords do not match";
      setError(msg);
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    const loadingToast = toast.loading('Sending verification codes...');
    try {
      const { referral_code, ...rest } = formData;
      await register({
        ...rest,
        ...(referral_code.trim() ? { referral_code: referral_code.trim() } : {}),
        name: trimmedName,
        email: formData.email.trim(),
        phone_number: normalizedPhone,
        cf_turnstile_token: captchaToken,
      });
      clearReferralCode();
      toast.success('Codes sent to your email and phone', { id: loadingToast });
    } catch (err: any) {
      const msg = err.message || 'Failed to register';
      setError(msg);
      toast.error(msg, { id: loadingToast });
      if (err.data && err.data.errors) {
          setFieldErrors(err.data.errors);
      } else if (err.data) {
          setFieldErrors(err.data);
      }
      setIsLoading(false);
      // A token works once: always ask for a fresh challenge after a failed attempt.
      setCaptchaReset((n) => n + 1);
    }
  };

  return (
    <GuestGuard>
    <div className="space-y-6 animate-slide-in-up">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
          Create an Account
        </h2>
        <p className="text-gray-500 dark:text-gray-400">
          Start your trading journey with Aqiran Xchange today.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && !Object.keys(fieldErrors).length && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm border border-red-100 dark:border-red-900/50 flex items-center gap-2 animate-pulse">
               <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 flex-shrink-0">
                  <path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                </svg>
               {error}
            </div>
        )}

        <Input
            name="name"
            label="Full Name"
            placeholder="John Doe"
            autoComplete="name"
            minLength={2}
            maxLength={255}
            value={formData.name}
            onChange={handleChange}
            icon={<UserIcon className="w-5 h-5" />}
            required
            error={fieldErrors.name?.[0]}
        />

        <Input
            name="email"
            type="email"
            label="Email Address"
            placeholder="name@example.com"
            autoComplete="email"
            maxLength={254}
            value={formData.email}
            onChange={handleChange}
            icon={<EnvelopeIcon className="w-5 h-5" />}
            required
            error={fieldErrors.email?.[0]}
        />

        <div className="grid grid-cols-2 gap-4">
            <Input
                name="phone_number"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                minLength={9}
                maxLength={20}
                label="Phone Number"
                placeholder="024XXXXXXX"
                value={formData.phone_number}
                onChange={handleChange}
                icon={<PhoneIcon className="w-5 h-5" />}
                required
                error={fieldErrors.phone_number?.[0]}
            />
            
            <div className="w-full space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 ml-1">
                    Country
                </label>
                <div className="relative group">
                    <select
                        name="country"
                        value={formData.country}
                        onChange={handleChange}
                        className={`
                          w-full px-4 py-3 rounded-xl
                          bg-gray-50 dark:bg-gray-900 
                          border
                          ${fieldErrors.country 
                            ? 'border-red-500 dark:border-red-500/80 focus:border-red-500 focus:ring-4 focus:ring-red-500/15 text-red-900 dark:text-red-200' 
                            : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 focus:border-gold-500 dark:focus:border-gold-400 focus:ring-4 focus:ring-gold-500/15 dark:focus:ring-gold-500/20 text-gray-900 dark:text-white'
                          }
                          transition-all duration-200 ease-out
                          focus:outline-none focus:bg-white dark:focus:bg-gray-950
                          pl-11 appearance-none cursor-pointer
                        `}
                        required
                    >
                        <option value="" disabled>Select</option>
                        <option value="Ghana">Ghana</option>
                        <option value="Nigeria">Nigeria</option>
                    </select>
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-gold-700 transition-colors duration-300">
                        <GlobeAltIcon className="w-5 h-5" />
                    </div>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                        </svg>
                    </div>
                </div>
                {fieldErrors.country && (
                  <p className="text-xs text-red-500 ml-1 animate-slide-in-up">
                    {fieldErrors.country[0]}
                  </p>
                )}
            </div>
        </div>

        <Input
            name="password"
            type="password"
            label="Password"
            placeholder="Create a password (min. 8 chars)"
            autoComplete="new-password"
            minLength={8}
            maxLength={256}
            value={formData.password}
            onChange={handleChange}
            icon={<LockClosedIcon className="w-5 h-5" />}
            required
            error={fieldErrors.password?.[0]}
        />

        <Input
            name="password_confirmation"
            type="password"
            label="Confirm Password"
            placeholder="Confirm your password"
            autoComplete="new-password"
            minLength={8}
            maxLength={256}
            value={formData.password_confirmation}
            onChange={handleChange}
            icon={<LockClosedIcon className="w-5 h-5" />}
            required
        />

        <div className="space-y-2">
            <Input
                name="referral_code"
                label="Referral or promo code (optional)"
                placeholder="e.g. K7M2XQ4P"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                value={formData.referral_code}
                onChange={handleChange}
                onBlur={() => setToCheck(typedCode)}
                icon={<TicketIcon className="w-5 h-5" />}
                error={fieldErrors.referral_code?.[0] ?? (codeCheck && !codeCheck.valid ? 'This referral or promo code is not valid.' : undefined)}
            />
            <div aria-live="polite">
              {checkingCode && <p className="text-xs text-gray-400 ml-1">Checking code…</p>}
              {!checkingCode && codeCheck?.valid && (
                <div className="flex items-start gap-3 rounded-xl border border-gold-500/40 bg-gold-50 dark:bg-gold-500/10 px-4 py-3 animate-slide-in-up">
                  <CheckBadgeIcon className="w-5 h-5 mt-0.5 shrink-0 text-gold-700 dark:text-gold-400" />
                  <p className="text-sm text-gray-800 dark:text-gray-100">
                    You&apos;re joining through <span className="font-bold">{codeCheck.label || codeCheck.referrer}</span>
                    {codeCheck.welcome_bonus > 0 && (
                      <> — a <span className="font-bold text-gold-700 dark:text-gold-400">₵{codeCheck.welcome_bonus.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span> welcome bonus shows in your wallet and is added to your balance after {(codeCheck.bonus_unlock_trades ?? 1) > 1 ? `${codeCheck.bonus_unlock_trades} successful trades` : 'your first successful trade'}.</>
                    )}
                  </p>
                </div>
              )}
            </div>
        </div>

        <Turnstile onToken={setCaptchaToken} resetSignal={captchaReset} />

        <Button 
          type="submit" 
          fullWidth 
          isLoading={isLoading}
          className="mt-4"
        >
          Continue <ArrowRightIcon className="w-4 h-4 ml-1" />
        </Button>
      </form>

      <div className="text-center text-sm">
        <span className="text-gray-500 dark:text-gray-400">Already have an account? </span>
        <Link href="/auth/login" className="font-semibold text-gold-700 dark:text-gold-400 hover:text-gold-800 transition-colors">
          Sign In
        </Link>
      </div>
    </div>
    </GuestGuard>
  );
}
