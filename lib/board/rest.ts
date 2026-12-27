import type { AdminRowMap } from "../admin-types";
import { PRICE_PENCE } from "../entitlements";
import type { View } from "../page-flow";
import { dollars, n, pounds } from "./say";
import { arrivals } from "./way";

/** AND THE REST (decision 0061): where they come from, money, and what people make. A line with nothing kept behind it is left out. */
export type Line = { name: string; value: string };

/* ---------------- Where they come from ---------------- */

const SITES: readonly (readonly [RegExp, string])[] = [
  [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, "Google"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(facebook\.com|fb\.me)$/, "Facebook"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "X"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, "ChatGPT"],
  [/(^|\.)claude\.ai$/, "Claude"],
];
/** A site by the name people know it by, or its address. A mail or a drive of Google's isn't its search. */
export const siteName = (host: string): string => (/^(mail|docs|drive|classroom)\.google\./.test(host) ? host : (SITES.find(([re]) => re.test(host))?.[1] ?? host));

/** The most sites or links in a list. The rest are one line. */
const SHOWN = 6;
function lines(names: readonly string[], rest: string): Line[] {
  const count = new Map<string, number>();
  for (const x of names) count.set(x, (count.get(x) ?? 0) + 1);
  const all = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const top = all.length > SHOWN + 1 ? all.slice(0, SHOWN) : all;
  const others = all.slice(top.length).reduce((sum, [, c]) => sum + c, 0);
  return [...top, ...(others ? ([[rest, others]] as [string, number][]) : [])].map(([name, c]) => ({ name, value: n(c) }));
}
/** What sent the visits that came to us new, and the names in our own links. Together they are every one of those visits. Somebody back from our own email isn't new, and says so (components/site/count.ts). */
export function cameFrom(views: readonly View[]): { sites: Line[]; links: Line[] } {
  const first = arrivals(views);
  return {
    sites: lines(first.filter((v) => !v.via).map((v) => (v.from === "portfolio" ? "A student’s page" : v.referrer ? siteName(v.referrer) : "Typed, saved or an app")), "Others"),
    links: lines(first.filter((v) => v.via).map((v) => v.via), "Other links"),
  };
}

/* ---------------- Money ---------------- */

export type Subs = { premium: number; max: number; given: number };
/** Each person's newest live plan, once. A plan we gave has an id that starts "comp_". */
export function subsOf(subs: AdminRowMap["subscriptions"], live: readonly string[]): Subs & { paying: Set<string> } {
  const seen = new Set<string>();
  const paying = new Set<string>();
  const out = { premium: 0, max: 0, given: 0 };
  for (const s of subs) {
    if (!live.includes(s.status) || seen.has(s.userId)) continue;
    seen.add(s.userId);
    if (s.plan !== "premium" && s.plan !== "max") continue;
    if ((s.subscriptionId ?? "").startsWith("comp_")) out.given += 1;
    else {
      out[s.plan] += 1;
      paying.add(s.userId);
    }
  }
  return { ...out, paying };
}
/** `names` are the plans' own (PLAN_NAMES). Income is at today's prices, before Stripe's fee. */
export function moneyLines(s: Subs, names: { premium: string; max: string }): Line[] {
  return [
    { name: `${names.premium}, paying`, value: n(s.premium) },
    { name: `${names.max}, paying`, value: n(s.max) },
    ...(s.given ? [{ name: "On a plan we gave", value: n(s.given) }] : []),
    { name: "Income a year", value: pounds(s.premium * PRICE_PENCE.premium + s.max * PRICE_PENCE.max) },
  ];
}
/** `cost` counts the failed calls too. `made` is the projects begun in the same time. */
export function aiLines(cost: number, made: number, when: string): Line[] {
  return [{ name: `AI cost ${when}`, value: dollars(cost) }, ...(made ? [{ name: "AI cost for each project begun", value: dollars(cost / made) }] : [])];
}

/* ---------------- What people make ---------------- */

/** The commonest of a list, with how many of them, or null for none. A tie says so. */
export function mostOf(names: readonly string[]): string | null {
  if (!names.length) return null;
  const count = new Map<string, number>();
  for (const x of names) count.set(x, (count.get(x) ?? 0) + 1);
  const most = Math.max(...count.values());
  const best = [...count].filter(([, c]) => c === most).map(([x]) => x).sort();
  return best.length > 2 ? "No favourite yet" : `${best.join(" and ")}, ${n(most)}${best.length > 1 ? " each" : ""} of ${n(names.length)}`;
}
export type Making = {
  /** The look each person chose, by name. Somebody who never chose isn't here. */
  looks: readonly string[];
  /** The layout of each project, by name. */
  layouts: readonly string[];
  jobLinks: AdminRowMap["jobLinks"];
  refreshes: { used: number; later: number };
};
export function makingLines({ looks, layouts, jobLinks, refreshes }: Making): Line[] {
  const opened = jobLinks.filter((l) => l.views > 0).length;
  const look = mostOf(looks),
    layout = mostOf(layouts);
  return [
    ...(look ? [{ name: "Look chosen most", value: look }] : []),
    ...(layout ? [{ name: "Layout used most", value: layout }] : []),
    ...(jobLinks.length ? [{ name: "Job links opened", value: `${n(opened)} of ${n(jobLinks.length)}` }] : []),
    ...(refreshes.used + refreshes.later ? [{ name: "Offered a new look", value: `${n(refreshes.used)} used it, ${n(refreshes.later)} said not now` }] : []),
  ];
}
