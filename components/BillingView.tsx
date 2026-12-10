'use client';

import React, { useEffect, useState } from 'react';
import { Check, ArrowRight, CreditCard, Loader2 } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import type { ActiveSection } from '@/lib/types';

interface BillingViewProps {
  onNavigate: (section: ActiveSection) => void;
}

const PLAN_TIERS = [
  {
    id: 'starter' as const,
    audience: 'For personal exploration',
    name: 'Starter',
    regularPrice: '$0',
    salePrice: '$0',
    cadence: 'forever',
    limits: [
      'AIR Flash & Studio streaming',
      '1M context window per session',
      'Cloud conversation history sync',
      'Daily token & latency dashboard',
    ],
  },
  {
    id: 'pro' as const,
    audience: 'For daily builders & engineers',
    name: 'Pro',
    regularPrice: '$20/mo',
    salePrice: '$0',
    cadence: 'Year-End Sale',
    limits: [
      'Everything in Starter unlocked free',
      'Priority streaming throughput',
      'Multimodal image, PDF & code analysis',
      'Full CSV usage log exports',
    ],
  },
  {
    id: 'ultra' as const,
    audience: 'For heavy reasoning & research',
    name: 'AI Ultra',
    regularPrice: '$60/mo',
    salePrice: '15 Days Free',
    cadence: '2-day claim window',
    limits: [
      'Maximum depth Ultra reasoning mode',
      'Highest priority request routing',
      '10x extended token budget ceiling',
      'Claimable in Settings (2 days only)',
    ],
  },
];

export function BillingView({ onNavigate }: BillingViewProps) {
  const { user, isUltraClaimed, ultraExpiresAtMs } = useApp();
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/stripe/checkout')
      .then((r) => r.json())
      .then((data: { stripeConfigured?: boolean }) => {
        setStripeConfigured(Boolean(data.stripeConfigured));
      })
      .catch(() => {
        setStripeConfigured(false);
      });
  }, []);

  const handlePlanSelect = async (planId: 'starter' | 'pro' | 'ultra') => {
    if (planId === 'starter') {
      setFeedback('Starter is included automatically with your account.');
      return;
    }

    if (planId === 'ultra' && !stripeConfigured) {
      onNavigate('settings');
      return;
    }

    setLoadingPlan(planId);
    setFeedback(null);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId,
          userEmail: user?.email || undefined,
        }),
      });
      const data = (await res.json()) as {
        mode?: string;
        url?: string;
        message?: string;
        error?: string;
      };
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      setFeedback(data.message || data.error || 'Year-End Sale free access is already active.');
    } catch {
      setFeedback('Unable to contact billing endpoint right now.');
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            A I R End-of-Year Event · All core plans $0
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Billing & Subscriptions
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-2xl">
            Everything is free for our End-of-Year Sale. Claim your 15-day Free AI Ultra pass in
            Settings during the 2-day claim window — no credit card needed.
          </p>
        </div>

        {feedback && (
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] px-4 py-3 text-sm text-neutral-700 dark:text-neutral-200">
            {feedback}
          </div>
        )}

        {/* 3-column Pricing Tiers */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {PLAN_TIERS.map((tier) => {
            const isActiveUltra = tier.id === 'ultra' && isUltraClaimed;
            const isActiveYearEnd = tier.id === 'pro' && !isUltraClaimed;
            return (
              <div
                key={tier.id}
                className={`rounded-xl border p-6 flex flex-col justify-between bg-white dark:bg-[#131519] ${
                  tier.id === 'ultra'
                    ? 'border-blue-600/60 dark:border-blue-500/60'
                    : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {tier.audience}
                    </p>
                    <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                      {tier.name}
                    </h2>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                      {tier.salePrice}
                    </span>
                    {tier.regularPrice !== '$0' && (
                      <span className="text-xs font-mono tabular-nums text-neutral-400 line-through">
                        {tier.regularPrice}
                      </span>
                    )}
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      · {tier.cadence}
                    </span>
                  </div>

                  <ul className="space-y-2.5 pt-2 border-t border-neutral-200/80 dark:border-neutral-800/80">
                    {tier.limits.map((line) => (
                      <li
                        key={line}
                        className="flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-300"
                      >
                        <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6">
                  {isActiveUltra ? (
                    <div className="w-full py-2.5 px-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center">
                      Active until{' '}
                      {ultraExpiresAtMs
                        ? new Date(ultraExpiresAtMs).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : '15 days'}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePlanSelect(tier.id)}
                      disabled={loadingPlan === tier.id}
                      className={`w-full h-10 px-4 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                        tier.id === 'ultra'
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : isActiveYearEnd
                            ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 hover:opacity-90'
                            : 'border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#1B1E24]'
                      }`}
                    >
                      {loadingPlan === tier.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <span>
                            {tier.id === 'ultra'
                              ? 'Claim 15-Day Free in Settings'
                              : tier.id === 'pro'
                                ? 'Included Free (Year-End Sale)'
                                : 'Current Baseline'}
                          </span>
                          {tier.id === 'ultra' && <ArrowRight className="w-3.5 h-3.5" />}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Stripe Integration Readiness Section */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#131519] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Stripe Subscription Integration
              </h2>
            </div>
            <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
              {stripeConfigured ? 'Live Checkout Connected' : 'Year-End Free Mode · Ready for Keys'}
            </span>
          </div>

          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Server-side Stripe Checkout routing is pre-wired at{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-[#1B1E24]">
              /api/stripe/checkout
            </code>
            . While the End-of-Year Sale is active, billing is bypassed at $0. Whenever you are
            ready to turn on paid subscriptions, add these server secrets:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            {[
              'STRIPE_SECRET_KEY',
              'STRIPE_WEBHOOK_SECRET',
              'STRIPE_PRO_PRICE_ID',
              'STRIPE_ULTRA_PRICE_ID',
            ].map((envKey) => (
              <div
                key={envKey}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0E1013]"
              >
                <span className="text-neutral-800 dark:text-neutral-200">{envKey}</span>
                <span className="text-neutral-400 dark:text-neutral-500">
                  {stripeConfigured ? 'Configured' : 'Add later'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
