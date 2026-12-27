import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import ts from "typescript";
import { CONTACT_EMAIL } from "../lib/business";
import { PRICE_PENCE } from "../lib/entitlements";
import { APP_HOST } from "../lib/hosts";
import { LEGAL_UPDATED, PLAN_FACTS_UPDATED } from "../lib/legal";
import { londonDay, paySentence, plusDays } from "../lib/plan-facts";
import { lacking, on, STORES, tables, type Which } from "./graphs-stores";

/*
 * The emails about a paid plan as they are sent (decision 0066): by Stripe's signed events to the webhook itself, by the hourly
 * job through the Worker's own clock, and by deleting an account, on both stores. No page is opened. Stripe and Resend are
 * stand-ins at the network's edge, so what is asked of them is what the real ones would get. The words are
 * e2e/plan-law-words.spec.ts.
 */
const jar = new Map<string, string>();
/* eslint-disable @typescript-eslint/no-require-imports */
const request = require("next/headers") as Record<string, unknown>;
const webhook = require("../app/api/stripe/webhook/route") as { POST(req: Request): Promise<Response> };
const job = require("../app/api/plan-reminders/route") as { POST(req: Request): Promise<Response>; GET(): Response };
const clock = require("../lib/clock") as typeof import("../lib/clock");
const billing = require("../app/(app)/account/billing/actions") as typeof import("../app/(app)/account/billing/actions");
const account = require("../app/api/account/delete/route") as { POST(req: NextRequest): Promise<Response> };
const storeModule = require("../lib/store") as typeof import("../lib/store");
const payment = require("../lib/open-payment") as typeof import("../lib/open-payment");
/* eslint-enable @typescript-eslint/no-require-imports */
const realHeaders = { ...request }, realFetch = globalThis.fetch, realEnv = { ...process.env };

type Asked = { method: string; path: string; form: Record<string, string> };
/** The stand-in Stripe's subscriptions, by id, and what it was asked. */
const subs = new Map<string, Record<string, unknown>>();
const invoices = new Map<string, unknown[]>();
/** The invoices it is asked for by id. */
const bills = new Map<string, Record<string, unknown>>();
const next = new Map<string, number>();
let asked: Asked[] = [];
let mail: { to: string; subject: string; text: string; html: string }[] = [];
/** How many emails to refuse from here on, and what Checkout refuses. */
let refuse = 0;
/** How long the next email's answer takes, though the email goes at once. And what went under which key: Resend sends one once. */
let slow = 0;
const keys = new Map<string, string>();
let checkoutRefuses: ((form: Record<string, string>) => Record<string, unknown> | null) | null = null;
/** The payment pages Stripe has made, and what happens when one is to be closed. */
const pages = new Map<string, { status: "open" | "complete" | "expired"; expires_at: number; subscription?: Record<string, unknown> | null }>();
let closing: ((id: string) => void) | null = null;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const payAt = (id: string) => `https://checkout.stripe.test/pay${id === "cs_1" ? "" : `/${id}`}`;
const NO_SUCH = { error: { type: "invalid_request_error", code: "resource_missing", message: "No such subscription" } };
const network = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : input), body = String(init?.body ?? "");
  if (url.host === "api.resend.com") {
    if (refuse > 0) {
      refuse--;
      return json({ message: "down" }, 500);
    }
    const m = JSON.parse(body) as { to: string[]; subject: string; text: string; html: string };
    const key = new Headers(init?.headers).get("idempotency-key");
    if (key && keys.has(key)) return keys.get(key) === body ? json({ id: "email" }) : json({ name: "invalid_idempotent_request" }, 409);
    if (key) keys.set(key, body);
    mail.push({ ...m, to: m.to[0]! });
    const wait = slow;
    slow = 0;
    if (wait) await new Promise((done) => setTimeout(done, wait));
    return json({ id: "email" });
  }
  if (url.host !== "api.stripe.com") throw new Error(`Nothing here should ask ${url.host}`);
  const method = init?.method ?? "GET", path = url.pathname.replace("/v1/", ""), form = Object.fromEntries(new URLSearchParams(method === "GET" ? url.search : body));
  asked.push({ method, path, form });
  if (path.startsWith("prices/")) return json({ id: "price_p", object: "price", active: true, type: "recurring", recurring: { interval: "year" } });
  if (path === "checkout/sessions") {
    const no = checkoutRefuses?.(form);
    if (no) return json({ error: no }, 400);
    const id = `cs_${pages.size + 1}`;
    pages.set(id, { status: "open", expires_at: Math.floor(Date.now() / 1000) + 24 * 3600 });
    return json({ id, object: "checkout.session", url: payAt(id) });
  }
  if (path.startsWith("checkout/sessions/")) {
    const [, , id, close] = path.split("/"), page = pages.get(id!);
    if (!page) return json(NO_SUCH, 404);
    if (close) {
      closing?.(id!);
      if (page.status !== "open") return json({ error: { type: "invalid_request_error", message: `Only Checkout Sessions with a status in ["open"] can be expired.` } }, 400);
      page.status = "expired";
    }
    return json({ id, object: "checkout.session", ...page, url: page.status === "open" ? payAt(id!) : null });
  }
  if (path === "invoices/create_preview") return json({ object: "invoice", amount_due: next.get(form.subscription!) ?? PRICE_PENCE.premium });
  if (path === "invoices") return json({ object: "list", data: invoices.get(form.subscription!) ?? [], has_more: false });
  if (path.startsWith("invoices/")) return bills.has(path.slice(9)) ? json(bills.get(path.slice(9))) : json(NO_SUCH, 404);
  const id = path.replace("subscriptions/", ""), sub = subs.get(id);
  if (!sub) return json(NO_SUCH, 404);
  if (sub.broken) return json({ error: { type: "invalid_request_error", message: "Something is wrong with this one" } }, 400);
  // One that is over can't be ended again.
  if (method === "DELETE" && sub.status === "canceled") return json(NO_SUCH, 404);
  if (method === "DELETE") Object.assign(sub, { status: "canceled", ended_at: Math.floor(Date.now() / 1000), cancellation_details: { reason: "cancellation_requested" } });
  return json(sub);
};

