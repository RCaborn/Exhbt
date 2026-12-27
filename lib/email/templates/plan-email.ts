/**
 * The look of every email about a paid plan (decision 0066): a heading, plain lines, facts by name, headed parts, one button
 * and a line saying why it came. Table layout and inline styles, as the other emails here. The HTML and the text are made from
 * the same parts, so they say the same. None of them is a list, so none has an unsubscribe.
 */
import { CONTACT_EMAIL } from "@/lib/business";
import { BILLING_ADDRESS, type Detail, type Fact } from "@/lib/plan-facts";

export type PlanEmail = { subject: string; html: string; text: string };
/** Absolute addresses on the site the email comes from. */
export type PlanEmailLinks = { billingUrl: string; termsUrl: string; privacyUrl: string; logoUrl?: string };

export type EmailPart =
  | { is: "p"; said: string }
  | { is: "title"; said: string }
  | { is: "facts"; facts: readonly Fact[] }
  | { is: "details"; details: readonly Detail[] }
  | { is: "button"; label: string; href: string };

const C = { ink: "#0e0f12", ink2: "#3e4044", sky: "#f6f7f8", line: "#e3e6e8", mint: "#4fe9b4" };
const FONT = "Arial,sans-serif";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (href: string, label: string) => `<a href="${esc(href)}" style="color:${C.ink}">${esc(label)}</a>`;
const row = (style: string, inside: string) => `<tr><td style="${style}">${inside}</td></tr>`;

/** `alone`: the email says its one thing and nothing else, so the line about the terms and the privacy policy stays out (s.266(3)(b)). */
export function planEmail(o: { subject: string; preheader: string; heading: string; parts: readonly EmailPart[]; links: PlanEmailLinks; reason: string; alone?: boolean }): PlanEmail {
  const { billingUrl, termsUrl, privacyUrl, logoUrl } = o.links;
  /** Our address and Billing's can be pressed wherever a sentence says them. */
  const said = (s: string) => esc(s).replaceAll(CONTACT_EMAIL, link(`mailto:${CONTACT_EMAIL}`, CONTACT_EMAIL)).replaceAll(BILLING_ADDRESS, link(billingUrl, BILLING_ADDRESS));
  const p = (inside: string, size = 16, top = 12) => row(`padding:${top}px 32px 0;font:400 ${size}px/1.55 ${FONT};color:${C.ink2}`, inside);
  const name = (s: string, top = 18) => row(`padding:${top}px 32px 0;font:700 15px/1.4 ${FONT};color:${C.ink}`, esc(s));

  const html = o.parts.map((part) => {
    switch (part.is) {
      case "p":
        return p(said(part.said));
      case "title":
        return row(`padding:32px 32px 0;font:800 20px/1.25 ${FONT};color:${C.ink};letter-spacing:-0.3px`, esc(part.said));
      case "facts":
        return part.facts.map((f) => name(f.name) + p(said(f.said), 15, 2)).join("\n");
      case "details":
        return part.details.map((d) => name(d.name) + (d.list ? p(d.said.map((s) => `&bull; ${said(s)}`).join("<br>"), 15, 2) : d.said.map((s, i) => p(said(s), 15, i ? 8 : 2)).join(""))).join("\n");
      case "button":
        return row("padding:24px 32px 0", `<a href="${esc(part.href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;font:700 16px/1 ${FONT};text-decoration:none;background:${C.mint};color:${C.ink};border:1.5px solid ${C.mint}">${esc(part.label)}</a>`);
    }
  });

  const text = o.parts.map((part) => {
    switch (part.is) {
      case "p":
        return part.said;
      case "title":
        return part.said.toUpperCase();
      case "facts":
        return part.facts.map((f) => `${f.name}\n${f.said}`).join("\n\n");
      case "details":
        return part.details.map((d) => `${d.name}\n${d.said.map((s) => (d.list ? `- ${s}` : s)).join("\n")}`).join("\n\n");
      case "button":
        return `${part.label}: ${part.href.replace(/^mailto:/, "").replace(/\?.*$/, (q) => (part.href.startsWith("mailto:") ? "" : q))}`;
    }
  });

  return {
    subject: o.subject,
    html: `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(o.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.sky}">
<div style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.sky}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 32px 0;font:800 22px/1 ${FONT};color:${C.ink};letter-spacing:-0.5px">
${logoUrl ? `<img src="${esc(logoUrl)}" width="24" height="24" alt="" style="display:inline-block;vertical-align:middle;margin-right:7px;border:0">` : ""}<span style="vertical-align:middle;letter-spacing:-1px">exhbt</span></td></tr>
<tr><td style="padding:24px 32px 0;font:800 28px/1.15 ${FONT};color:${C.ink};letter-spacing:-0.8px">${esc(o.heading)}</td></tr>
${html.join("\n")}
${o.alone ? "" : p(`The ${link(termsUrl, "terms")} say how cancelling and refunds work, and the ${link(privacyUrl, "privacy policy")} says how we use your data.`, 14, 24)}
<tr><td style="height:32px"></td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:20px 32px;font:400 12px/1.6 ${FONT};color:${C.ink2}">
${esc(o.reason)} <a href="${esc(privacyUrl)}" style="color:${C.ink2}">Privacy</a>
</td></tr></table>
</td></tr></table>
</body></html>`,
    text: [
      o.heading,
      ...text,
      ...(o.alone ? [] : [`The terms say how cancelling and refunds work: ${termsUrl}\nThe privacy policy says how we use your data: ${privacyUrl}`]),
      o.reason,
    ].join("\n\n"),
  };
}
