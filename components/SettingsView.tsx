'use client';

import React, { useEffect, useState } from 'react';
import {
  Monitor,
  Moon,
  Sun,
  Check,
  Clock,
  LogOut,
  MailCheck,
  RefreshCw,
  LogIn,
  Loader2,
} from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import type { ThemePreference } from '@/lib/types';

interface SettingsViewProps {
  onOpenAuth: () => void;
}

function formatCountdown(msRemaining: number) {
  const safe = Math.max(0, msRemaining);
  const totalSeconds = Math.floor(safe / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  description: string;
  icon: typeof Monitor;
}> = [
  {
    id: 'system',
    label: 'System (Dark)',
    description: 'Matches your device appearance, defaulting to Dark mode.',
    icon: Monitor,
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    description: 'Warm obsidian canvas tuned for calm, focused sessions.',
    icon: Moon,
  },
  {
    id: 'light',
    label: 'Light Mode',
    description: 'Warm alabaster paper canvas with crisp editorial contrast.',
    icon: Sun,
  },
];

export function SettingsView({ onOpenAuth }: SettingsViewProps) {
  const {
    user,
    profile,
    isEmailVerified,
    themePreference,
    resolvedTheme,
    setThemePreference,
    offerWindowEndsAtMs,
    isUltraClaimed,
    ultraExpiresAtMs,
    claimFreeUltraPass,
    updateDisplayName,
    resendVerificationEmail,
    refreshVerificationStatus,
    logOut,
    systemInstruction,
    setSystemInstruction,
  } = useApp();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  const nameInput = nameDraft ?? (profile?.displayName || user?.displayName || '');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remainingOfferMs = Math.max(0, offerWindowEndsAtMs - nowMs);
  const offerExpired = remainingOfferMs <= 0;
  const countdown = formatCountdown(remainingOfferMs);

  const handleClaimUltra = async () => {
    setClaiming(true);
    setClaimMessage(null);
    try {
      const res = await claimFreeUltraPass();
      setClaimMessage(
        res.message || (res.ok ? '15-day Free AI Ultra activated.' : 'Unable to claim.'),
      );
    } finally {
      setClaiming(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      await updateDisplayName(nameInput);
      setNameDraft(null);
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2000);
    } finally {
      setSavingName(false);
    }
  };

  const handleResendVerify = async () => {
    const res = await resendVerificationEmail();
    setVerifyNotice(res.message || 'Verification email sent.');
  };

  const handleCheckVerify = async () => {
    const verified = await refreshVerificationStatus();
    setVerifyNotice(
      verified
        ? 'Email verified! Your cloud history and settings are now synced.'
        : 'Not verified yet — click the link in your inbox, then check again.',
    );
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="space-y-1">
          <h1 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-[#1D1C19] dark:text-[#F0EFEA]">
            Settings
          </h1>
          <p className="text-sm text-[#737168] dark:text-[#9A9890]">
            Manage appearance mode, your Year-End AI Ultra offer, account security, and defaults.
          </p>
        </div>

        {/* 1. End-of-Year 15-Day Free AI Ultra Claim (2-Day Limited Window) */}
        <section
          aria-labelledby="ultra-offer-heading"
          className="rounded-2xl border border-[#D97757]/55 bg-white dark:bg-[#22221F] p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#D97757]">
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span>A I R End-of-Year Sale · Limited 2-Day Window</span>
              </div>
              <h2
                id="ultra-offer-heading"
                className="font-editorial text-xl sm:text-2xl font-normal tracking-tight text-[#1D1C19] dark:text-[#F0EFEA]"
              >
                {isUltraClaimed
                  ? '15-Day Free AI Ultra Subscription Active'
                  : 'Claim 15 Days of Free AI Ultra'}
              </h2>
              <p className="text-sm text-[#66645C] dark:text-[#A4A29A] max-w-xl leading-relaxed">
                {isUltraClaimed
                  ? 'Your Year-End AI Ultra pass is unlocked across all devices with A I R 5 Helium deep reasoning, priority speed, and zero billing.'
                  : 'Unlock A I R 5 Helium complex reasoning, priority throughput, and extended token capacity free for 15 full days. This Year-End claim stays available for 2 days only.'}
              </p>
            </div>

            {!isUltraClaimed && (
              <div className="shrink-0 rounded-xl border border-[#E2DFD5] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#191917] px-4 py-3 text-left sm:text-right">
                <div className="flex items-center sm:justify-end gap-1.5 text-[11px] text-[#78766E] dark:text-[#9A9890] mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{offerExpired ? 'Claim window closed' : 'Offer ends in'}</span>
                </div>
                <p className="font-mono tabular-nums text-base font-semibold text-[#1D1C19] dark:text-[#F0EFEA]">
                  {countdown.days}d : {countdown.hours}h : {countdown.minutes}m : {countdown.seconds}s
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#EAE7DE] dark:border-[#2E2D29]">
            {isUltraClaimed ? (
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#57554E] dark:text-[#C5C3BA]">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                  <Check className="w-4 h-4" />
                  <span>AI Ultra Unlocked</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Valid through{' '}
                  {ultraExpiresAtMs
                    ? new Date(ultraExpiresAtMs).toLocaleDateString('en-US', {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : '15 days from activation'}
                </span>
                <span aria-hidden="true">·</span>
                <span>$0.00 charged</span>
              </div>
            ) : (
              <>
                <p className="text-xs text-[#78766E] dark:text-[#9A9890]">
                  No Stripe card required · Auto-expires cleanly after 15 days
                </p>
                <button
                  type="button"
                  onClick={handleClaimUltra}
                  disabled={claiming || offerExpired}
                  className="h-10 px-5 rounded-full bg-[#D97757] hover:bg-[#C66647] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {claiming ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span>
                      {offerExpired ? 'Offer Expired' : 'Claim 15-Day Free AI Ultra'}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>

          {claimMessage && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {claimMessage}
            </p>
          )}
        </section>

        {/* 2. Appearance Settings: System (Dark), Dark, Light */}
        <section
          aria-labelledby="appearance-heading"
          className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="appearance-heading"
                className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]"
              >
                Appearance
              </h2>
              <p className="text-xs text-[#78766E] dark:text-[#9A9890]">
                Choose how AIR looks on this device and across your A I R workspace.
              </p>
            </div>
            <span className="text-xs text-[#78766E] dark:text-[#9A9890]">
              Active: {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </div>

          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            role="radiogroup"
            aria-label="Theme mode"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = themePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setThemePreference(opt.id)}
                  className={`text-left rounded-xl border p-4 transition-colors space-y-2.5 ${
                    selected
                      ? 'border-[#D97757] bg-[#D97757]/8'
                      : 'border-[#E2DFD5] dark:border-[#302F2B] hover:border-[#CCC8BC] dark:hover:border-[#42403B]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`w-4 h-4 ${
                        selected ? 'text-[#D97757]' : 'text-[#78766E] dark:text-[#9A9890]'
                      }`}
                    />
                    {selected && <Check className="w-4 h-4 text-[#D97757]" />}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-xs text-[#78766E] dark:text-[#9A9890] leading-relaxed">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Account & Email Authentication */}
        <section
          aria-labelledby="account-heading"
          className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="account-heading"
                className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]"
              >
                Account & Email Sync
              </h2>
              <p className="text-xs text-[#78766E] dark:text-[#9A9890]">
                Sign in with email or Google to keep conversations and usage analytics synced.
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={logOut}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full border border-[#DDDAD0] dark:border-[#34332F] text-[#2B2A27] dark:text-[#E5E4DE] hover:bg-[#F3F2EC] dark:hover:bg-[#2C2C28] transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-full bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In with Email</span>
              </button>
            )}
          </div>

          {user && (
            <div className="space-y-4 pt-3 border-t border-[#EAE7DE] dark:border-[#2E2D29]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#78766E] dark:text-[#9A9890]">Signed in email</span>
                <span className="font-mono text-[#1D1C19] dark:text-[#F0EFEA]">
                  {user.email} · {isEmailVerified ? 'Verified' : 'Verification pending'}
                </span>
              </div>

              {!isEmailVerified && (
                <div className="rounded-xl border border-amber-400/50 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 space-y-2.5 text-xs">
                  <p className="text-amber-900 dark:text-amber-200">
                    Verify your email address to enable cloud persistence across devices.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResendVerify}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-600 text-white font-medium hover:bg-amber-700 transition-colors"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      <span>Resend Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckVerify}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-amber-500/60 text-amber-900 dark:text-amber-200 font-medium hover:bg-amber-100/60 dark:hover:bg-amber-900/30 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>I Verified — Refresh</span>
                    </button>
                  </div>
                  {verifyNotice && (
                    <p className="text-amber-800 dark:text-amber-300">{verifyNotice}</p>
                  )}
                </div>
              )}

              <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={100}
                  placeholder="Your display name (shown in greeting)"
                  className="flex-1 h-10 px-4 text-sm rounded-full border border-[#DDDAD0] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#191917] text-[#1D1C19] dark:text-[#F0EFEA] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="h-10 px-5 rounded-full bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
                >
                  {savingName ? 'Saving…' : nameSaved ? 'Saved' : 'Update Name'}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* 4. Default Workspace Instructions */}
        <section
          aria-labelledby="instructions-heading"
          className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-6 space-y-3"
        >
          <div>
            <h2
              id="instructions-heading"
              className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]"
            >
              Default System Instructions
            </h2>
            <p className="text-xs text-[#78766E] dark:text-[#9A9890]">
              Guide tone, formatting, and technical depth across every conversation.
            </p>
          </div>
          <textarea
            rows={3}
            value={systemInstruction}
            onChange={(e) => setSystemInstruction(e.target.value)}
            maxLength={1500}
            placeholder="Example: Prefer concise explanations and clean TypeScript code blocks."
            className="w-full rounded-xl border border-[#DDDAD0] dark:border-[#34332F] bg-[#FAF9F5] dark:bg-[#191917] p-3.5 text-sm text-[#1D1C19] dark:text-[#F0EFEA] placeholder:text-[#8E8C84] focus:outline-none focus:ring-2 focus:ring-[#D97757]/35"
          />
        </section>
      </div>
    </div>
  );
}