test.beforeEach(() => {
  Object.assign(request, { headers: async () => new Headers(), cookies: async () => ({ get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined), has: (n: string) => jar.has(n), set() {}, getAll: () => [] }) });
  Object.assign(process.env, { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_x", STRIPE_PRICE_PREMIUM: "price_p", STRIPE_PRICE_MAX: "price_m", RESEND_API_KEY: "re_x", NEXT_PUBLIC_SITE_URL: "https://app.test", EXHBT_PHASE2: "on" });
  delete process.env.EXHBT_AFFILIATES;
  delete process.env.EXHBT_STRIPE_CANCEL_TEST;
  globalThis.fetch = network as typeof fetch;
  [asked, mail, refuse, slow, checkoutRefuses, closing] = [[], [], 0, 0, null, null];
  pages.clear();
  keys.clear();
  subs.clear();
  jar.clear();
  tables.set("subscriptions", []);
  storeModule.memorySnapshot()?.subscriptions.clear();
});
test.afterEach(() => {
  Object.assign(request, realHeaders);
  globalThis.fetch = realFetch;
  for (const k of Object.keys(process.env)) if (!(k in realEnv)) delete process.env[k];
  Object.assign(process.env, realEnv);
});

/** Runs `work` as if it were another moment. */
async function at<T>(when: string, work: () => Promise<T>): Promise<T> {
  const Real = Date, moment = Real.parse(when);
  globalThis.Date = class extends Real {
    constructor(...of: unknown[]) {
      super(...((of.length ? of : [moment]) as [number]));
    }
    static now = () => moment;
  } as DateConstructor;
  try {
    return await work();
  } finally {
    globalThis.Date = Real;
  }
}
const seconds = (when: string) => Date.parse(when) / 1000;

let n = 0;
function world(which: Which) {
  const { store } = on(which);
  const person = () => {
    const email = `sam-${++n}@x.test`, id = `dev-${email}`;
    if (which === "supabase") tables.set("profiles", [...(tables.get("profiles") ?? []), { id, email, name: "Sam", created_at: new Date().toISOString() }]);
    return { id, email };
  };
  type Sub = { id: string; items: { data: { price: { id: string }; current_period_start: number; current_period_end: number }[] } } & Record<string, unknown>;
  /** A plan as Stripe has it, bought on `began`. */
  const plan = (userId: string, began: string, over: Record<string, unknown> = {}): Sub => {
    const start = seconds(began), end = seconds(began.replace(/^\d{4}/, (y) => String(Number(y) + 1)));
    const sub = { id: `sub_${++n}`, object: "subscription", customer: "cus_1", status: "active", metadata: { user_id: userId, plan: "premium" }, cancel_at: null, cancel_at_period_end: false, canceled_at: null, ended_at: null, items: { data: [{ price: { id: "price_p" }, current_period_start: start, current_period_end: end }] }, ...over } as Sub;
    subs.set(sub.id, sub);
    return sub;
  };
  /** One of Stripe's events, signed, to the route itself. */
  const event = async (type: string, object: unknown, when: string, previous?: object) => {
    const payload = JSON.stringify({ id: `evt_${++n}`, object: "event", type, created: seconds(when), livemode: false, data: { object, previous_attributes: previous } });
    const send = () => webhook.POST(new Request("https://app.test/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_x" }) } }));
    return { send, status: (await send()).status };
  };
  const bought = (sub: Sub, userId: string, when: string, over: Record<string, unknown> = {}) => event("checkout.session.completed", { id: "cs_1", object: "checkout.session", mode: "subscription", client_reference_id: userId, metadata: sub.metadata, payment_status: "paid", amount_total: 900, currency: "gbp", subscription: sub, ...over }, when);
  const invoice = (sub: Sub, over: Record<string, unknown> = {}) => ({ id: `in_${++n}`, object: "invoice", status: "paid", billing_reason: "subscription_cycle", amount_due: 900, created: sub.items.data[0]!.current_period_start, parent: { type: "subscription_details", subscription_details: { subscription: sub } }, lines: { data: [{ period: { start: sub.items.data[0]!.current_period_start, end: sub.items.data[0]!.current_period_end } }] }, ...over });
  /** A live plan of ours that renews at this moment, as the webhook left it. */
  const renewing = async (when: string, over: Record<string, unknown> = {}) => {
    const { id } = person();
    const sub = plan(id, when.replace(/^\d{4}/, (y) => String(Number(y) - 1)), over);
    sub.items.data[0]!.current_period_end = seconds(when);
    await store.upsertSubscription({ userId: id, plan: "premium", status: "active", customerId: "cus_1", subscriptionId: sub.id, renewsAt: new Date(when).toISOString(), lastEventAt: null });
    return { userId: id, sub };
  };
  const kept = async (userId: string) => (await store.eventsNamed(["plan_confirmation_emailed", "plan_confirmation_failed", "plan_notice_emailed", "plan_notice_failed"], userId)).map((e) => [e.name, e.props.notice, e.props.day, e.props.reason].filter(Boolean).join(" "));
  return { store, person, plan, event, bought, invoice, renewing, kept };
}

/** The Worker's clock, as worker.mjs has it, in front of the job's own route. */
const tick = clock.onTheHour({ fetch: (req) => job.POST(req) });
const hour = () => tick({}, {}, {});

