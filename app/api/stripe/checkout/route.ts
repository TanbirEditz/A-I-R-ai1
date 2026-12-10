import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface CheckoutBody {
  planId?: 'pro' | 'ultra';
  userEmail?: string;
}

/**
 * Stripe Checkout scaffolding endpoint.
 * During the Year-End Sale all tiers are $0 and no payment is collected.
 * When ready to enable paid Stripe subscriptions, set STRIPE_SECRET_KEY,
 * STRIPE_PRO_PRICE_ID, and STRIPE_ULTRA_PRICE_ID in your server environment.
 */
export async function POST(req: NextRequest) {
  let body: CheckoutBody;
  try {
    body = (await req.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const planId = body.planId === 'ultra' ? 'ultra' : 'pro';
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId =
    planId === 'ultra'
      ? process.env.STRIPE_ULTRA_PRICE_ID?.trim()
      : process.env.STRIPE_PRO_PRICE_ID?.trim();

  if (!stripeSecret || !priceId) {
    return NextResponse.json({
      mode: 'year_end_sale',
      stripeConfigured: false,
      planId,
      message:
        planId === 'ultra'
          ? 'Year-End Sale active: claim your 15-day free AI Ultra pass in Settings with no credit card required.'
          : 'Year-End Sale active: Pro features are unlocked free with no Stripe charge required right now.',
    });
  }

  // Live Stripe Checkout Session creation via REST API (zero extra SDK overhead)
  const origin = process.env.APP_URL?.trim() || req.nextUrl.origin;
  const params = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    success_url: `${origin}/?checkout=success&plan=${planId}`,
    cancel_url: `${origin}/?checkout=cancelled`,
  });

  if (body.userEmail && body.userEmail.includes('@')) {
    params.set('customer_email', body.userEmail);
  }

  try {
    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeSecret}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const session = (await stripeRes.json()) as { url?: string; error?: { message?: string } };
    if (!stripeRes.ok || !session.url) {
      return NextResponse.json(
        { error: session.error?.message || 'Unable to create Stripe checkout session.' },
        { status: 502 },
      );
    }

    return NextResponse.json({
      mode: 'stripe_live',
      stripeConfigured: true,
      url: session.url,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to connect to Stripe Checkout.' },
      { status: 502 },
    );
  }
}

export async function GET() {
  const configured = Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      (process.env.STRIPE_PRO_PRICE_ID?.trim() || process.env.STRIPE_ULTRA_PRICE_ID?.trim()),
  );
  return NextResponse.json({
    stripeConfigured: configured,
    yearEndSaleActive: true,
  });
}
