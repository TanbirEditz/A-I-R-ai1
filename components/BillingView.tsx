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
      'A I R 4 Argon (Flash) instant streaming',
      '1M context window per session',
      'Cloud conversation history sync',
      'Daily token & latency dashboard',
    ],
  },
  {
    id: 'pro' as const,
    audience: 'For daily builders & teams',
    name: 'Pro',
    regularPrice: '$20/mo',
    salePrice: '$0',
    cadence: 'Year-End Sale',
    limits: [
      'A I R 5 Horizon (Everyday) unlocked free',
      'Priority streaming throughput',
      'Multimodal image, PDF & code analysis',
      'Full CSV usage log exports',
    ],
  },
  {
    id: 'ultra' as const,
    audience: 'For complex reasoning & research',
    name: 'AI Ultra',
    regularPrice: '$60/mo',
    salePrice: '15 Days Free',
    cadence: '2-day claim window',
    limits: [
      'A I R 5 Helium (Complex) deep reasoning',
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
          <p className="text-xs font-medium text-[#D97757]">
            A I R End-of-Year Event · All core plans $0
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-[#1D1C19] dark:text-[#F0EFEA]">
            Billing & Subscriptions
          </h1>
          <p className="text-sm text-[#737168] dark:text-[#9A9890] max-w-2xl">
            Everything is free for our End-of-Year Sale. Claim your 15-day Free AI Ultra pass in
            Settings during the 2-day claim window — no credit card needed.
          </p>
        </div>

        {feedback && (
          <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] px-4 py-3 text-sm text-[#2B2A27] dark:text-[#E5E4DE]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {PLAN_TIERS.map((tier) => {
            const isActiveUltra = tier.id === 'ultra' && isUltraClaimed;
            const isActiveYearEnd = tier.id === 'pro' && !isUltraClaimed;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between bg-white dark:bg-[#22221F] ${
                  tier.id === 'ultra'
                    ? 'border-[#D97757]/60'
                    : 'border-[#E2DFD5] dark:border-[#2C2B28]'
                }`}
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#78766E] dark:text-[#9A9890]">{tier.audience}</p>
                    <h2 className="font-editorial text-xl font-normal text-[#1D1C19] dark:text-[#F0EFEA]">
                      {tier.name}
                    </h2>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-[#1D1C19] dark:text-[#F0EFEA]">
                      {tier.salePrice}
                    </span>
                    {tier.regularPrice !== '$0' && (
                      <span className="text-xs font-mono tabular-nums text-[#8E8C84] line-through">
                        {tier.regularPrice}
                      </span>
                    )}
                    <span className="text-xs text-[#78766E] dark:text-[#9A9890]">
                      · {tier.cadence}
                    </span>
                  </div>

                  <ul className="space-y-2.5 pt-3 border-t border-[#EAE7DE] dark:border-[#2D2C29]">
                    {tier.limits.map((line) => (
                      <li
                        key={line}
                        className="flex items-start gap-2 text-xs text-[#57554E] dark:text-[#C5C3BA]"
                      >
                        <Check className="w-3.5 h-3.5 text-[#D97757] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6">
                  {isActiveUltra ? (
                    <div className="w-full py-2.5 px-4 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium text-center">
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
                      className={`w-full h-10 px-4 rounded-full text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                        tier.id === 'ultra'
                          ? 'bg-[#D97757] hover:bg-[#C66647] text-white'
                          : isActiveYearEnd
                            ? 'bg-[#1D1C19] dark:bg-[#F5F4EF] text-[#FAF9F5] dark:text-[#141413] hover:opacity-90'
                            : 'border border-[#DDDAD0] dark:border-[#34332F] text-[#2B2A27] dark:text-[#DFDDD6] hover:bg-[#F3F2EC] dark:hover:bg-[#2B2B28]'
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

        {/* Stripe Readiness */}
        <div className="rounded-2xl border border-[#E2DFD5] dark:border-[#2C2B28] bg-white dark:bg-[#22221F] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-[#85837A] shrink-0" />
              <h2 className="text-base font-medium text-[#1D1C19] dark:text-[#F0EFEA]">
                Stripe Subscription Integration
              </h2>
            </div>
            <span className="text-xs font-mono text-[#78766E] dark:text-[#9A9890]">
              {stripeConfigured ? 'Live Checkout Connected' : 'Year-End Free Mode · Ready for Keys'}
            </span>
          </div>

          <p className="text-sm text-[#66645C] dark:text-[#A4A29A] leading-relaxed">
            Server-side Stripe Checkout routing is pre-wired at{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#F0EFE9] dark:bg-[#2C2C28]">
              /api/stripe/checkout
            </code>
            . While the End-of-Year Sale is active, billing stays $0. Add these server secrets when
            ready to activate paid subscriptions:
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
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#E2DFD5] dark:border-[#2E2D29] bg-[#FAF9F5] dark:bg-[#191917]"
              >
                <span className="text-[#1D1C19] dark:text-[#E5E4DE]">{envKey}</span>
                <span className="text-[#8E8C84]">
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
