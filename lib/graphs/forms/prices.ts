import {
  answers,
  cap,
  EDGE,
  fine,
  finish,
  footAxis,
  has,
  kept,
  LEAD,
  leftAxis,
  low,
  made,
  nice,
  number,
  numbers,
  plainDp,
  r1,
  say,
  scale,
  set,
  squash,
  take,
  tickSize,
  ticks,
  dateTicks,
  titleOf,
  under,
  type Raw,
} from "./kit";
import { date } from "@/components/graphs/draw/text";
import { normaliseUnit } from "../num";
import type { Col } from "../table";
import type { Fault, Form, Graph, Material, Offer, Scene, Shade, Table, Told, Vouched } from "./types";

/**
 * A price day by day, with where it opened, how high and how low it went and where it closed. A day is a fine line from its lowest to its highest with a
 * short tick to the left for the opening and to the right for the close. The stretch the title names is dark, or else the largest fall or rise the title
 * speaks of. How many changed hands stands under it on the same dates, where the file has it. Many days are drawn as weeks, and many weeks as months.
 *
 * On the recipe: `set.from` and `set.to` are the first and last row of the stretch, `set.all` that it is the whole of it.
 */
type Day = { i: number; d: number; o: number; h: number; l: number; c: number; v?: number };
type Found = { d: Col; o: Col; h: Col; l: Col; c: Col; v?: Col; who?: Col };
const HEAD = (w: string) => new RegExp(`(?:^|[\\s._-])(?:${w})(?:$|[\\s._-])`, "i"),
  OPEN = HEAD("open(?:ing)?"),
  HIGH = HEAD("high(?:est)?|max"),
  LOW = HEAD("low(?:est)?|min"),
  CLOSE = HEAD("clos(?:e|ing)|last|settle"),
  VOLUME = HEAD("vol(?:ume)?\\.?|shares traded|turnover"),
  WEEK = 7,
  SHOWN = 190,
  /** Up to so many lines have ticks for the opening and the close, and the line under the title says so. */ TICKS = 92;
