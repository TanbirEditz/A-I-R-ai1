'use client';

import React, { useEffect, useState } from 'react';
import {
  Monitor,
  Moon,
  Sun,
  Check,
  Clock,
  Sparkles,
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
    description: 'Obsidian low-glare canvas tuned for extended sessions.',
    icon: Moon,
  },
  {
    id: 'light',
    label: 'Light Mode',
    description: 'Crisp warm-stone daylight canvas with sharp contrast.',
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
      setClaimMessage(res.message || (res.ok ? '15-day Free AI Ultra activated.' : 'Unable to claim.'));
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
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Settings
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Manage appearance mode, your Year-End AI Ultra offer, account security, and defaults.
          </p>
        </div>

        {/* 1. End-of-Year 15-Day Free AI Ultra Claim (2-Day Limited Window) */}
        <section
          aria-labelledby="ultra-offer-heading"
          className="rounded-xl border border-blue-600/40 dark:border-blue-500/40 bg-white dark:bg-[#131519] p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>End-of-Year Sale · Limited 2-Day Window</span>
              </div>
              <h2
                id="ultra-offer-heading"
                className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100"
              >
                {isUltraClaimed
                  ? '15-Day Free AI Ultra Subscription Active'
                  : 'Claim 15 Days of Free AI Ultra'}
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-xl leading-relaxed">
                {isUltraClaimed
                  ? 'Your Year-End AI Ultra pass is unlocked across all devices with maximum deep reasoning, priority speed, and zero billing.'
                  : 'Unlock our highest reasoning tier, priority throughput, and extended token capacity free for 15 full days. This Year-End claim stays available for 2 days only.'}
              </p>
            </div>

            {!isUltraClaimed && (
              <div className="shrink-0 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E1013] px-4 py-3 text-left sm:text-right">
                <div className="flex items-center sm:justify-end gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{offerExpired ? 'Claim window closed' : 'Offer ends in'}</span>
                </div>
                <p className="font-mono tabular-nums text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  {countdown.days}d : {countdown.hours}h : {countdown.minutes}m : {countdown.seconds}s
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-neutral-200/80 dark:border-neutral-800/80">
            {isUltraClaimed ? (
              <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-600 dark:text-neutral-300">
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
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  No Stripe card required · Auto-expires cleanly after 15 days
                </p>
                <button
                  type="button"
                  onClick={handleClaimUltra}
                  disabled={claiming || offerExpired}
                  className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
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
          className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="appearance-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
              >
                Appearance
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Choose how AIR looks on this device and across your A I R workspace.
              </p>
            </div>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              Active: {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Theme mode">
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
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/40 dark:bg-blue-950/25'
                      : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`w-4 h-4 ${
                        selected
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    />
                    {selected && (
                      <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      {opt.label}
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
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
          className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="account-heading"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
              >
                Account & Email Sync
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Sign in with email or Google to keep conversations and usage analytics synced.
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={logOut}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#1B1E24] transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In with Email</span>
              </button>
            )}
          </div>

          {user && (
            <div className="space-y-4 pt-3 border-t border-neutral-200/80 dark:border-neutral-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500 dark:text-neutral-400">Signed in email</span>
                <span className="font-mono text-neutral-900 dark:text-neutral-100">
                  {user.email} · {isEmailVerified ? 'Verified' : 'Verification pending'}
                </span>
              </div>

              {!isEmailVerified && (
                <div className="rounded-lg border border-amber-300/60 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 space-y-2.5 text-xs">
                  <p className="text-amber-900 dark:text-amber-200">
                    Verify your email address to enable cloud persistence across devices.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResendVerify}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 transition-colors"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      <span>Resend Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckVerify}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-400/60 text-amber-900 dark:text-amber-200 font-medium hover:bg-amber-100/60 dark:hover:bg-amber-900/30 transition-colors"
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
                  placeholder="Display name"
                  className="flex-1 h-10 px-3.5 text-sm rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E1013] text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-blue-600/35"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="h-10 px-4 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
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
          className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-6 space-y-3"
        >
          <div>
            <h2
              id="instructions-heading"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Default System Instructions
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Guide tone, formatting, and technical depth across every conversation.
            </p>
          </div>
          <textarea
            rows={3}
            value={systemInstruction}
            onChange={(e) => setSystemInstruction(e.target.value)}
            maxLength={1500}
            placeholder="Example: Prefer TypeScript over JavaScript, keep explanations concise, and include complexity notes."
            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E1013] p-3 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-600/35"
          />
        </section>
      </div>
    </div>
  );
}
