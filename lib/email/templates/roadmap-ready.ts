import type { Project, Roadmap } from "@/lib/ai/schemas";
import { emailLinkHref } from "@/lib/auth-links";
import { isPhase2Enabled } from "@/lib/site";
import { carry, senderIn } from "@/lib/with";

/**
 * "Your roadmap is ready" email. Table layout and inline styles because email clients
 * ignore most CSS. Colours are the brand kit's (docs/brand.md) as plain hex. The keys keep their old names.
 */

const C = {
  ink: "#0e0f12",
  ink2: "#3e4044",
  sky: "#f6f7f8",
  blue: "#4fe9b4",
  edge: "#4fe9b4",
  rule: "#e5e6e8",
  green: "#4fe9b4",
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A link with its `next` changed and nothing else: the same token, the same type, the same `via`. */
function withNext(link: string, next: string): string {
  const url = new URL(link);
  url.searchParams.set("next", next);
  return url.href;
}

export function roadmapReadyEmail(opts: {
  roadmap: Roadmap;
  /** The plan's ideas, if they are ready when the email goes. Left out of the email when not. */
  projects?: Project[];
  viewUrl: string;
  /** The email's sign-in link (lib/auth.ts signInLinkFor): the button, and "Add an exhbt" for an address from the gate. */
  signInUrl: string;
  /** The address the email goes to. "We can send a new link" opens "Email me a link" with it filled in. */
  to?: string;
  /**
   * The roadmap has no account yet: its address was given at the gate, logged out. The live site makes it an account
   * with only signInUrl's link (lib/auth.ts signInLinkFor), and the email's button already logs the reader in, so
   * "Add an exhbt" is that same link with only its `next` changed. Not a second link: an account has one working
   * link at a time, so a new one would stop the button working. A roadmap made logged in (false) links to Add an exhbt
   * itself.
   */
  fromGate?: boolean;
  unsubscribeUrl: string;
  privacyUrl: string;
  /** Absolute URL of public/brand/exhbt-mark.png. Without it the header is the wordmark alone. */
  logoUrl?: string;
}): { subject: string; html: string; text: string } {
  const { roadmap: r, projects: ideas, viewUrl, signInUrl, to, fromGate = false, unsubscribeUrl, privacyUrl, logoUrl } = opts;
  const role = r.targetRole || "your target role";
  const gaps = r.gaps.slice(0, 3);
  const projects = (ideas ?? r.projects).slice(0, 2);
  const subject = `Your roadmap to ${role}`;
  // Who sent the reader, if the roadmap's own address says: every link that leads to an account takes the name along (lib/with.ts).
  const back = new URL(viewUrl), add = carry("/exhbts/new", senderIn(back.search));
  // Where "Add an exhbt" goes, on the same site as the roadmap's own link. Left out while exhbts are not switched on.
  const addExhbtUrl = isPhase2Enabled() ? (fromGate ? withNext(signInUrl, add) : new URL(add, viewUrl).href) : "";
  // A link that no longer works (used, replaced by a newer one, or run out): "Email me a link", coming back to the roadmap.
  // True for every reader, with or without a password.
  const newLinkUrl = new URL(emailLinkHref(back.pathname + back.search, to), viewUrl).href;
  const FINISHED = "Already finished a project?";
  const FINISHED_LINE = "A dissertation, a module project or placement work counts.";

  const gapRows = gaps
    .map(
      (g) => `<tr><td style="padding:12px 0;border-top:1px solid ${C.rule};font:600 15px/1.4 Arial,sans-serif;color:${C.ink}">${esc(g.skill)}<div style="font:400 14px/1.5 Arial,sans-serif;color:${C.ink2};margin-top:2px">${esc(g.whyItMatters)}</div></td></tr>`,
    )
    .join("");

  const projectRows = projects
    .map(
      (p) => `<tr><td style="padding:14px 16px;background:${C.sky};border-radius:10px;font:600 15px/1.4 Arial,sans-serif;color:${C.ink}">${esc(p.title)}<div style="font:400 14px/1.5 Arial,sans-serif;color:${C.ink2};margin-top:4px">${esc(p.brief)}</div><div style="font:400 13px/1.5 Arial,sans-serif;color:${C.ink};margin-top:6px">You end up with: ${esc(p.deliverable)} &middot; ${p.weeks} ${p.weeks === 1 ? "week" : "weeks"}</div></td></tr><tr><td style="height:10px"></td></tr>`,
    )
    .join("");

  const button = (href: string, label: string) =>
    `<a href="${esc(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;font:700 16px/1 Arial,sans-serif;text-decoration:none;background:${C.blue};color:${C.ink};border:1.5px solid ${C.edge}">${label}</a>`;

  const html = `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.sky}">
<div style="display:none;max-height:0;overflow:hidden">${esc(r.summary || `The skills to build next for ${role}, and ideas to close the gaps.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.sky}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 32px 0;font:800 22px/1 Arial,sans-serif;color:${C.ink};letter-spacing:-0.5px">
${logoUrl ? `<img src="${esc(logoUrl)}" width="24" height="24" alt="" style="display:inline-block;vertical-align:middle;margin-right:7px;border:0">` : ""}<span style="vertical-align:middle;letter-spacing:-1px">exhbt</span></td></tr>
<tr><td style="padding:24px 32px 0;font:800 30px/1.1 Arial,sans-serif;color:${C.ink};letter-spacing:-0.8px">Your roadmap to ${esc(role)}</td></tr>
${r.summary ? `<tr><td style="padding:12px 32px 0;font:400 16px/1.55 Arial,sans-serif;color:${C.ink2}">${esc(r.summary)}</td></tr>` : ""}
<tr><td style="padding:24px 32px 0">${button(signInUrl, "See your full roadmap")}</td></tr>
${gaps.length ? `<tr><td style="padding:32px 32px 4px;font:800 18px/1.2 Arial,sans-serif;color:${C.ink}">Gaps to close</td></tr><tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${gapRows}</table></td></tr>` : ""}
${projects.length ? `<tr><td style="padding:28px 32px 12px;font:800 18px/1.2 Arial,sans-serif;color:${C.ink}">Ideas to close your gaps</td></tr><tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${projectRows}</table></td></tr>` : ""}
${addExhbtUrl ? `<tr><td style="padding:24px 32px 0;font:400 15px/1.55 Arial,sans-serif;color:${C.ink2}"><strong style="color:${C.ink}">${FINISHED}</strong> ${FINISHED_LINE} <a href="${esc(addExhbtUrl)}" style="color:${C.ink};font-weight:700">Add a project</a></td></tr>` : ""}
<tr><td style="padding:16px 32px 32px;font:400 14px/1.6 Arial,sans-serif;color:${C.ink2}">The button at the top logs you in and keeps this roadmap, so you can open it on any device. If the link no longer works, <a href="${esc(newLinkUrl)}" style="color:${C.ink}">we can send a new link</a>.</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:20px 32px;font:400 12px/1.6 Arial,sans-serif;color:${C.ink2}">
You're getting this because you asked for a roadmap on Exhbt. <a href="${esc(unsubscribeUrl)}" style="color:${C.ink2}">Unsubscribe from updates</a> &middot; <a href="${esc(privacyUrl)}" style="color:${C.ink2}">Privacy</a>
</td></tr></table>
</td></tr></table>
</body></html>`;

  const text = [
    `Your roadmap to ${role}`,
    r.summary,
    "",
    `See your full roadmap (this link logs you in): ${signInUrl}`,
    "",
    gaps.length ? "Gaps to close" : "",
    ...gaps.map((g) => `- ${g.skill}: ${g.whyItMatters}`),
    "",
    projects.length ? "Ideas to close your gaps" : "",
    ...projects.map((p) => `- ${p.title} (${p.weeks} ${p.weeks === 1 ? "week" : "weeks"}): ${p.brief} You end up with: ${p.deliverable}`),
    "",
    addExhbtUrl ? `${FINISHED} ${FINISHED_LINE}` : "",
    addExhbtUrl ? `Add a project: ${addExhbtUrl}` : "",
    "",
    `If that link no longer works, we can send a new link: ${newLinkUrl}`,
    "",
    `Unsubscribe from updates: ${unsubscribeUrl}`,
    `Privacy: ${privacyUrl}`,
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");

  return { subject, html, text };
}