const tidy = (s: string) => squash(s.replace(/[(),*/:$\u00a3\u20ac]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2"));
function find(t: Table): Found | null {
  if (t.n < 8) return null;
  const cs = numbers(t).filter((c) => c.type !== "date"),
    at = (re: RegExp, not?: RegExp) => cs.find((c) => re.test(tidy(c.name)) && !(not && not.test(tidy(c.name)))),
    d = t.cols.find((c) => c.type === "date" && t.n - c.gaps >= 8),
    o = at(OPEN, /interest/i),
    h = at(HIGH, /52/),
    l = at(LOW, /52/),
    c = at(CLOSE, /\badj/i) ?? at(CLOSE),
    v = at(VOLUME);
  if (!d || !o || !h || !l || !c || new Set([o, h, l, c]).size < 4) return null;
  const rows = kept(t).filter((i) => [d, o, h, l, c].every((q) => has(q, i))),
    ok = rows.filter((i) => l.num![i]! <= Math.min(o.num![i]!, c.num![i]!) + 1e-6 && h.num![i]! >= Math.max(o.num![i]!, c.num![i]!) - 1e-6);
  if (rows.length < 8 || ok.length < rows.length * 0.95) return null;
  const days = new Set(rows.map((i) => d.num![i]!));
  if (days.size === rows.length) return { d, o, h, l, c, ...(v ? { v } : {}) };
  const who = t.cols.find(
    (q) =>
      !q.made &&
      q !== d &&
      (q.type === "group" || q.type === "label") &&
      !q.num &&
      new Set(rows.map((i) => `${q.raw[i]}|${d.num![i]!}`)).size === rows.length,
  );
  return who ? { d, o, h, l, c, ...(v ? { v } : {}), who } : null;
}
const cash = (f: Found, m: Material, told: Told): string | undefined => {
  for (const s of [f.c.unit, f.c.name, told.measure, f.o.name]) {
    const q = /[\u00a3$\u20ac]|\b(?:pence|GBX)\b|\bp\b(?=\)|$)/.exec(s ?? "");
    if (q) return /^p|GBX/.test(q[0]) ? "p" : q[0];
    if (/\b(?:gbp|pounds?)\b/i.test(s ?? "")) return "\u00a3";
    if (/\busd\b|\bdollars?\b/i.test(s ?? "")) return "$";
    if (/\beuros?\b|\beur\b/i.test(s ?? "")) return "\u20ac";
  }
  return f.c.unit
    ? normaliseUnit(f.c.unit)
    : /\bin (?:US )?dollars\b/i.test(m.text)
      ? "$"
      : /\bin pounds\b/i.test(m.text)
        ? "\u00a3"
        : /\bin pence\b/i.test(m.text)
          ? "p"
          : undefined;
};

const MON =
    "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?",
  MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  day0 = (y: number, m: number, d: number) => Date.UTC(y, m, d) / 864e5;
/** Every date and month the words name, as the days it covers in the years the file has. */
function named(t: string, lo: number, hi: number): { a: number; b: number; at: number; end: number }[] {
  const ys: number[] = [];
  for (let y = new Date(lo * 864e5).getUTCFullYear(); y <= new Date(hi * 864e5).getUTCFullYear(); y++) ys.push(y);
  const out: { a: number; b: number; at: number; end: number }[] = [];
  for (const q of t.matchAll(
    new RegExp(
      `(?:\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+)?\\b(${MON})\\b\\.?(?:\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\d))?(?:,?\\s+((?:19|20)\\d\\d))?`,
      "gi",
    ),
  )) {
    if (/^(?:may|mar|march)$/.test(q[2]!)) continue;
    const m = MONTHS.indexOf(q[2]!.slice(0, 3).toLowerCase()),
      d = Number(q[1] ?? q[3]) || 0;
    for (const y of q[4] ? [Number(q[4])] : ys) {
      const a = day0(y, m, d || 1),
        b = d ? a : day0(y, m + 1, 0);
      if (b >= lo && a <= hi) {
        out.push({ a, b, at: q.index, end: q.index + q[0].length });
        break;
      }
    }
  }
  if (!out.length)
    for (const q of t.matchAll(/\b(?:19|20)\d\d\b/g)) {
      const y = Number(q[0]),
        a = day0(y, 0, 1),
        b = day0(y, 11, 31);
      if (b >= lo && a <= hi) out.push({ a, b, at: q.index, end: q.index + 4 });
    }
  return out;
}
const DOWN =
    /\b(?:fell|gave back|giv(?:e|es|ing) back|falls?|fallen|drop\w*|lost|lose|sank|slump\w*|crash\w*|plung\w*|slid|slip\w*|tumbl\w*|halv\w*|wiped|down|sold off|sell-?off|collaps\w*|shed)\b/i,
  UP =
    /\b(?:rose|rises?|risen|climb\w*|gain\w*|jump\w*|doubl\w*|trebl\w*|surg\w*|soar\w*|rall\w*|recover\w*|grew|up|leapt|regain\w*|won back|made back)\b/i;
/** Which way the title says it went: the first word that says so. */
const wayOf = (t: string): -1 | 0 | 1 => {
  const d = DOWN.exec(t)?.index ?? -1,
    u = UP.exec(t)?.index ?? -1;
  return d < 0 && u < 0 ? 0 : d >= 0 && (u < 0 || d < u) ? -1 : 1;
};
const SPELT: Record<string, number> = {
    a: 1,
    one: 1,
    single: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    twelve: 12,
  },
  LONG: Record<string, number> = { day: 1, week: 7, fortnight: 14, month: 31, year: 366 };
/** "in six weeks" is how long the fall took, in days. */
const within = (t: string): number => {
  const q =
    /\b(?:in|within|over)\s(?:just\s|only\s|under\s|about\s|the\s(?:first|last|next)\s)?(\d+|a|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s(?:single\s|trading\s)?(day|week|fortnight|month|year)s?\b/i.exec(
      t,
    );
  return q ? (SPELT[q[1]!.toLowerCase()] ?? Number(q[1])) * LONG[q[2]!.toLowerCase()]! * 1.12 : Infinity;
};
/** The largest fall or rise by closing prices between two rows, over no more days than the title allows. */
function largest(D: Day[], way: number, from: number, to: number, most: number): [number, number] | null {
  let best = 0,
    at: [number, number] | null = null,
    k = from;
  for (let i = from; i <= to; i++) {
    if (way < 0 ? D[i]!.c >= D[k]!.c : D[i]!.c <= D[k]!.c) k = i;
    while (D[i]!.d - D[k]!.d > most) {
      let n = k + 1;
      for (let j = n; j <= i; j++) if (way < 0 ? D[j]!.c >= D[n]!.c : D[j]!.c <= D[n]!.c) n = j;
      k = n;
    }
    const r = way * (D[i]!.c / D[k]!.c - 1);
    if (r > best) {
      best = r;
      at = [k, i];
    }
  }
  return at;
}
/** The stretch a title is about: the dates it names, or the largest fall or rise it speaks of, or all of it. */
function stretch(D: Day[], t: string): { from: number; to: number; all?: true } {
  const lo = D[0]!.d,
    hi = D.at(-1)!.d,
    last = D.length - 1,
    N = named(t, lo, hi),
    way = wayOf(t),
    long = within(t),
    whole1 = { from: 0, to: last, all: true as const },
    on = (a: number, b: number): [number, number] | null => {
      const i = D.findIndex((q) => q.d >= a),
        j = last - [...D].reverse().findIndex((q) => q.d <= b);
      return i >= 0 && j <= last && j >= i ? [i, j] : null;
    };
  if (N.length) {
    const first = N[0]!,
      before = t.slice(Math.max(0, first.at - 12), first.at),
      one = N.length === 1,
      open =
        one && /\b(?:after|since|from)\s(?:the\s)?$/i.test(before)
          ? on(first.a, hi)
          : one && /\b(?:before|until|till|by|to)\s$/i.test(before)
            ? on(lo, first.b)
            : on(Math.min(...N.map((q) => q.a)), Math.max(...N.map((q) => q.b)));
    if (open) {
      if (open[0] === open[1]) return open[0] ? { from: open[0] - 1, to: open[0] } : { from: 0, to: 1 };
      const part = way && D[open[1]]!.d - D[open[0]]!.d > long * 1.3 ? largest(D, way, Math.max(0, open[0] - 3), open[1], long) : null;
      if (part) return { from: part[0], to: part[1] };
      return open[1] - open[0] < last ? { from: open[0], to: open[1] } : whole1;
    }
  }
  if (
    !way ||
    (long >= (hi - lo) * 0.9 && long < Infinity) ||
    /\b(?:over|across|through|in|during) (?:the|its|all) (?:whole )?(?:year|quarter|period|decade|(?:\w+ )?(?:years|months))\b|\boverall\b/i.test(t)
  )
    return whole1;
  const at = largest(D, way, 0, last, long);
  return !at || at[1] - at[0] >= last ? whole1 : { from: at[0], to: at[1] };
}

const unitOf = (g: Graph) => g.col("c")?.unit,
  money = (g: Graph, v: number) => {
    const u = unitOf(g),
      dp = g.col("c")?.dp ?? 2,
      p = v >= 1000 ? 0 : dp;
    return say(v, p, u);
  },
  on = (d: number, year = false) => (year ? date(d, "day") : date(d, "day").replace(/ \d{4}$/, ""));
function days(g: Graph): Day[] {
  const [d, o, h, l, c] = ["d", "o", "h", "l", "c"].map((p) => g.val(p)),
    v = g.col("v") ? g.val("v") : [],
    ok = (x: number | null | undefined): x is number => x !== null && x !== undefined;
  return d!.flatMap((q, i) => {
    const w = [o![i], h![i], l![i], c![i]];
    if (!ok(q) || !w.every(ok)) return [];
    const all = w as number[];
    return [{ i, d: q, o: all[0]!, h: Math.max(...all), l: Math.min(...all), c: all[3]!, ...(ok(v[i]) ? { v: v[i]! } : {}) }];
  });
}
const ends = (g: Graph, D = days(g)): [Day, Day] | null => {
    const a = D.find((q) => q.i >= set(g, "from", 0)),
      b = [...D].reverse().find((q) => q.i <= set(g, "to", g.n - 1));
    return a && b && b.i > a.i ? [a, b] : D.length > 1 ? [D[0]!, D.at(-1)!] : null;
  },
  whole = (g: Graph) => set(g, "all", false);
type Bar = Day & { n: number; to: number };
/** Days as they are, or whole weeks or months of them, where there are too many for each to have its own line. */
function bars(g: Graph, D = days(g)): { B: Bar[]; each: string } {
  const step = D.length > 1 ? [...D.slice(1).map((q, i) => q.d - D[i]!.d)].sort((a, b) => a - b)[(D.length - 1) >> 1]! : 1,
    own = step < 0.9 ? "reading" : step < 4 ? "day" : step < 10 ? "week" : step < 45 ? "month" : "row",
    as = (key: (d: number) => number): Bar[] => {
      const out: Bar[] = [];
      let was: number | null = null;
      for (const q of D) {
        const k = key(q.d);
        if (k !== was) {
          out.push({ ...q, n: 1, to: q.d });
          was = k;
        } else {
          const b = out.at(-1)!;
          b.h = Math.max(b.h, q.h);
          b.l = Math.min(b.l, q.l);
          b.c = q.c;
          b.n++;
          b.to = q.d;
          if (q.v !== undefined) b.v = (b.v ?? 0) + q.v;
        }
      }
      return out;
    };
  if (D.length <= SHOWN) return { B: as((d) => d), each: own };
  const w = own === "day" ? as((d) => Math.floor((d + 3) / WEEK)) : [];
  return w.length && w.length <= SHOWN * 1.4
    ? { B: w, each: "week" }
    : {
        B: as((d) => {
          const q = new Date(d * 864e5);
          return q.getUTCFullYear() * 12 + q.getUTCMonth();
        }),
        each: "month",
      };
}
const moved = (a: number, b: number) => (100 * (b - a)) / a,
  pct = (v: number) => `${number(Math.abs(v), Math.abs(v) < 9.95 ? 1 : 0)}%`;

function build(f: Found, told: Told, t: Table, m: Material) {
  const names = f.who ? [...new Set(kept(t).map((i) => f.who!.raw[i] ?? ""))].filter(Boolean) : [],
    said = `${told.title} ${told.strong.join(" ")}`.toLowerCase(),
    one = f.who
      ? (names.find((n) => said.includes(n.toLowerCase())) ?? names.find((n) => (told.measure ?? "").toLowerCase().includes(n.toLowerCase())))
      : undefined;
  if (f.who && !one)
    return {
      miss: `the file has prices for ${names.length} things and the title names none of them`,
      ask: `Which of ${names.slice(0, 4).join(", ")} is the finding about?`,
    };
  const rows = kept(t)
      .filter((i) => (!f.who || f.who.raw[i] === one) && [f.d, f.o, f.h, f.l, f.c].every((c) => has(c, i)))
      .sort((a, b) => f.d.num![a]! - f.d.num![b]!),
    unit = cash(f, m, told),
    dp = /^[\u00a3$\u20ac]/.test(unit ?? "")
      ? Math.min(Math.max(f.c.dp, f.o.dp), f.c.num![rows[0]!]! < 1 ? 4 : 2)
      : plainDp(
          rows.map((i) => f.c.num![i]!),
          Math.min(4, Math.max(f.o.dp, f.c.dp, f.h.dp, f.l.dp)),
        ) || (Math.max(f.c.dp, f.o.dp) ? Math.min(2, Math.max(f.c.dp, f.o.dp)) : 0),
    num = (n: string, c: Col) =>
      made(
        n,
        rows.map((i) => c.num![i]!),
        dp,
        unit,
      );
  const D: Day[] = rows.map((r, i) => ({ i, d: f.d.num![r]!, o: f.o.num![r]!, h: f.h.num![r]!, l: f.l.num![r]!, c: f.c.num![r]! })),
    at = stretch(D, told.title),
    vmax = f.v ? Math.max(...rows.map((i) => (has(f.v!, i) ? f.v!.num![i]! : 0))) : 0,
    big = vmax >= 2e6 ? 1e6 : vmax >= 2e4 ? 1e3 : 1,
    traded = f.v
      ? (
          /\bbarrels?|contracts?|coins?|units?\b/i.exec(f.v.name)?.[0] ??
          (/\bcoins?|bitcoin|crypto/i.test(m.text) ? "coins" : /\bbarrels?|futures\b/i.test(m.text) ? "contracts" : "shares")
        ).toLowerCase()
      : "",
    w = big === 1e6 ? "million " : big === 1e3 ? "thousand " : "";
  const what = (told.measure ?? "").replace(/,\s*(?:[\u00a3$\u20ac]|USD|GBP|EUR|p|pence|dollars|pounds|euros)$/i, "").trim(),
    price = what && !/^(?:close|open|high|low|price)\b/i.test(what) ? cap(what) : one ? `Price of ${one}` : "Price",
    out = rows.length < kept(t).filter((i) => !f.who || f.who.raw[i] === one).length;
  const q: Raw = {
    t,
    by: "none",
    y: ["c"],
    names: {
      d: "Date",
      o: "Opened at",
      h: "Highest",
      l: "Lowest",
      c: price,
      ...(f.v ? { v: cap(`${w}${traded} traded`) } : {}),
      row: "day",
      rows: "days",
    },
    data: {
      rows: rows.length,
      cols: [
        take(t, { d: f.d.name }, rows).cols[0]!,
        num("o", f.o),
        num("h", f.h),
        num("l", f.l),
        num("c", f.c),
        ...(f.v && vmax > 0
          ? [
              made(
                "v",
                rows.map((i) => (has(f.v!, i) ? f.v!.num![i]! / big : null)),
                big > 1 ? (vmax / big < 20 ? 2 : 1) : 0,
              ),
            ]
          : []),
      ],
    },
    set: { from: at.from, to: at.to, ...(at.all ? { all: true } : {}) },
    notes: [
      ...(one ? [`The file has ${names.length} prices, and this is ${one}'s.`] : []),
      ...(out ? ["Days with no price were left as gaps."] : []),
    ],
  };
  return finish(prices, q, told, m.wrote ?? m.text);
}

/* ---------------- drawing ---------------- */

function path(B: Bar[], x: (v: number) => number, y: (v: number) => number, tick: number): string {
  return B.map((b) => {
    const X = r1(x(b.d));
    return `M${X} ${r1(y(b.h))}V${r1(Math.max(y(b.l), y(b.h) + 1))}${tick ? `M${r1(x(b.d) - tick)} ${r1(y(b.o))}H${X}M${X} ${r1(y(b.c))}H${r1(x(b.d) + tick)}` : ""}`;
  }).join("");
}
function draw(s: Scene, g: Graph): void {
  const D = days(g),
    E = ends(g, D);
  if (!E) {
    s.h = 60;
    return;
  }
  const { B } = bars(g, D),
    z = s.tag,
    big = s.phone ? 24 : 29,
    sz = tickSize(s),
    [a, b] = E,
    all = whole(g),
    inIt = (q: Bar) => !all && q.to >= a.d && q.d <= b.d,
    u = unitOf(g),
    lo = Math.min(...D.map((q) => q.l)),
    hi = Math.max(...D.map((q) => q.h)),
    [L, H] = nice(lo, hi, 4),
    T = ticks(L, H, s.phone ? 4 : 5)
      .filter((t) => t.v >= lo - (hi - lo) * 0.08 && t.v <= hi + (hi - lo) * 0.08)
      .map((t, i, A) => ({
        v: t.v,
        text: u && (/^[\u00a3$\u20ac]/.test(u) || i === A.length - 1) ? say(t.v, /\.(\d+)/.exec(t.text)?.[1]?.length ?? 0, u) : t.text,
      }));
  const left = Math.ceil(Math.max(...T.map((t) => s.m(t.text, sz, "r")))) + 12,
    right = s.w - EDGE - 6,
    name = g.name("c"),
    over = sz * LEAD + 12,
    head = over + big * LEAD + z * LEAD + 16,
    tall = s.phone ? 210 : 260,
    top = head,
    mid = top + tall,
    vol = B.some((q) => q.v !== undefined),
    vTop = mid + 14 + sz * LEAD + 16,
    foot = vol ? vTop + (s.phone ? 46 : 58) : mid + 6,
    x = scale(D[0]!.d, D.at(-1)!.d, left + 6, right),
    y = scale(lo - (hi - lo) * 0.03, hi + (hi - lo) * 0.03, mid, top);
  leftAxis(s, y, T, left, right, name, 0, { grid: true });
  const pitch = (right - left) / Math.max(1, B.length),
    tick = B.length <= TICKS ? Math.min(4, pitch * 0.42) : 0,
    dark = B.filter(inIt),
    pale = B.filter((q) => !inIt(q)),
    thin = Math.min(1.6, Math.max(0.8, pitch * 0.45)),
    lead = all ? ("strong" as const) : ("soft" as const);
  fine(s, all ? "finding" : "marks", lead, path(pale, x, y, tick), thin);
  fine(s, "finding", "strong", path(dark, x, y, tick), thin * 1.25);
  for (const q of B) s.room.hold({ x: x(q.d) - 1, y: y(q.h), w: 2, h: Math.max(1, y(q.l) - y(q.h)) }, "mark");
  // The change over the stretch stands over the days it took, large, with what it went from and to.
  const v = moved(a.c, b.c),
    A = x(a.d),
    Z = x(b.d),
    lines = [{ text: `${v < 0 ? "Down" : "Up"} ${pct(v)}`, size: big, weight: "f" as const }, { text: `${money(g, a.c)} to ${money(g, b.c)}` }],
    S = s.size(lines),
    cx = Math.min(s.w - EDGE - S.w / 2, Math.max(S.w / 2, (A + Z) / 2)),
    barY = top - 9;
  s.write("finding", lines, cx, over, "middle", { halo: true });
  s.line("guides", `M${r1(A)} ${r1(barY + 4)}V${r1(barY)}H${r1(Math.max(Z, A + 3))}V${r1(barY + 4)}`, "gx-lead");
  s.marks(
    "finding",
    "strong",
    [
      [A, y(a.c)],
      [Z, y(b.c)],
    ],
    3.6,
    { halo: true },
  );
  if (vol) {
    const most = Math.max(...B.map((q) => q.v ?? 0)),
      V = scale(0, most, foot, vTop),
      stems = (l: Bar[]) =>
        l
          .filter((q) => q.v)
          .map((q) => `M${r1(x(q.d))} ${r1(foot)}V${r1(V(q.v!))}`)
          .join("");
    fine(s, all ? "finding" : "marks", lead, stems(pale), thin);
    fine(s, "finding", "strong", stems(dark), thin * 1.25);
    s.write("groups", [{ text: g.name("v"), size: sz, tone: "muted" }], 0, vTop - sz * LEAD - 14);
    s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
    s.write("ground", [{ text: number(most, most < 10 ? 1 : 0), size: sz, tone: "muted", tick: true }], left - 8, vTop - sz * 0.62, "end");
    s.write("ground", [{ text: "0", size: sz, tone: "muted", tick: true }], left - 8, foot - sz * 0.62, "end");
  }
  s.h = footAxis(s, x, dateTicks(D[0]!.d, D.at(-1)!.d, s.phone ? 4 : 7, D.at(-1)!.d - D[0]!.d > 70 ? "month" : "day"), foot, left, right, "");
  if (tick) under(s, "The tick on the left is the opening price and the one on the right the close.", true);
  under(s, "The change is from one closing price to the other.", true);
  answers(
    s,
    prices,
    g,
    B.map((q) => ({ x: x(q.d), y: y(q.c), k: q.i, shade: all || inIt(q) ? ("strong" as const) : ("soft" as const) })),
    all ? [] : dark.map((q) => q.i),
  );
}
const spanSaid = (g: Graph, a: Day, b: Day) => {
  const D = days(g),
    yr = new Date(D[0]!.d * 864e5).getUTCFullYear() !== new Date(D.at(-1)!.d * 864e5).getUTCFullYear();
  return `${on(a.d, yr)} to ${on(b.d, yr)}`;
};

export const prices: Form = {
  id: "prices",
  offers(t, m) {
    void m;
    const f = find(t);
    return f
      ? [
          {
            form: "prices",
            table: t.id,
            parts: { d: f.d.name, o: f.o.name, h: f.h.name, l: f.l.name, c: f.c.name, ...(f.v ? { v: f.v.name } : {}) },
            says: `the price each day, lowest to highest${f.v ? ", with how many were traded under it" : ""}`,
          } satisfies Offer,
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t);
    return t && f
      ? build(f, told, t, m)
      : { miss: "no opening, highest, lowest and closing price for each day", ask: "Which table has the prices for each day?" };
  },
  facts(g) {
    const D = days(g),
      E = ends(g, D);
    if (!E) return [];
    const [a, b] = E,
      unit = unitOf(g),
      dp = g.col("c")?.dp ?? 2,
      out: Vouched[] = [],
      v = moved(a.c, b.c),
      IN = D.filter((q) => q.i >= a.i && q.i <= b.i),
      hiD = D.reduce((p, q) => (q.h > p.h ? q : p)),
      loD = D.reduce((p, q) => (q.l < p.l ? q : p)),
      when = (d: number) => `${on(d)} ${date(d, "month")}`,
      m = low(g.name("c"));
    out.push(
      {
        key: "change%",
        value: Math.abs(v),
        dp: 1,
        unit: "%",
        says: `${v < 0 ? "fell lost dropped down" : "rose gained climbed up"} ${when(a.d)} ${when(b.d)}`,
      },
      { key: "from", value: a.c, dp, unit, says: `from ${m} ${when(a.d)}` },
      { key: "to", value: b.c, dp, unit, says: `to closed ended ${m} ${when(b.d)}` },
      { key: "gap", value: Math.abs(b.c - a.c), dp, unit, says: `by ${v < 0 ? "fell lost dropped" : "rose gained"}` },
      { key: "times", value: Math.max(a.c, b.c) / Math.max(1e-9, Math.min(a.c, b.c)), dp: 1, says: "times doubled trebled" },
      { key: "days", value: IN.length - 1, dp: 0, says: "trading days in over" },
      { key: "clock", value: Math.round(b.d - a.d), dp: 0, says: "days in over" },
      { key: "weeks", value: (b.d - a.d) / 7, dp: 1, says: "weeks in over" },
      { key: "months", value: (b.d - a.d) / 30.44, dp: 1, says: "months in over" },
      { key: "years", value: (b.d - a.d) / 365.25, dp: 1, says: "years in over" },
    );
    if (!whole(g)) {
      const all = moved(D[0]!.c, D.at(-1)!.c);
      out.push({ key: "all%", value: Math.abs(all), dp: 1, unit: "%", says: `over the whole ${all < 0 ? "lower" : "higher"}` });
    }
    out.push(
      { key: "high", value: hiD.h, dp, unit, says: `highest peak ${when(hiD.d)}` },
      { key: "low", value: loD.l, dp, unit, says: `lowest bottom ${when(loD.d)}` },
    );
    const J = D.slice(1).map((q, i) => ({ q, r: moved(D[i]!.c, q.c) })),
      F = J.reduce((p, q) => (q.r < p.r ? q : p), J[0]!),
      U = J.reduce((p, q) => (q.r > p.r ? q : p), J[0]!);
    if (F.r < 0) out.push({ key: "worst", value: -F.r, dp: 1, unit: "%", says: `largest worst fall in a one single day ${when(F.q.d)}` });
    if (U.r > 0) out.push({ key: "best", value: U.r, dp: 1, unit: "%", says: `largest best rise in a one single day ${when(U.q.d)}` });
    out.push({ key: "n", value: D.length, dp: 0, says: "days in all" });
    return out;
  },
  draw,
  tile(s, g) {
    const D = days(g),
      E = ends(g, D),
      H = s.tall ?? s.w * 0.75,
      pad = 9;
    s.h = H;
    if (!E) return;
    const { B } = bars(g, D),
      all = whole(g),
      inIt = (q: Bar) => all || (q.to >= E[0].d && q.d <= E[1].d),
      x = scale(D[0]!.d, D.at(-1)!.d, pad, s.w - pad),
      y = scale(Math.min(...D.map((q) => q.l)), Math.max(...D.map((q) => q.h)), H - pad, pad),
      p = (s.w - 2 * pad) / B.length,
      w = Math.min(2.6, Math.max(1, p * 0.5)),
      k = B.length <= TICKS && p > 4 ? p * 0.4 : 0;
    fine(
      s,
      "marks",
      "soft",
      path(
        B.filter((q) => !inIt(q)),
        x,
        y,
        k,
      ),
      w,
    );
    fine(s, "finding", "strong", path(B.filter(inIt), x, y, k), w * 1.3);
    answers(
      s,
      prices,
      g,
      B.map((q) => ({ x: x(q.d), y: y(q.c), k: q.i, shade: inIt(q) ? ("strong" as const) : ("soft" as const) })),
      all ? [] : B.filter(inIt).map((q) => q.i),
    );
  },
  count(g, b) {
    const { each, B } = bars(g);
    return b
      ? `Each line is a ${each}'s lowest to highest price.`
      : B.length <= TICKS
        ? `Each line is a ${each}'s lowest to highest price, with ticks for open and close.`
        : `Each line is one ${each}, from its lowest price to its highest.`;
  },
  speak(g) {
    const D = days(g),
      E = ends(g, D);
    if (!E) return "No prices.";
    const [a, b] = E,
      hiD = D.reduce((p, q) => (q.h > p.h ? q : p)),
      loD = D.reduce((p, q) => (q.l < p.l ? q : p));
    return `From ${on(a.d, true)} to ${on(b.d, true)} it went ${b.c < a.c ? "down" : "up"} ${pct(moved(a.c, b.c))}, from ${money(g, a.c)} to ${money(g, b.c)}. Highest ${money(g, hiD.h)} on ${on(hiD.d, true)}, lowest ${money(g, loD.l)} on ${on(loD.d, true)}.`;
  },
  table(g) {
    const D = days(g),
      { B, each } = bars(g, D),
      vol = B.some((q) => q.v !== undefined),
      E = ends(g, D),
      show = B.length > 60 ? B.filter((q, i) => !(i % Math.ceil(B.length / 60)) || (!!E && (q.i === E[0].i || q.i === E[1].i))) : B,
      most = Math.max(...B.map((q) => q.v ?? 0));
    return {
      heads: [cap(each), "Opened", "Highest", "Lowest", "Closed", ...(vol ? [g.name("v")] : [])],
      rows: [
        ...(E
          ? [
              [
                `${spanSaid(g, ...E)}, ${E[1].c < E[0].c ? "down" : "up"} ${pct(moved(E[0].c, E[1].c))}`,
                money(g, E[0].c),
                "",
                "",
                money(g, E[1].c),
                ...(vol ? [`most ${number(most, most < 10 ? 1 : 0)}`] : []),
              ],
            ]
          : []),
        ...show.map((q) => [
          on(q.d, true),
          money(g, q.o),
          money(g, q.h),
          money(g, q.l),
          money(g, q.c),
          ...(vol ? [q.v === undefined ? "" : number(q.v, q.v < 10 ? 1 : 0)] : []),
        ]),
      ],
    };
  },
  press(g, k) {
    const D = days(g),
      { B, each } = bars(g, D),
      q = B.find((r) => r.i === k)!,
      E = ends(g, D),
      shade: Shade = whole(g) || (!!E && q.to >= E[0].d && q.d <= E[1].d) ? "strong" : "soft";
    return {
      title: each === "week" ? `Week from ${on(q.d, true)}` : each === "month" ? date(q.d, "month") : on(q.d, true),
      rows: [
        { shade, text: `Opened ${money(g, q.o)}, closed ${money(g, q.c)}` },
        { text: `Between ${money(g, q.l)} and ${money(g, q.h)}` },
        ...(q.v === undefined ? [] : [{ text: `${number(q.v, q.v < 10 ? 1 : 0)} ${low(g.name("v"))}` }]),
      ],
    };
  },
  own(g) {
    const E = ends(g);
    if (!E) return "No prices to draw";
    const [a, b] = E,
      v = moved(a.c, b.c);
    return `The price ${v < 0 ? "fell" : "rose"} ${pct(v)} from ${spanSaid(g, a, b)}`;
  },
  means(g, q): Fault[] {
    const D = days(g),
      E = ends(g, D),
      t = q.title ?? titleOf(g);
    if (D.length < 8 || !E) return [{ rule: "M7", what: "fewer than eight days", ask: "Which file has the price for each day?" }];
    if (g.r.origin === "code") return t === prices.own(g) ? [] : [{ rule: "M11", what: "the prices have changed since this title was worked out" }];
    const v = moved(E[0].c, E[1].c),
      bad = (what: string): Fault[] => [{ rule: "M11", what }];
    const way = wayOf(t);
    if (way && !/\b(?:not|never|didn't|without)\b/i.test(t)) {
      if (way < 0 && v > 0) return bad("the title says it fell, and over those days it rose");
      if (way > 0 && v < 0) return bad("the title says it rose, and over those days it fell");
    }
    if (/\bdoubl/i.test(t) && !/\bnearly|almost|close to\b/i.test(t) && v < 95) return bad("it didn't double");
    if (/\bhalv|lost half|by half\b/i.test(t) && v > -47) return bad("it didn't halve");
    return [];
  },
};
