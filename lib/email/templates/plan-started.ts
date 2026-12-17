/**
 * "Your <plan> plan has started" email: the confirmation of a new paid plan that reg 16 of the Consumer Contracts
 * Regulations 2013 asks for, on a durable medium and before the service starts. The Stripe webhook sends it once per
 * subscription, when Checkout completes, and never for a renewal (lib/plan-confirmation.ts). Its words
 * agree with Billing's above the plan buttons and with the terms' "Paid plans" and "Cancelling and refunds"
 * (app/(marketing)/legal/[doc]/page.tsx). Table layout and inline styles, as the other emails here: one button, a line
 * saying why it came, and a Privacy link. It is not a list, so it has no unsubscribe.
 */
import { BILLING_PERIODS, PLAN_NAMES, priceEach } from "@/lib/entitlements";
import { CONTACT_EMAIL } from "@/lib/business";
import { CHANGE_OF_MIND_DAYS } from "@/lib/legal";

const C = { ink: "#0e0f12", ink2: "#3e4044", sky: "#f6f7f8", mint: "#4fe9b4" };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

export function planStartedEmail(opts: {
  plan: "premium" | "max";
  /** When the period paid for ends and the plan renews (ISO), as the webhook stores it. Without it the date is left out. */
  renewsAt: string | null;
  /** Billing, where the plan is cancelled. Absolute. */
  billingUrl: string;
  /** The terms, at their "Cancelling and refunds" section. Absolute. */
  termsUrl: string;
  privacyUrl: string;
  /** Absolute URL of public/brand/exhbt-mark.png. Without it the header is the wordmark alone. */
  logoUrl?: string;
}): { subject: string; html: string; text: string } {
  const { plan, renewsAt, billingUrl, termsUrl, privacyUrl, logoUrl } = opts;
  const name = PLAN_NAMES[plan];
  const period = BILLING_PERIODS[plan];
  const next = renewsAt && !Number.isNaN(Date.parse(renewsAt)) ? dateFormat.format(new Date(renewsAt)) : null;
  const c = {
    subject: `Your ${name} plan has started`,
    preheader: "What you've bought, how to cancel, and how to get a refund if you change your mind.",
    heading: `Your ${name} plan has started`,
    price: `${name} is ${priceEach(plan)}, paid through Stripe. Your plan is on now.`,
    renews: `It renews automatically every ${period} until you cancel.${next ? ` The next renewal is on ${next}.` : ""}`,
    cancel: `You can cancel at any time from Billing. Your plan stays on until the end of the period you've paid for, and then your account goes back to ${PLAN_NAMES.free}.`,
    button: "Open Billing",
    refund:
      `If you change your mind, tell us within ${CHANGE_OF_MIND_DAYS} days of this first payment and we'll refund what you paid in full.` +
      (period === "year"
        ? ` The same goes each time it renews: tell us within ${CHANGE_OF_MIND_DAYS} days of the renewal and we'll refund the renewal in full.`
        : ""),
    // "Changed your mind", not "cancel": cancelling from Billing stops the renewal and refunds nothing.
    ask: "Any message that says clearly you've changed your mind will do.",
    reason: "You're getting this because you started a paid plan on Exhbt. Keep it as your record of what you bought.",
  };
  const p = (s: string, size = 16) =>
    `<tr><td style="padding:12px 32px 0;font:400 ${size}px/1.55 Arial,sans-serif;color:${C.ink2}">${s}</td></tr>`;
  const a = (href: string, label: string) => `<a href="${esc(href)}" style="color:${C.ink}">${esc(label)}</a>`;

  const html = `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.sky}">
<div style="display:none;max-height:0;overflow:hidden">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.sky}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 32px 0;font:800 22px/1 Arial,sans-serif;color:${C.ink};letter-spacing:-0.5px">
${logoUrl ? `<img src="${esc(logoUrl)}" width="24" height="24" alt="" style="display:inline-block;vertical-align:middle;margin-right:7px;border:0">` : ""}<span style="vertical-align:middle;letter-spacing:-1px">exhbt</span></td></tr>
<tr><td style="padding:24px 32px 0;font:800 28px/1.15 Arial,sans-serif;color:${C.ink};letter-spacing:-0.8px">${esc(c.heading)}</td></tr>
${p(`${esc(c.price)} ${esc(c.renews)}`)}
${p(esc(c.cancel))}
<tr><td style="padding:24px 32px 0"><a href="${esc(billingUrl)}" style="display:inline-block;padding:14px 26px;border-radius:999px;font:700 16px/1 Arial,sans-serif;text-decoration:none;background:${C.mint};color:${C.ink};border:1.5px solid ${C.mint}">${esc(c.button)}</a></td></tr>
${p(`${esc(c.refund)} To ask, email ${a(`mailto:${CONTACT_EMAIL}`, CONTACT_EMAIL)}. ${esc(c.ask)}`)}
${p(`The ${a(termsUrl, "terms")} say how cancelling and refunds work, and the ${a(privacyUrl, "privacy policy")} says how we use your data.`, 14)}
<tr><td style="height:32px"></td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:20px 32px;font:400 12px/1.6 Arial,sans-serif;color:${C.ink2}">
${esc(c.reason)} <a href="${esc(privacyUrl)}" style="color:${C.ink2}">Privacy</a>
</td></tr></table>
</td></tr></table>
</body></html>`;

  const text = [
    c.heading,
    "",
    `${c.price} ${c.renews}`,
    "",
    c.cancel,
    `Billing: ${billingUrl}`,
    "",
    `${c.refund} To ask, email ${CONTACT_EMAIL}. ${c.ask}`,
    "",
    `The terms say how cancelling and refunds work: ${termsUrl}`,
    `The privacy policy says how we use your data: ${privacyUrl}`,
    "",
    c.reason,
  ].join("\n");

  return { subject: c.subject, html, text };
}
