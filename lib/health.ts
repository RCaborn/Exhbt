import "server-only";
import { PLAN_NAMES } from "./entitlements";
import { priceAgreement, type PriceAgreement } from "./payments";
import { isSupabaseConfigured, supabaseAdmin } from "./store";
import { isStripeConfigured, priceForPlan, stripe, PAID_PLANS, type PaidPlan } from "./stripe";
import { withinTime } from "./time-limit";
import type { StripeState } from "./board/look";

/** What this server can find out about Stripe and Storage by asking them: for /api/health, and for the board's "Needs a look". Never a key, a figure or a file. */

export type Check = { ok: boolean; detail?: string };

/**
 * With the prices found, `prices` says for each plan whether its Stripe price charges what the site says: the amount,
 * the currency and the period (priceAgreement in lib/payments.ts). True or false only, never the figures, and they
 * leave `ok` as it is: Checkout doesn't refuse on them.
 */
export async function checkStripe(): Promise<Check & { prices?: Record<PaidPlan, PriceAgreement> }> {
  if (!isStripeConfigured()) return { ok: false, detail: "Stripe keys not set" };
  const missing = PAID_PLANS.filter((p) => !priceForPlan(p));
  if (missing.length) return { ok: false, detail: `No price id for ${missing.join(", ")}` };
  try {
    // Read-only: confirms the key works and both price ids exist in the same Stripe mode.
    const client = stripe();
    const found = await Promise.all(PAID_PLANS.map((p) => client.prices.retrieve(priceForPlan(p)!)));
    const prices = Object.fromEntries(
      PAID_PLANS.map((p, i) => {
        const price = found[i]!;
        const charged = { unitAmount: price.unit_amount, currency: price.currency, interval: price.recurring?.interval ?? null, intervalCount: price.recurring?.interval_count ?? null };
        return [p, priceAgreement(p, charged)];
      }),
    ) as Record<PaidPlan, PriceAgreement>;
    return { ok: true, prices };
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 401) return { ok: false, detail: "The Stripe key was rejected" };
    if (status === 404) return { ok: false, detail: "A price id was not found (check test mode against live mode)" };
    return { ok: false, detail: status ? `Stripe API error ${status}` : "Could not reach Stripe" };
  }
}

/** The two private Storage buckets Phase 2 uses (lib/uploads.ts). Created by 20261114000000_phase2_schema.sql. */
const BUCKETS = ["sources", "evidence"] as const;

export async function checkStorage(): Promise<Check> {
  if (!isSupabaseConfigured()) return { ok: false, detail: "Supabase settings missing" };
  const storage = supabaseAdmin().storage;
  const results = await Promise.all(BUCKETS.map(async (b) => ({ b, res: await storage.getBucket(b) })));
  const missing = results.filter(({ res }) => res.error || !res.data).map(({ b }) => b);
  if (missing.length) return { ok: false, detail: `Bucket ${missing.join(" and ")} not found (run the Phase 2 migration)` };
  const open = results.filter(({ res }) => res.data?.public).map(({ b }) => b);
  if (open.length) return { ok: false, detail: `Bucket ${open.join(" and ")} is public; it must be private` };
  return { ok: true };
}

/* ---------------- For the board (decision 0061) ---------------- */

/** The board waits this long for either, and then says it couldn't check. */
const PATIENCE_MS = 4_000;

/** Whether the key is Stripe's test one, by how it begins. */
const stripeMode = (): StripeState["mode"] => (isStripeConfigured() ? (/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY!) ? "test" : "live") : null);

/** How paying stands, or null when Stripe didn't answer in time. In development it is only the key's kind: nothing is asked of Stripe. */
export async function stripeState(): Promise<StripeState | null> {
  const mode = stripeMode();
  if (!mode || !isSupabaseConfigured()) return { ok: true, mode, wrong: [] };
  const asked = await withinTime(checkStripe, PATIENCE_MS);
  if (!asked.ok) return null;
  const { ok, detail, prices } = asked.value;
  return { ok, detail, mode, wrong: PAID_PLANS.filter((p) => prices && !Object.values(prices[p]).every(Boolean)).map((p) => PLAN_NAMES[p]) };
}

/** The private buckets that anybody could open now, or null when Storage didn't answer in time. */
export async function openBuckets(): Promise<string[] | null> {
  if (!isSupabaseConfigured()) return [];
  const asked = await withinTime(() => Promise.all(BUCKETS.map(async (b) => ({ b, res: await supabaseAdmin().storage.getBucket(b) }))), PATIENCE_MS);
  if (!asked.ok || asked.value.some(({ res }) => res.error)) return null;
  return asked.value.filter(({ res }) => res.data?.public).map(({ b }) => b);
}