for (const which of STORES)
  test.describe(which, () => {
    test("a plan's start is emailed once, and one that couldn't be is asked for again by Stripe, with the plan saved meanwhile", async () => {
      const w = world(which), { id, email } = w.person();
      const sub = w.plan(id, "2027-01-03T10:00:00Z");
      refuse = 1;
      const first = await w.bought(sub, id, "2027-01-03T10:00:00Z");
      expect(first.status).toBe(500);
      expect(await w.store.getSubscription(id)).toMatchObject({ plan: "premium", status: "active", subscriptionId: sub.id });
      expect(mail).toEqual([]);
      expect(await w.kept(id)).toEqual(["plan_confirmation_failed error"]);
      expect((await first.send()).status).toBe(200);
      expect((await first.send()).status).toBe(200);
      expect(mail.map((m) => [m.to, m.subject])).toEqual([[email, "Your Premium plan has started"]]);
      expect(mail[0]!.text).toContain("Your 14 days began on 3 January 2027, when you paid, and end at the end of 17 January 2027.");
      expect(await w.kept(id)).toEqual(["plan_confirmation_failed error", "plan_confirmation_emailed"]);
      // The renewal's invoice doesn't come with a first payment, so nothing says the plan has renewed.
      expect((await w.event("invoice.paid", w.invoice(sub, { billing_reason: "subscription_create" }), "2027-01-03T10:00:01Z")).status).toBe(200);
      expect(mail).toHaveLength(1);
    });

    test("a discount code is in the start's email, and one that goes three days late gives the days again", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2027-01-03T10:00:00Z");
      refuse = 1;
      const first = await at("2027-01-03T10:00:05Z", () => w.bought(sub, id, "2027-01-03T10:00:00Z", { amount_total: 450 }));
      expect(first.status).toBe(500);
      await at("2027-01-06T10:00:00Z", async () => expect((await first.send()).status).toBe(200));
      expect(mail[0]!.text).toContain("£4.50 on 3 January 2027, with your discount.");
      expect(mail[0]!.text).toContain("We sent this on 6 January 2027, so they run on to the end of 20 January 2027.");
    });

    test("ending a plan is said at once, once, and again after it was undone and ended again", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2027-01-03T10:00:00Z");
      const end = sub.items.data[0]!.current_period_end;
      Object.assign(sub, { cancel_at_period_end: true, cancel_at: end, canceled_at: seconds("2027-05-01T09:00:00Z") });
      const ended = await w.event("customer.subscription.updated", sub, "2027-05-01T09:00:00Z", { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
      expect(ended.status).toBe(200);
      expect(mail.map((m) => m.subject)).toEqual(["You’ve ended your Premium plan. It stops on 3 January 2028"]);
      expect(mail[0]!.text).not.toContain("You paid on");
      await ended.send();
      expect(mail).toHaveLength(1);

      Object.assign(sub, { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
      await w.event("customer.subscription.updated", sub, "2027-05-02T09:00:00Z", { cancel_at_period_end: true, cancel_at: end });
      expect(mail).toHaveLength(1);
      Object.assign(sub, { cancel_at_period_end: true, cancel_at: end, canceled_at: seconds("2027-05-03T09:00:00Z") });
      await w.event("customer.subscription.updated", sub, "2027-05-03T09:00:00Z", { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
      expect(mail).toHaveLength(2);

      // The day comes. They were told, so nothing more goes, and our row says it is over.
      Object.assign(sub, { status: "canceled", ended_at: end });
      await w.event("customer.subscription.deleted", sub, "2028-01-03T10:00:05Z");
      expect(mail).toHaveLength(2);
      expect((await w.store.getSubscription(id))!.status).toBe("canceled");
      expect(await w.kept(id)).toEqual(["plan_notice_emailed ended 2028-01-03", "plan_notice_emailed ended 2028-01-03"]);
    });

    test("somebody whose university pays from then on isn't told they go back to Free, and nor is somebody with another plan", async () => {
      const w = world(which);
      const ends = async (id: string, sub: ReturnType<typeof w.plan>, atOnce = false) => {
        mail = [];
        const end = sub.items.data[0]!.current_period_end, now = "2027-05-01T09:00:00Z";
        if (atOnce) await w.event("customer.subscription.deleted", Object.assign(sub, { status: "canceled", ended_at: seconds(now) }), now);
        else await w.event("customer.subscription.updated", Object.assign(sub, { cancel_at_period_end: true, cancel_at: end, canceled_at: seconds(now) }), now, { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
        expect(mail.map((m) => m.to)).toEqual([await w.store.emailFor(id)]);
        return mail[0]!.text;
      };
      const has = async (atOnce: boolean, licence?: string | null) => {
        const { id } = w.person(), sub = w.plan(id, "2027-01-03T10:00:00Z");
        await w.bought(sub, id, "2027-01-03T10:00:00Z");
        if (licence === undefined) return ends(id, sub, atOnce);
        // The in-memory store has no universities, so a plan set by hand stands in for one there.
        if (which === "memory") storeModule.setPlanForDevelopment(id, "institutional");
        else Object.assign(tables.get("profiles")!.find((p) => p.id === id)!, { institution_id: "uni", institutions: { licence_end: licence } });
        return ends(id, sub, atOnce);
      };
      for (const atOnce of [false, true]) {
        const said = await has(atOnce, null);
        expect(said).not.toMatch(/Free\b|isn’t public/);
        expect(said).toMatch(/your university’s licence covers your account/i);
        expect(await has(atOnce)).toContain(`${atOnce ? "Your account is back on" : "After that your account goes back to"} Free, so your page isn’t public.`);
      }
      // A licence that runs out before the plan does pays for nothing afterwards.
      if (which === "supabase") {
        expect(await has(false, "2027-12-31T00:00:00Z")).toContain("After that your account goes back to Free");
        expect(await has(false, "2028-07-31T00:00:00Z")).toContain("university’s licence");
      }
      // Two plans at once, and a founder ends one of them. The other still counts, and not once it is over too.
      const { id } = w.person(), first = w.plan(id, "2027-01-03T10:00:00Z"), second = w.plan(id, "2027-01-04T10:00:00Z", { metadata: { user_id: id, plan: "max" } });
      second.items.data[0]!.price.id = "price_m";
      for (const sub of [first, second]) await w.bought(sub, id, "2027-01-04T10:00:00Z");
      const left = await ends(id, first, true);
      expect(left).toContain("This doesn’t change your other plan, Max.");
      expect(left).not.toMatch(/Free\b|isn’t public/);
      expect(await ends(id, second, true)).toContain("Your account is back on Free, so your page isn’t public.");
    });

    test("an ending that couldn't be emailed answers 500, and Stripe's second try sends it, unless it was undone meanwhile", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2027-01-03T10:00:00Z"), end = sub.items.data[0]!.current_period_end;
      const set = { cancel_at_period_end: true, cancel_at: end, canceled_at: seconds("2027-01-05T09:00:00Z") };
      const before = { cancel_at_period_end: false, cancel_at: null, canceled_at: null };
      refuse = 1;
      const ended = await w.event("customer.subscription.updated", { ...sub, ...set }, "2027-01-05T09:00:00Z", before);
      expect(ended.status).toBe(500);
      Object.assign(sub, set);
      expect((await ended.send()).status).toBe(200);
      expect(mail).toHaveLength(1);
      // Two days after paying, so it says how to have the money back.
      expect(mail[0]!.text).toContain("You paid on 3 January 2027, so you can still get all of that back.");

      refuse = 1;
      const again = await w.event("customer.subscription.updated", { ...sub, canceled_at: seconds("2027-01-08T09:00:00Z") }, "2027-01-08T09:00:00Z", before);
      expect(again.status).toBe(500);
      Object.assign(sub, before);
      await w.event("customer.subscription.updated", sub, "2027-01-08T09:10:00Z", { cancel_at_period_end: true, cancel_at: end });
      expect((await again.send()).status).toBe(200);
      expect(mail).toHaveLength(1);
    });

    test("an ending that couldn't be emailed before the plan was stopped at once isn't told afterwards as if the plan went on", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2027-01-03T10:00:00Z"), end = sub.items.data[0]!.current_period_end;
      Object.assign(sub, { cancel_at_period_end: true, cancel_at: end, canceled_at: seconds("2027-01-05T09:00:00Z") });
      refuse = 1;
      const asked = await w.event("customer.subscription.updated", { ...sub }, "2027-01-05T09:00:00Z", { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
      expect(asked.status).toBe(500);
      // They write that they've changed their mind, so a founder stops it in Stripe and pays them back.
      Object.assign(sub, { status: "canceled", ended_at: seconds("2027-01-05T09:20:00Z"), cancellation_details: { reason: "cancellation_requested" } });
      await w.event("customer.subscription.deleted", sub, "2027-01-05T09:20:00Z");
      expect((await asked.send()).status).toBe(200);
      expect(mail.map((m) => m.subject)).toEqual(["You’ve ended your Premium plan. It stopped on 5 January 2027"]);
    });

    test("an email whose answer comes too late has gone, so the next try doesn't send it again; the same ending done twice is still told twice", async () => {
      const w = world(which);
      const { userId, sub } = await w.renewing("2028-01-20T10:00:00Z");
      slow = 4_500;
      await at("2028-01-08T09:00:00Z", hour);
      await at("2028-01-08T10:00:00Z", hour);
      await at("2028-01-08T11:00:00Z", hour);
      expect(mail).toHaveLength(1);
      expect(await w.kept(userId)).toEqual(["plan_notice_failed reminder 2028-01-20 timeout", "plan_notice_emailed reminder 2028-01-20"]);
      // Word for word the same email, for another ending: Resend has to be asked for both.
      const set = (canceled_at: string) => ({ ...sub, cancel_at_period_end: true, cancel_at: sub.items.data[0]!.current_period_end, canceled_at: seconds(canceled_at) });
      mail = [];
      for (const when of ["2028-01-09T09:00:00Z", "2028-01-09T09:05:00Z"]) await w.event("customer.subscription.updated", set(when), when, { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
      expect(mail).toHaveLength(2);
      expect(mail[0]).toEqual(mail[1]);
    });

    test("the same event twice at once, and the job twice at once, send one email each", async () => {
      const w = world(which), { id } = w.person();
      refuse = 1;
      const first = await w.bought(w.plan(id, "2027-01-03T10:00:00Z"), id, "2027-01-03T10:00:00Z");
      const [a, b] = await Promise.all([first.send(), first.send()]);
      // On the database both can step back from the claim, and Stripe then asks once more.
      if (a!.status === 500 || b!.status === 500) expect((await first.send()).status).toBe(200);
      expect(mail).toHaveLength(1);
      const { userId } = await w.renewing("2028-01-20T10:00:00Z");
      mail = [];
      await at("2028-01-08T09:00:00Z", () => Promise.all([hour(), hour()]));
      await at("2028-01-08T10:00:00Z", hour);
      expect(mail).toHaveLength(1);
      expect((await w.kept(userId)).filter((e) => e.startsWith("plan_notice_emailed"))).toEqual(["plan_notice_emailed reminder 2028-01-20"]);
    });

    test("a plan ended at once, by them or by a card that never paid, is told once", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2027-01-03T10:00:00Z");
      Object.assign(sub, { status: "canceled", ended_at: seconds("2027-03-05T12:00:00Z"), canceled_at: seconds("2027-03-05T12:00:00Z"), cancellation_details: { reason: "cancellation_requested" } });
      const over = await w.event("customer.subscription.deleted", sub, "2027-03-05T12:00:00Z");
      await over.send();
      expect(mail.map((m) => m.subject)).toEqual(["You’ve ended your Premium plan. It stopped on 5 March 2027"]);

      const other = w.person(), unpaid = w.plan(other.id, "2028-01-03T10:00:00Z");
      Object.assign(unpaid, { status: "canceled", ended_at: seconds("2028-01-24T12:00:00Z"), cancellation_details: { reason: "payment_failed" } });
      await w.event("customer.subscription.deleted", unpaid, "2028-01-24T12:00:00Z");
      expect(mail[1]!.subject).toBe("Your Premium plan has ended. It stopped on 24 January 2028");
      expect(mail[1]!.text).toContain("Your renewal payment didn’t go through");
    });

    test("a plan ended while its card is turned down says the payment may be tried again, and never offers back what wasn't paid", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2028-01-03T10:00:00Z", { status: "past_due", latest_invoice: "in_open" }), end = sub.items.data[0]!.current_period_end;
      bills.set("in_open", { id: "in_open", object: "invoice", status: "open", total: 900 });
      Object.assign(sub, { cancel_at_period_end: true, cancel_at: end, canceled_at: seconds("2028-01-05T09:00:00Z") });
      await w.event("customer.subscription.updated", sub, "2028-01-05T09:00:00Z", { cancel_at_period_end: false, cancel_at: null, canceled_at: null });
      expect(mail[0]!.text).toContain("Your last payment was turned down, and Stripe may try it again.");
      expect(mail[0]!.text).toContain("by the end of 17 January 2028 and say you’ve changed your mind.");
      // Then they write, and it is ended at once. The subscription no longer says that nothing was paid; its invoice does.
      Object.assign(sub, { status: "canceled", ended_at: seconds("2028-01-06T09:00:00Z"), cancellation_details: { reason: "cancellation_requested" } });
      await w.event("customer.subscription.deleted", sub, "2028-01-06T09:00:00Z");
      expect(mail[1]!.subject).toBe("You’ve ended your Premium plan. It stopped on 6 January 2028");
      expect(mail[1]!.text).not.toContain("You paid on");
      // One that was paid is offered back.
      const other = w.person(), paid = w.plan(other.id, "2028-01-03T10:00:00Z", { latest_invoice: "in_paid", status: "canceled", ended_at: seconds("2028-01-06T09:00:00Z") });
      bills.set("in_paid", { id: "in_paid", object: "invoice", status: "paid", total: 900 });
      await w.event("customer.subscription.deleted", paid, "2028-01-06T09:00:00Z");
      expect(mail[2]!.text).toContain("You paid on 3 January 2028, so you can still get all of that back.");
    });

    test("a renewal is told on the day, once, whether the card went through or not", async () => {
      const w = world(which), { id } = w.person();
      const sub = w.plan(id, "2028-01-03T10:00:00Z");
      const paid = await w.event("invoice.paid", w.invoice(sub, { amount_due: 400, total: 900 }), "2028-01-03T11:00:00Z");
      // £5 of it was credit on their account.
      expect(mail[0]!.text).toContain("The £5 that came from credit on your account comes back too.");
      await paid.send();
      expect(mail.map((m) => m.subject)).toEqual(["Your Premium plan has renewed. You can cancel it until 17 January 2028"]);
      // Next year the card is turned down, and goes through two days on.
      const later = w.plan(id, "2029-01-03T10:00:00Z", { id: sub.id, status: "past_due" });
      await w.event("invoice.payment_failed", w.invoice(later, { status: "open" }), "2029-01-03T11:00:00Z");
      await w.event("invoice.paid", w.invoice({ ...later, status: "active" }), "2029-01-05T11:00:00Z");
      expect(mail.map((m) => m.subject).slice(1)).toEqual(["Your Premium plan has renewed. You can cancel it until 17 January 2029"]);
      expect(mail[1]!.text).toContain("Your payment of £9 was turned down");
      // A change of plan's invoice isn't a renewal.
      await w.event("invoice.paid", w.invoice(later, { billing_reason: "subscription_update" }), "2029-02-01T11:00:00Z");
      expect(mail).toHaveLength(2);
    });

    test("the job sends each of the two reminders once, with what Stripe will take and what the last renewal was", async () => {
      const w = world(which);
      const { userId, sub } = await w.renewing("2028-01-20T10:00:00Z");
      next.set(sub.id, 1250);
      invoices.set(sub.id, [w.invoice(w.plan(userId, "2027-06-01T10:00:00Z"), { billing_reason: "subscription_update", amount_due: 300 }), { ...w.invoice(sub), lines: { data: [{ period: { start: seconds("2027-01-20T10:00:00Z"), end: 0 } }] } }]);
      await at("2027-12-15T08:00:00Z", hour);
      // Reminded already, so the next hour doesn't even ask Stripe.
      const before = asked.length;
      expect(before).toBeGreaterThan(0);
      await at("2027-12-15T09:00:00Z", hour);
      expect(asked).toHaveLength(before);
      expect(mail.map((m) => m.subject)).toEqual(["Your Premium plan renews on 20 January 2028 for £12.50"]);
      expect(mail[0]!.text).toContain("Your last renewal was £9, on 20 January 2027. This one is £3.50 more.");
      await at("2028-01-07T09:00:00Z", hour);
      await at("2028-01-10T09:00:00Z", hour);
      expect(mail).toHaveLength(2);
      expect(await w.kept(userId)).toEqual(["plan_notice_emailed early reminder 2028-01-20", "plan_notice_emailed reminder 2028-01-20"]);
    });

    test("the job sends in the days we promised, and one that couldn't go then goes late: a stopped job, or an ending taken back", async () => {
      const w = world(which);
      const { userId, sub } = await w.renewing("2028-01-20T10:00:00Z", { cancel_at_period_end: true, billing_cycle_anchor: seconds("2027-01-20T10:00:00Z") });
      for (const day of ["2027-12-12", "2028-01-08", "2028-01-14"]) await at(`${day}T09:00:00Z`, hour);
      expect(mail).toEqual([]);
      // Five days before, they undo it. The next hour tells them.
      sub.cancel_at_period_end = false;
      for (const h of ["10", "11"]) await at(`2028-01-15T${h}:00:00Z`, hour);
      expect(mail.map((m) => m.subject)).toEqual(["Your Premium plan renews on 20 January 2028 for £9"]);
      expect(await w.kept(userId)).toEqual(["plan_notice_emailed reminder 2028-01-20"]);
      // With the job running, each goes on the first of its days: 40 before, and 14.
      const other = await w.renewing("2028-05-20T10:00:00Z");
      mail = [];
      const went: number[] = [];
      for (let d = 42; d >= 0; d--) {
        const had: number = mail.length;
        await at(`${plusDays("2028-05-20", -d)}T09:00:00Z`, hour);
        if (mail.length > had) went.push(d);
      }
      expect(went).toEqual([40, 14]);
      expect(await w.kept(other.userId)).toEqual(["plan_notice_emailed early reminder 2028-05-20", "plan_notice_emailed reminder 2028-05-20"]);
      // Begun on a leap day, which only Stripe's own anchor still says.
      await w.renewing("2031-02-28T10:00:00Z", { billing_cycle_anchor: seconds("2028-02-29T10:00:00Z") });
      await at("2031-02-18T09:00:00Z", hour);
      expect(mail.at(-1)!.text).toContain("The renewal after that\n29 February 2032.");
    });

    // The first day of each, the last of its window, the last it can still go, and a day to either side; and where the calendar is odd.
    for (const [what, renews] of [["in winter", "2028-01-20T10:00:00Z"], ["across the leap day", "2028-03-10T10:00:00Z"], ["across the clocks going forward", "2027-04-05T10:00:00Z"], ["across the clocks going back", "2027-11-07T00:30:00Z"], ["late on a summer evening, which is the next day in London", "2027-07-20T23:30:00Z"]] as const)
      test(`the job's two windows, at both edges, ${what}`, async () => {
        const w = world(which);
        const day = londonDay(renews);
        for (const [daysBefore, sent] of [[41, 0], [40, 1], [30, 1], [15, 1], [14, 1], [7, 1], [1, 1], [0, 0]] as const)
          for (const hourOf of ["01:15", "22:45"]) {
            tables.set("subscriptions", []);
            storeModule.memorySnapshot()?.subscriptions.clear();
            mail = [];
            await w.renewing(renews);
            await at(`${plusDays(day, -daysBefore)}T${hourOf}:00Z`, async () => {
              // In summer 22:45 there is still the same day in London (23:45).
              expect(londonDay(new Date())).toBe(plusDays(day, -daysBefore));
              await hour();
            });
            expect(mail.length, `${daysBefore} days before, at ${hourOf}`).toBe(sent);
          }
      });

    test("nobody whose plan is ending, over or complimentary is reminded, and one Stripe doesn't know stops nobody else", async () => {
      const w = world(which);
      const when = "2028-01-20T10:00:00Z", end = seconds(when);
      await w.renewing(when, { cancel_at_period_end: true });
      await w.renewing(when, { cancel_at: end });
      await w.renewing(when, { status: "canceled" });
      const unknown = await w.renewing(when);
      subs.delete(unknown.sub.id);
      await w.renewing(when, { broken: true });
      await w.store.upsertSubscription({ userId: w.person().id, plan: "premium", status: "active", customerId: null, subscriptionId: `comp_${n}`, renewsAt: new Date(when).toISOString(), lastEventAt: null });
      const good = await w.renewing(when);
      await at("2028-01-08T09:00:00Z", hour);
      expect(mail.map((m) => m.to)).toEqual([await w.store.emailFor(good.userId)]);
      const run = (which === "supabase" ? tables.get("events")!.map((e) => ({ name: e.name, props: e.props })) : storeModule.memorySnapshot()!.events).filter((e) => e.name === "plan_reminders_ran").at(-1)!;
      expect(run.props).toMatchObject({ inWindow: 6, asked: 6, sent: 1, ending: 3, unknown: 1, failed: 1 });
    });

    test("Stripe's number for a plan nobody has an account for is kept for thirty days, for the refund, and then cleared", async () => {
      const w = world(which);
      const there = () => (which === "supabase" ? tables.get("events")! : storeModule.memorySnapshot()!.events).filter((e) => e.name === "paid_without_account").length;
      await at("2028-01-01T09:00:00Z", () => w.store.logEvent("paid_without_account", null, { plan: "premium", subscription: "sub_kept" }));
      const from = there();
      await at("2028-01-31T08:00:00Z", hour);
      expect(there()).toBe(from);
      await at("2028-01-31T10:00:00Z", hour);
      expect(there()).toBe(from - 1);
    });

    test("a run asks Stripe about 20 plans at most, and the next ones reach everybody", async () => {
      const w = world(which);
      for (let i = 0; i < 45; i++) await w.renewing("2028-01-20T10:00:00Z");
      await at("2028-01-08T09:00:00Z", hour);
      expect(asked.filter((a) => a.path.startsWith("subscriptions/"))).toHaveLength(20);
      expect(mail).toHaveLength(20);
      await at("2028-01-08T10:00:00Z", hour);
      await at("2028-01-08T11:00:00Z", hour);
      expect(new Set(mail.map((m) => m.to)).size).toBe(45);
      expect(mail).toHaveLength(45);
    });

    test("more plans that are ending than a run may ask about don't keep the one behind them waiting", async () => {
      const w = world(which);
      for (let i = 0; i < 50; i++) await w.renewing("2028-01-20T10:00:00Z", { cancel_at_period_end: true });
      const { userId } = await w.renewing("2028-01-20T11:00:00Z");
      for (let h = 0; h < 6; h++) await at(`2028-01-08T0${h}:00:00Z`, hour);
      expect(mail.map((m) => m.to)).toEqual([await w.store.emailFor(userId)]);
    });

    test("a reminder that couldn't be sent goes the next hour", async () => {
      const w = world(which);
      const { userId } = await w.renewing("2028-01-20T10:00:00Z");
      refuse = 1;
      await at("2028-01-08T09:00:00Z", hour);
      expect(mail).toEqual([]);
      await at("2028-01-08T10:00:00Z", hour);
      expect(mail).toHaveLength(1);
      expect(await w.kept(userId)).toEqual(["plan_notice_failed reminder 2028-01-20 error", "plan_notice_emailed reminder 2028-01-20"]);
    });
  });

test.describe("The clock", () => {
  test("a stranger can't start the job, whatever they send", async () => {
    await hour();
    const tries = [undefined, "", "undefined", "null", crypto.randomUUID()];
    for (const said of tries) {
      const res = await job.POST(new Request(`https://${APP_HOST}/api/plan-reminders`, { method: "POST", headers: said === undefined ? {} : { [clock.CLOCK_HEADER]: said } }));
      expect([res.status, await res.text()], String(said)).toEqual([404, "Not found"]);
    }
    expect(job.GET().status).toBe(404);
  });

  test("the call goes to the server in the same Worker, and a run that fails shows as failed", async () => {
    const got: { req: Request; env: unknown; ctx: unknown }[] = [];
    const env = { a: 1 }, ctx = { b: 2 };
    await clock.onTheHour({ fetch: (req, e, c) => (got.push({ req, env: e, ctx: c }), new Response("ok")) })({}, env, ctx);
    expect(got).toHaveLength(1);
    expect([got[0]!.req.method, got[0]!.req.url, got[0]!.env, got[0]!.ctx]).toEqual(["POST", `https://${APP_HOST}/api/plan-reminders`, env, ctx]);
    await expect(clock.onTheHour({ fetch: () => new Response("no", { status: 500 }) })({}, env, ctx)).rejects.toThrow("500");
    // No server and no network of its own: the whole of what it may ask is the site handed to it.
    expect(readFileSync("lib/clock.ts", "utf8")).not.toMatch(/console\.|fetch\((?!req)(?!\s*new Request)/);
  });

  test("the live Worker has it every hour beside the door, and the preview doesn't", () => {
    const { config } = ts.parseConfigFileTextToJson("wrangler.jsonc", readFileSync("wrangler.jsonc", "utf8")) as { config: { main: string; triggers: { crons: string[] }; env: { preview: { triggers: { crons: string[] } } } } };
    expect(config.main).toBe("worker.mjs");
    expect(config.triggers.crons).toHaveLength(1);
    expect(config.triggers.crons[0]).toMatch(/^\d+ \* \* \* \*$/);
    expect(config.env.preview.triggers.crons).toEqual([]);
    expect(readFileSync("worker.mjs", "utf8")).toContain("{ fetch: door(site, () => caches.default), scheduled: onTheHour(site) }");
  });

  test("without Stripe's keys the job does nothing", async () => {
    delete process.env.STRIPE_SECRET_KEY;
    await world("memory").renewing("2028-01-20T10:00:00Z");
    await at("2028-01-08T09:00:00Z", hour);
    expect([asked, mail]).toEqual([[], []]);
  });
});

test.describe("What goes to Stripe", () => {
  const press = async (plan: "premium" | "max", ticked = true) => {
    const form = new FormData();
    if (ticked) form.set("startNow", "on");
    const e = (await billing.startCheckout(plan, form).then(() => null, (e: unknown) => e)) as { digest?: string } | null;
    // Next's redirect: "NEXT_REDIRECT;push;<address>;307;".
    return e?.digest?.split(";").slice(2, -2).join(";");
  };
  const made = () => asked.filter((a) => a.path === "checkout/sessions").map((a) => a.form);
  const buyer = () => {
    const w = world("memory"), who = w.person();
    jar.set("exhbt_dev_user", who.email);
    return { ...w, ...who };
  };

  test("section 257: the last button means paying, with the price and the renewal beside it, for each plan", async () => {
    for (const plan of ["premium", "max"] as const) {
      const { store, id } = buyer();
      asked = [];
      pages.clear();
      expect(await press(plan)).toBe("https://checkout.stripe.test/pay");
      expect(made()).toHaveLength(1);
      expect(made()[0]).toMatchObject({ mode: "subscription", submit_type: "pay", "custom_text[submit][message]": paySentence(plan), "metadata[user_id]": id, allow_promotion_codes: "true" });
      const [said] = await store.eventsNamed(["start_now_requested"], id);
      expect(said!.props).toEqual({ plan, price: plan === "max" ? "£20 a year" : "£9 a year", terms: LEGAL_UPDATED.terms, facts: PLAN_FACTS_UPDATED });
    }
  });

  test("if Stripe refuses the button's word, the same order goes once more without it", async () => {
    buyer();
    checkoutRefuses = (form) => (form.submit_type ? { type: "invalid_request_error", param: "submit_type", message: "Invalid submit_type" } : null);
    expect(await press("premium")).toBe("https://checkout.stripe.test/pay");
    const [first, second, ...rest] = made();
    expect(rest).toEqual([]);
    const { submit_type, ...others } = first!;
    expect(submit_type).toBe("pay");
    expect(second).toEqual(others);
  });

  test("a customer Stripe doesn't know, from its test mode or deleted in its dashboard, pays as a new one", async () => {
    const w = buyer();
    await w.store.upsertSubscription({ userId: w.id, plan: "premium", status: "canceled", customerId: "cus_test", subscriptionId: "sub_old", renewsAt: null, lastEventAt: null });
    const unknown = { type: "invalid_request_error", code: "resource_missing", param: "customer", message: "No such customer: 'cus_test'; a similar object exists in test mode, but a live mode key was used to make this request." };
    checkoutRefuses = (form) => (form.customer ? unknown : null);
    expect(await press("max")).toBe("https://checkout.stripe.test/pay");
    const { customer, ...others } = made()[0]!;
    expect(customer).toBe("cus_test");
    expect(made().slice(1)).toEqual([{ ...others, customer_email: w.email }]);

    // The word for the button refused as well: each is put right once.
    asked = [];
    pages.clear();
    checkoutRefuses = (form) => (form.customer ? unknown : form.submit_type ? { type: "invalid_request_error", param: "submit_type", message: "Invalid submit_type" } : null);
    expect(await press("max")).toBe("https://checkout.stripe.test/pay");
    const { submit_type, ...plain } = others;
    expect(submit_type).toBe("pay");
    expect(made().slice(2)).toEqual([{ ...plain, customer_email: w.email }]);

    // Anything else Stripe says about a customer is said, not tried again.
    asked = [];
    pages.clear();
    checkoutRefuses = () => ({ type: "invalid_request_error", param: "customer", message: "The customer can't be billed" });
    expect(await press("max")).toContain("status=error");
    expect(made()).toHaveLength(1);
  });

  test("any other refusal isn't tried again, and is said on Billing", async () => {
    buyer();
    checkoutRefuses = () => ({ type: "invalid_request_error", param: "line_items", message: "No such price" });
    expect(await press("premium")).toContain("/account/billing?status=error&reason=No%20such%20price");
    expect(made()).toHaveLength(1);
  });

  test("one payment page at a time: the same order goes back to the page that's open, and another order closes it first", async () => {
    const { store, id } = buyer();
    expect(await press("premium")).toBe(payAt("cs_1"));
    expect(await press("premium"), "the same page, from another tab or a second press").toBe(payAt("cs_1"));
    expect(made()).toHaveLength(1);
    expect(await store.eventsNamed(["start_now_requested"], id), "each time they asked is on record").toHaveLength(2);
    expect((await store.eventsNamed(["checkout_opened"], id)).map((e) => e.props)).toEqual([{ plan: "premium", price: "price_p", facts: PLAN_FACTS_UPDATED, session: "cs_1" }]);

    expect(await press("max")).toBe(payAt("cs_2"));
    expect([...pages.values()].map((p) => p.status)).toEqual(["expired", "open"]);
    // And back to the first plan: a new page, because the first is closed.
    expect(await press("premium")).toBe(payAt("cs_3"));
    expect([...pages.values()].map((p) => p.status)).toEqual(["expired", "expired", "open"]);
  });

  test("somebody who has just paid isn't asked again while Stripe's word is on its way, even if they paid as we closed the page", async () => {
    buyer();
    await press("premium");
    Object.assign(pages.get("cs_1")!, { status: "complete", subscription: { id: "sub_1", object: "subscription", status: "active" } });
    expect(await press("premium")).toBe("/account/billing?status=success");
    expect(await press("max")).toBe("/account/billing?status=success");
    expect(made()).toHaveLength(1);

    Object.assign(pages.get("cs_1")!, { status: "open" });
    closing = (id) => void Object.assign(pages.get(id)!, { status: "complete" });
    expect(await press("max")).toBe("/account/billing?status=success");
    expect(made()).toHaveLength(1);
  });

  test("a page that is about to close by itself, or was made for other words, gives way to a new one; so does a plan that has ended", async () => {
    const { store, id } = buyer();
    await press("premium");
    pages.get("cs_1")!.expires_at = Math.floor(Date.now() / 1000) + 20 * 60;
    expect(await press("premium")).toBe(payAt("cs_2"));
    expect(pages.get("cs_1")!.status).toBe("expired");

    // The facts beside its button were written before today's.
    await store.logEvent("checkout_opened", id, { plan: "premium", price: "price_p", facts: "2026-01-01", session: "cs_2" });
    expect(await press("premium")).toBe(payAt("cs_3"));
    expect(pages.get("cs_2")!.status).toBe("expired");

    // Bought, changed their mind, refunded, and wants it after all.
    Object.assign(pages.get("cs_3")!, { status: "complete", subscription: { id: "sub_1", object: "subscription", status: "canceled" } });
    expect(await press("premium")).toBe(payAt("cs_4"));
  });

  test("a page that can't be looked at never stops anybody paying, and after a day it isn't looked for", async () => {
    buyer();
    await press("premium");
    pages.clear();
    expect(await press("premium"), "one from the test keys, once the live ones are in").toBe(payAt("cs_1"));
    expect(made()).toHaveLength(2);

    const away = { ...storeModule.getStore(), eventsNamed: async () => Promise.reject(new Error("the database is away")) };
    expect(await payment.paymentPageOpen(away, "somebody", { plan: "premium", price: "price_p" }), "a database that doesn't answer").toBeNull();

    const looks = () => asked.filter((a) => a.path.startsWith("checkout/sessions/")).length, before = looks();
    const real = Date.now;
    Date.now = () => real() + 25 * 3_600_000;
    try {
      expect(await press("premium")).toBe(payAt("cs_2"));
    } finally {
      Date.now = real;
    }
    expect(looks()).toBe(before);
  });

  test("without the tick nothing goes, and logged out or already paying neither: each comes back where it can be put right", async () => {
    const w = buyer();
    expect(await press("max", false)).toBe("/account/billing/order?plan=max&status=agree#start-now");
    // From Premium to Max is an order of its own (e2e/plan-move-sending.spec.ts).
    await w.store.upsertSubscription({ userId: w.id, plan: "max", status: "active", customerId: "cus_1", subscriptionId: "sub_has", renewsAt: null, lastEventAt: null });
    for (const plan of ["premium", "max"] as const) expect(await press(plan)).toBe("/account/billing?status=already");
    jar.clear();
    expect(await press("max")).toBe(`/login?next=${encodeURIComponent("/account/billing/order?plan=max")}`);
    expect(asked).toEqual([]);
  });
});

test("an email is finished even if whoever asked has hung up: Stripe stops waiting, and Cloudflare then cuts the request off", async () => {
  const context = Symbol.for("__cloudflare-context__"), held: Promise<unknown>[] = [], was = (globalThis as Record<symbol, unknown>)[context];
  (globalThis as Record<symbol, unknown>)[context] = { ctx: { waitUntil: (work: Promise<unknown>) => void held.push(work) } };
  try {
    const w = world("memory"), { id } = w.person();
    slow = 300;
    const answer = w.bought(w.plan(id, "2027-01-03T10:00:00Z"), id, "2027-01-03T10:00:00Z");
    await expect.poll(() => mail.length).toBe(1);
    // It is Cloudflare's to finish from before the claim, or a claim could stay for an email that never went.
    expect(held).toHaveLength(1);
    expect(await Promise.race([held[0], "still going"])).toBe("still going");
    await answer;
    expect(await held[0]).toBe("sent");
  } finally {
    (globalThis as Record<symbol, unknown>)[context] = was;
  }
});

test("Stripe's event about a plan whose account has gone sends nothing, and isn't asked for again", async () => {
  const w = world("supabase"), { id } = w.person();
  const sub = w.plan(id, "2027-01-03T10:00:00Z");
  tables.set("profiles", tables.get("profiles")!.filter((p) => p.id !== id));
  Object.assign(sub, { status: "canceled", ended_at: seconds("2027-06-10T12:00:00Z") });
  expect((await w.event("customer.subscription.deleted", sub, "2027-06-10T12:00:00Z")).status).toBe(200);
  expect(mail).toEqual([]);
});

test("deleting an account that pays ends the plan and says so while there is an address", async () => {
  const w = world("memory"), { id, email } = w.person();
  jar.set("exhbt_dev_user", email);
  const sub = w.plan(id, "2027-01-03T10:00:00Z");
  await w.bought(sub, id, "2027-01-03T10:00:00Z");
  mail = [];
  const gone = () => account.POST(new NextRequest("https://app.test/api/account/delete", { method: "POST", body: new URLSearchParams({ confirm: "yes" }), headers: { accept: "application/json" } }));
  // The first try fails, and it is tried again before the address goes.
  refuse = 1;
  await at("2027-06-10T12:00:00Z", async () => expect(await (await gone()).json()).toEqual({ deleted: true, to: "/?deleted=1" }));
  expect(mail.map((m) => [m.to, m.subject])).toEqual([[email, "You’ve ended your Premium plan. It stopped on 10 June 2027"]]);
  expect(mail[0]!.text).toContain("You deleted your account, which ended your plan. Nothing more will be taken.");
  expect(mail[0]!.text).not.toContain("You paid on");
  expect(subs.get(sub.id)!.status).toBe("canceled");
  // What stays: that it was sent, about which plan and day, and when, with nobody's name on it.
  const left = storeModule.memorySnapshot()!.events.filter((e) => e.name === "plan_notice_emailed" && e.props.day === "2027-06-10");
  expect(left).toHaveLength(1);
  expect(left[0]).toMatchObject({ userId: null, props: { notice: "ended", plan: "premium" } });
  expect(JSON.stringify(left)).not.toMatch(/sub_|sam-/);
});

test("deleting an account goes on when the email can't be sent", async () => {
  const w = world("memory"), { id, email } = w.person();
  jar.set("exhbt_dev_user", email);
  await w.bought(w.plan(id, "2027-01-03T10:00:00Z"), id, "2027-01-03T10:00:00Z");
  refuse = 9;
  const res = await account.POST(new NextRequest("https://app.test/api/account/delete", { method: "POST", body: new URLSearchParams({ confirm: "yes" }), headers: { accept: "application/json" } }));
  expect(await res.json()).toMatchObject({ deleted: true });
  expect(refuse).toBe(7);
  expect(await w.store.getSubscription(id)).toBeNull();
});

test("deleting an account in the first 14 days says how to have the money back, and not when none came", async () => {
  for (const [status, offered] of [["paid", true], ["open", false]] as const) {
    const w = world("memory"), { id, email } = w.person();
    jar.set("exhbt_dev_user", email);
    const sub = w.plan(id, "2027-01-03T10:00:00Z", { latest_invoice: `in_${status}_gone` });
    bills.set(`in_${status}_gone`, { id: `in_${status}_gone`, object: "invoice", status, total: 900 });
    await w.bought(sub, id, "2027-01-03T10:00:00Z");
    mail = [];
    await at("2027-01-09T12:00:00Z", async () => {
      const res = await account.POST(new NextRequest("https://app.test/api/account/delete", { method: "POST", body: new URLSearchParams({ confirm: "yes" }), headers: { accept: "application/json" } }));
      expect(await res.json()).toEqual({ deleted: true, to: "/?deleted=1" });
    });
    expect(mail).toHaveLength(1);
    expect(mail[0]!.text.includes(`You paid on 3 January 2027, so you can still get all of that back. Email ${CONTACT_EMAIL} by the end of 17 January 2027`), status).toBe(offered);
  }
});

test.describe("Paying for an account that is being deleted, or has been", () => {
  /** Somebody with a payment page open in another tab. */
  const payer = async () => {
    const w = world("memory"), who = w.person();
    jar.set("exhbt_dev_user", who.email);
    const form = new FormData();
    form.set("startNow", "on");
    await billing.startCheckout("premium", form).catch(() => null);
    expect([...pages.values()].map((p) => p.status)).toEqual(["open"]);
    return { ...w, ...who };
  };
  const gone = async () => (await account.POST(new NextRequest("https://app.test/api/account/delete", { method: "POST", body: new URLSearchParams({ confirm: "yes" }), headers: { accept: "application/json" } }))).json();
  const cancels = () => asked.filter((a) => a.method === "DELETE").map((a) => a.path.replace("subscriptions/", ""));
  /** What the founders are left with. */
  const left = () => (tables.get("events") ?? []).filter((e) => e.name === "paid_without_account").map((e) => [e.user_id, (e.props as Record<string, unknown>).subscription]);

  test("the page is closed before anything is wiped, so nobody can pay on it afterwards", async () => {
    const { store, id } = await payer();
    let wiped: boolean | null = null;
    closing = () => void (wiped = !storeModule.memorySnapshot()!.events.some((e) => e.userId === id));
    expect(await gone()).toEqual({ deleted: true, to: "/?deleted=1" });
    expect(pages.get("cs_1")!.status).toBe("expired");
    expect(wiped).toBe(false);
    expect(await store.eventsNamed(["checkout_opened"], id)).toEqual([]);
  });

  test("Stripe not answering about the page doesn't stop the deletion, and the log says so", async () => {
    await payer();
    closing = () => {
      throw new Error("Stripe is away");
    };
    const said: string[] = [], real = console.error;
    console.error = (...of) => void said.push(of.join(" "));
    try {
      expect(await gone()).toEqual({ deleted: true, to: "/?deleted=1" });
    } finally {
      console.error = real;
    }
    expect(said.filter((s) => s.includes("payment page"))).toHaveLength(1);
    expect(asked.filter((a) => a.path.endsWith("/expire")), "asked once, not again and again while they wait").toHaveLength(1);
  });

  test("somebody who paid a moment ago has that plan ended with the account, and is told how to have the money back", async () => {
    const { id, email, plan } = await payer();
    const now = new Date().toISOString(), sub = plan(id, now, { latest_invoice: "in_now" });
    bills.set("in_now", { id: "in_now", object: "invoice", status: "paid", total: 900 });
    Object.assign(pages.get("cs_1")!, { status: "complete", subscription: sub });
    expect(await gone()).toEqual({ deleted: true, to: "/?deleted=1" });
    expect(cancels()).toEqual([sub.id]);
    expect(mail.map((m) => m.to)).toEqual([email]);
    expect(mail[0]!.text).toContain("so you can still get all of that back.");
  });

  test("a payment that arrives for an account that has gone is ended at once, once, with a line for the founders and no name in it", async () => {
    const w = world("supabase"), { id, email } = w.person();
    const sub = w.plan(id, "2027-01-03T10:00:00Z");
    tables.set("profiles", tables.get("profiles")!.filter((p) => p.id !== id));
    tables.set("events", []);
    const [a, b] = [await w.bought(sub, id, "2027-01-03T10:00:00Z"), await w.event("invoice.paid", w.invoice({ ...sub, status: "active" }, { billing_reason: "subscription_create" }), "2027-01-03T10:00:01Z")];
    expect([a.status, b.status, (await a.send()).status]).toEqual([200, 200, 200]);
    expect(subs.get(sub.id)!.status).toBe("canceled");
    expect(left()).toEqual([[null, sub.id]]);
    expect(JSON.stringify(tables.get("events"))).not.toContain(email);
    expect(mail).toEqual([]);
    // Stripe's word that it has ended, which it now sends, changes nothing.
    expect((await w.event("customer.subscription.deleted", sub, "2027-01-03T10:00:02Z")).status).toBe(200);
    expect(left()).toHaveLength(1);
  });

  test("one that Stripe wouldn't end is tried again, and only the database's own word that the account has gone ends anything", async () => {
    const w = world("supabase"), { id } = w.person();
    const sub = w.plan(id, "2027-01-03T10:00:00Z", { broken: true });
    tables.set("events", []);
    // The account is there, and the database fails: nobody's plan is touched.
    lacking.add("subscriptions.renews_at");
    const paid = await w.bought({ ...sub, broken: undefined } as typeof sub, id, "2027-01-03T10:00:00Z");
    lacking.clear();
    expect([paid.status, cancels(), left()]).toEqual([500, [], []]);

    tables.set("profiles", tables.get("profiles")!.filter((p) => p.id !== id));
    expect((await paid.send()).status).toBe(500);
    expect(left()).toEqual([]);
    sub.broken = false;
    expect((await paid.send()).status).toBe(200);
    expect(subs.get(sub.id)!.status).toBe("canceled");
    expect(left()).toEqual([[null, sub.id]]);
  });
});
