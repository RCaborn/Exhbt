import type { F } from "./facts";
import { about, grouped, moves, type At } from "./claims";
import { colOf, tableOf } from "./choose";
import type { Settled } from "./card";
import type { Said } from "./text";
import { has, type Col, type Table } from "./table";

/**
 * What a sentence says of named rows, held against those rows: "the loudest", "ahead of Aldgrove every
 * year since 2021", "16 hours grew taller than 12". For small tables and for wide ones turned round, where
 * every row is a thing a reader can point at, so every such claim can be settled.
 *
 * A string is what is wrong. `true` means the rows bear out the one thing the sentence claims. `null` means
 * they can't say.
 */
const UP =
  "biggest|largest|highest|greatest|most|top|tallest|longest|loudest|strongest|heaviest|hottest|warmest|wettest|busiest|fullest|dearest|oldest|deepest|widest|brightest|richest|steepest|furthest|farthest";
const DOWN =
  "smallest|lowest|fewest|least|shortest|quietest|emptiest|weakest|lightest|coldest|coolest|driest|cheapest|youngest|shallowest|narrowest|dimmest|poorest|nearest|closest";
const BEST = new RegExp(
  `\\b(?:(${UP})|(${DOWN})|(slowest)|(fastest|quickest))\\b(?!\\s+(?:of (?:them|these|the time)|people|likely|recent))(?:\\s+(\\w+))?(?:\\s+(?:by|for|on)\\s+(\\w+))?`,
  "gi",
);
const TIMED = /^(ms|s|min|h|hr|days?|hours?|minutes?|seconds?|weeks?|years?)$/;

type Cell = { name: string; at?: number; v: number };
type Rows = { cells: Cell[]; whens: { v: number; label: string }[]; names: string[]; unit?: string };
function read(t: Table, y: Col, thing?: Col, when?: Col): Rows {
  const cells: Cell[] = [],
    whens = new Map<number, string>(),
    names = new Set<string>();
  for (let i = 0; i < t.n; i++) {
    if (!t.keep[i] || !y.num || !has(y, i)) continue;
    const name = thing ? (thing.levels ? (thing.levels[thing.lv![i]!] ?? "") : thing.raw[i]!) : "";
    const at = when?.num?.[i];
    if (when && at !== undefined) whens.set(at, when.raw[i]!);
    names.add(name);
    cells.push({ name, ...(at !== undefined ? { at } : {}), v: y.num[i]! });
  }
  return { cells, whens: [...whens].sort((a, b) => a[0] - b[0]).map(([v, label]) => ({ v, label })), names: [...names], unit: y.unit };
}
/** The point along the run that a clause names: "week 5", "2021", "40 °C", "December". */
export function whenIn(r: Rows, x: Col | undefined, s: string): number[] {
  if (!x) return [];
  // "The third quarter" is Q3, and "the second week" is week 2.
  const NTH: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6 },
    low = s
      .toLowerCase()
      .replace(
        /\b(first|second|third|fourth|fifth|sixth) (quarter|week|term|day|session|visit|round|year|season|lap|test|trial|month)\b/g,
        (_, n: string, w: string) => (w === "quarter" ? `q${NTH[n]}` : `${w} ${NTH[n]}`),
      ),
    word =
      (x.say ?? x.name)
        .toLowerCase()
        .replace(/[^a-z ].*$/, "")
        .trim()
        .split(" ")[0] ?? "";
  return r.whens
    .filter((w) => {
      const l = w.label.toLowerCase();
      if (/[a-z]/.test(l))
        return new RegExp(`\\b${l.slice(0, 3)}[a-z]*\\b`).test(low) && (!/\d/.test(l) || new RegExp(`\\b${l.replace(/[^\w ]/g, ".")}\\b`).test(low));
      if (/^(?:1[5-9]|20)\d\d$/.test(l)) return new RegExp(`(?<!\\d)${l}(?!\\d)`).test(low);
      const n = String(w.v).replace(".", "\\.");
      return /^(1[5-9]|20)\d\d$/.test(String(w.v)) && !x.unit
        ? new RegExp(`\\b${n}\\b`).test(low)
        : new RegExp(
            x.unit ? `(?<![\\d.])${n}\\s?${x.unit.replace(/[^\w]/g, ".").toLowerCase()}(?!\\w)` : `\\b${word || "\u0000"}s?\\s+${n}(?![\\d.])`,
          ).test(low);
    })
    .map((w) => w.v);
}

export function rowClaims(m: Settled, s: string, at: At, facts: F[]): string | true | null {
  if (!at) return null;
  const t = tableOf(m, at.v.table)!;
  if (!at.v.small && !t.turned) return null;
  const x = colOf(t, at.v.x),
    byName = t.turned?.thing ?? at.v.by ?? t.cols.find((c) => c.type === "label" && !/^(?:id|ref|no\.?)$/i.test(c.name))?.name,
    thing = colOf(t, byName),
    ys = at.v.y.map((n) => colOf(t, n)!).filter((c) => c?.num),
    when = at.v.small === "run" ? x : undefined;
  if (!ys.length) return null;
  const g = byName ? grouped(t, byName) : t,
    who = (q: string) => (byName ? about(g, byName, q) : null),
    R = read(t, ys[0]!, thing, when),
    ofF = (f?: F, col?: string) => f?.conds.find((c) => c.col === col && c.op === "=")?.value;
  const timeOf = (f?: F) => {
    const v = ofF(f, when?.name);
    return v === undefined ? undefined : when!.type === "date" ? Date.parse(v) / 864e5 : R.whens.find((w) => w.label === v || String(w.v) === v)?.v;
  };
  const pinned = facts.find((f) => f.kind === "value") ?? (at.f.kind === "value" ? at.f : undefined),
    named = whenIn(R, when, s);
  // A number and one name beside it belong together: "at 60 °C, 31 ml" when the 31 is from 40 °C.
  if (when)
    for (const clause of s.split(/;| and | but |\bagainst\b|\bcompared (?:with|to)\b|\bthan\b|(?<=\})\s*,/i)) {
      const ids = [...clause.matchAll(/\{(F\d+)\}/g)].map((q) => q[1]);
      if (ids.length !== 1) continue;
      const f = facts.find((q) => q.id === ids[0]),
        v = f?.kind === "value" ? timeOf(f) : undefined,
        here = whenIn(R, when, clause);
      if (v !== undefined && here.length === 1 && here[0] !== v)
        return `{${f!.id}} is the number for ${R.whens.find((w) => w.v === v)!.label}, and the words say ${R.whens.find((w) => w.v === here[0])!.label}`;
    }

  // "Ahead since 2021", "every year since 2021": A over B, or over all of them, at every point from there on.
  const since = /\b(?:since|from)\b/i.exec(s),
    each = /\b(?:every|each) (?:year|month|week|day|visit|stage|time|round|quarter)\b/i.exec(s),
    lead =
      /\b(ahead|led|leads?|leading|top|outs(?:old|ell\w*)|beat(?:s|en|ing)?|overt(?:ook|ake\w*|aken)|passed|in front|above|more|higher|bigger|behind|below|trail\w*|less|fewer|lower|most|highest|largest|biggest|busiest|fewest|least|lowest|smallest|quietest)\b/i.exec(
        s,
      );
  if (when && t.turned && lead && (each || (since && named.length))) {
    const down = /^(behind|below|trail|less|fewer|lower|fewest|least|lowest|smallest|quietest)/i.test(lead[0]),
      cut = lead.index,
      all = R.names.filter((n) => new RegExp(`(?<!\\w)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "i").test(s)),
      pos = (n: string) => s.toLowerCase().indexOf(n.toLowerCase());
    const a = all.filter((n) => pos(n) < cut).sort((p, q) => pos(p) - pos(q))[0] ?? who(s.slice(0, cut)),
      b = all.filter((n) => n !== a),
      from = named.length ? Math.min(...named) : -Infinity,
      after = /\bafter\b/i.test(s);
    // "The north sold less every year": less than the year before, when nobody else is named.
    if (a && !b.length && each && !named.length && /^(?:more|higher|bigger|less|fewer|lower)$/i.test(lead[0]) && !/\bthan\b/i.test(s)) {
      const own = R.whens.flatMap((w) => R.cells.find((c) => c.name === a && c.at === w.v)?.v ?? []);
      return own.every((v, i) => !i || (down ? v < own[i - 1]! : v > own[i - 1]!)) ? true : `"${lead[0]} ${each[0]}", and it wasn't`;
    }
    if (a) {
      const from2 = R.whens.filter((w) => (after ? w.v > from : w.v >= from)),
        v = (n: string, w: number) => R.cells.find((c) => c.name === n && c.at === w)?.v;
      for (const w of from2) {
        const me = v(a, w.v);
        if (me === undefined) continue;
        for (const o of b.length ? b : R.names.filter((n) => n !== a)) {
          const other = v(o, w.v);
          if (other !== undefined && (down ? me >= other : me <= other)) return `"${lead[0]}", and in ${w.label} it wasn't`;
        }
      }
      return true;
    }
  }

  // The one that stands at an end.
  const tops = [...s.matchAll(BEST)];
  let sure = false;
  // "Ward 12 was the calmest": a word for an end that isn't on the list still means one end or the other.
  const odd =
      !tops.length && at.v.small === "names" && thing && !/\{|\b(?:one of the|among the|second|third|not|never)\b/i.test(s)
        ? /\bthe (?!(?:latest|earliest|newest|forest|interest|contest|harvest|request|honest|modest|nearest|closest)\b)(?:[a-z]{2,}iest|[a-z]{2,}est|best|worst)\b/i.exec(
            s,
          )
        : null,
    oddOne = odd ? who(s) : null;
  if (odd && oddOne) {
    const v = R.cells.find((c) => c.name === oddOne)?.v,
      all = R.cells.map((c) => c.v);
    if (v !== undefined && v !== Math.max(...all) && v !== Math.min(...all)) return `"${odd[0]}", and it is at neither end`;
  }
  // "Saturday was busiest for every stall except fish": the point along the run is what stands out, thing by thing.
  if (tops.length === 1 && when && t.turned && named.length === 1 && R.names.length > 1 && !who(s.slice(0, tops[0]!.index))) {
    const h = tops[0]!,
      whole = /\b(?:every|each|all)\b/i.exec(s.slice(h.index)),
      but = /\b(?:except|apart from|but|bar|other than)\b(.*)$/i.exec(s)?.[1],
      out = but
        ? R.names.filter((n) => who(but) === n || new RegExp(`(?<!\\w)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`, "i").test(but))
        : [];
    if (whenIn(R, when, s.slice(0, h.index)).length === 1 && whole && (!but || out.length)) {
      const timed = TIMED.test(ys[0]!.unit ?? ""),
        up = h[1] ? true : h[2] ? false : h[3] ? timed : !timed,
        on = (n: string) => {
          const c = R.cells.filter((q) => q.name === n),
            me = c.find((q) => q.at === named[0])?.v,
            all = c.map((q) => q.v);
          return me === undefined ? null : me === (up ? Math.max(...all) : Math.min(...all));
        };
      const bad = R.names.find((n) => on(n) !== null && on(n) === out.includes(n));
      return bad ? `"${h[0].split(/\s/)[0]}", and ${out.includes(bad) ? `it was for ${bad} too` : `for ${bad} it wasn't`}` : true;
    }
  }
  if (tops.length === 1) {
    const h = tops[0]!,
      timed = TIMED.test(ys[0]!.unit ?? ""),
      owes =
        /^\s+(?:\w+ )?(?:loss|deficit|shortfall)\b/i.test(s.slice(h.index + h[0].split(/\s/)[0]!.length)) &&
        ys[0]!.num!.some((v, i) => t.keep[i] && v < 0),
      up = owes ? !h[1] : h[1] ? true : h[2] ? false : h[3] ? timed : !timed,
      after =
        /^(?:\s+(?!(?:by|for|on|in|at|than|when|while|and|but|of|with|from|to)\b)[a-z]+){1,3}/i.exec(
          s.slice(h.index + h[0].split(/\s/)[0]!.length),
        )?.[0] ?? "",
      noun = `${h[5] ?? ""} ${h[6] ?? ""} ${after}`.toLowerCase(),
      last = R.whens.at(-1)?.v;
    const cols = ys.length > 1 || at.v.small === "points" ? [...ys, ...(x?.num && at.v.small === "points" ? [x] : [])] : ys,
      hit = cols.filter((c) =>
        (c.say ?? c.name)
          .toLowerCase()
          .split(/[^a-z]+/)
          .some((w) => w.length > 2 && noun.includes(w.slice(0, 5))),
      ),
      use = hit.length ? hit : cols;
    // About a thing, or, with one line, about a point along it.
    const clause = s.split(/(?<=[,;])\s+(?=(?:while|and|but|with|as)\b)|\s+(?=while\b)/i).find((c) => c.includes(h[0])),
      it = thing ? ((clause && who(clause)) ?? who(s) ?? ofF(pinned, byName) ?? null) : null,
      end = (l: { k: string | number; v: number }[], me: string | number) => {
        const v = l.find((q) => q.k === me)?.v,
          all = l.map((q) => q.v);
        return v === undefined ? null : v === (up ? Math.max(...all) : Math.min(...all));
      };
    const verdict: (boolean | null)[] = [];
    // "The biggest loss" is the one furthest below nothing, and "the smallest loss" the nearest to it.
    if (owes && it !== null && !when && at.v.small === "names") {
      const me = R.cells.find((c) => c.name === it)?.v,
        all = R.cells.map((c) => c.v).filter((v) => v < 0);
      if (me !== undefined) return me === (up ? Math.max(...all) : Math.min(...all)) ? true : `"${h[0].split(/\s/)[0]}", and it isn't`;
    }
    // "Grew most" is about the change from first to last, "started fastest" about the first of them.
    const stem = s.slice(0, h.index),
      grew =
        /\b(?:(rose|grew|gained|climbed|jumped|increased|improved|(?:went|goes|gone|crept) up|warmed|up)|(fell|dropped|lost|declined|shrank|decreased|(?:went|goes|gone) down|cooled|sank|down)|(slowed)(?: down)?|(sped up|quickened))\s+(?:the\s+|by\s+the\s+)?$/i.exec(
          stem,
        ) ?? /\b(?:(raised|lifted|improved|increased)|(cut|reduced|lowered|dropped|lost))(?:\s+[a-z]+){1,4}\s+(?:by\s+)?(?:the\s+)?$/i.exec(stem),
      first = /\b(?:start(?:s|ed)?|began|begins|opened|set off)\s+(?:out\s+|off\s+)?(?:the\s+|as the\s+)?$/i.test(stem),
      end2 = /\b(?:finish(?:es|ed)?|end(?:s|ed)?|closed)\s+(?:up\s+)?(?:the\s+|as the\s+)?$/i.test(stem);
    if (
      it !== null &&
      grew &&
      /^(?:most|least|fastest|quickest|slowest)$/i.test(h[0].split(/\s/)[0]!) &&
      (when ? R.whens.length > 1 : at.v.small === "pair" && ys.length === 2)
    ) {
      const sign = grew[1] ? 1 : grew[2] ? -1 : (grew[3] ? 1 : -1) * (timed ? 1 : -1),
        far = !/^(?:least|slowest)$/i.test(h[0].split(/\s/)[0]!),
        A = when ? R.cells.filter((c) => c.at === R.whens[0]!.v) : read(t, ys[0]!, thing).cells,
        B = when ? R.cells.filter((c) => c.at === last) : read(t, ys[1]!, thing).cells;
      const d = A.flatMap((p) => {
          const o = B.find((k) => k.name === p.name);
          return o ? [{ k: p.name, v: sign * (o.v - p.v) }] : [];
        }),
        me = d.find((k) => k.k === it)?.v,
        all = d.map((k) => k.v);
      if (me !== undefined && d.length > 1) {
        if (me <= 0 || me !== (far ? Math.max(...all) : Math.min(...all.filter((q) => q > 0)))) return `"${h[0].split(/\s/)[0]}", and it isn't`;
        return true;
      }
    }
    // "Property lost the most" in a column of gains and losses: the one furthest below zero.
    if (it !== null && grew?.[2] && !when && at.v.small === "names" && ys[0]!.num!.some((v, i) => t.keep[i] && v < 0)) {
      const all = R.cells.map((c) => -c.v),
        me = R.cells.find((c) => c.name === it)?.v;
      if (me !== undefined) {
        if (-me !== (/^(?:least|slowest)$/i.test(h[0].split(/\s/)[0]!) ? Math.min(...all.filter((q) => q > 0)) : Math.max(...all)))
          return `"${h[0].split(/\s/)[0]}", and it isn't`;
        return true;
      }
    }
    if (it !== null && when && (first || end2) && !named.length)
      verdict.push(
        end(
          R.cells.filter((c) => c.at === (first ? R.whens[0]!.v : last)).map((c) => ({ k: c.name, v: c.v })),
          it,
        ),
      );
    else if (it !== null && when) {
      const w = named.length ? named : [timeOf(pinned) ?? last!];
      verdict.push(
        ...w.map((q) =>
          end(
            R.cells.filter((c) => c.at === q).map((c) => ({ k: c.name, v: c.v })),
            it,
          ),
        ),
      );
      if (!named.length) {
        const sum = new Map<string, number>();
        for (const c of R.cells) sum.set(c.name, (sum.get(c.name) ?? 0) + c.v);
        verdict.push(
          end(
            [...sum].map(([k, v]) => ({ k, v })),
            it,
          ),
        );
      }
    } else if (it !== null) {
      for (const c of use) {
        const q = read(t, c, thing);
        verdict.push(
          end(
            q.cells.map((k) => ({ k: k.name, v: k.v })),
            it,
          ),
        );
      }
      if (at.v.small === "pair" && ys.length === 2 && hit.length !== 1) {
        const a = read(t, ys[0]!, thing).cells,
          b = read(t, ys[1]!, thing).cells,
          d = a.flatMap((p) => {
            const o = b.find((k) => k.name === p.name);
            return o ? [{ k: p.name, v: o.v - p.v }] : [];
          });
        verdict.push(
          end(d, it),
          end(
            d.map((k) => ({ ...k, v: -k.v })),
            it,
          ),
        );
      }
    } else if (when && !t.turned) {
      const p = named.length === 1 ? named[0]! : timeOf(pinned);
      if (p !== undefined)
        verdict.push(
          end(
            R.cells.map((c) => ({ k: c.at!, v: c.v })),
            p,
          ),
        );
    }
    const told = verdict.filter((q) => q !== null);
    if (told.length && !told.some(Boolean)) return `"${h[0].split(/\s/)[0]}", and it isn't`;
    sure = told.length > 0;
  }

  // "Came last", "finished first": a place in a table where the biggest is the best.
  const place = /\b(?:came|comes|coming|finish(?:es|ed)|ranked|placed)\s+(?:in\s+)?(?:(first|top)|(last|bottom))\b/i.exec(s);
  if (place && !tops.length && thing && at.v.small === "names" && !TIMED.test(ys[0]!.unit ?? "")) {
    const me = who(s) ?? ofF(pinned, byName),
      v = R.cells.find((c) => c.name === me)?.v,
      all = R.cells.map((c) => c.v);
    if (v !== undefined && v !== (place[1] ? Math.max(...all) : Math.min(...all)) && v === (place[1] ? Math.min(...all) : Math.max(...all)))
      return `"${place[0]}", and it isn't`;
  }
  // A thing's own change from one point to another, beside a word for which way it went.
  const own = facts.length === 1 && ["diff", "percent"].includes(facts[0]!.kind) && facts[0]!.over === when?.name && thing ? facts[0]! : undefined,
    went = own ? moves(s, ys[0]!.unit) : [];
  if (own && went.length === 1 && who(s) !== null && !/\bthan\b/i.test(s))
    return Math.sign(own.value) === went[0]!.way ? true : `"${went[0]!.word}", and the numbers go ${own.value > 0 ? "up" : "down"}`;

  // One thing's change against another's: "eggs rose more than bread". It is the two changes that are held up, not the two prices.
  const grew =
    /\b(?:(rose|risen|grew|grown|gain(?:ed|s)?|climbed|jumped|went up|increased|improved)|(fell|fallen|dropped|lost|shrank|shrunk|sank|went down|decreased|declined)|(changed|moved|shifted))\s+(?:by\s+)?(?:(?:much|far|a lot|a little|slightly|even)\s+)?(?:(more|further)|(less))\b[^{]*?\bthan\b/i.exec(
      s,
    );
  if (grew && thing && (at.v.small === "pair" || (t.turned && when))) {
    const a1 = who(s.slice(0, grew.index + grew[0].length - 4)),
      b1 = who(s.slice(grew.index + grew[0].length)),
      rest = (n: string | null) => (n !== null && R.names.length === 2 ? (R.names.find((q) => q !== n) ?? null) : null),
      a = a1 ?? rest(b1),
      b = b1 ?? rest(a1),
      last = at.v.small === "pair" ? read(t, ys[1] ?? ys[0]!, thing).cells : [];
    const by = (n: string) => {
      const l = R.cells.filter((c) => c.name === n).sort((p, q) => (p.at ?? 0) - (q.at ?? 0)),
        p = l[0]?.v,
        q = at.v.small === "pair" ? last.find((c) => c.name === n)?.v : l.at(-1)?.v;
      return p === undefined || q === undefined ? undefined : grew[1] ? q - p : grew[2] ? p - q : Math.abs(q - p);
    };
    const p = a && by(a),
      q = b && by(b);
    if (a && b && a !== b && typeof p === "number" && typeof q === "number")
      return (grew[4] ? p > q : p < q) ? true : `"${grew[4] ?? grew[5]}", and it isn't`;
  }
  // One named thing against another: "bigger than rye".
  const than = /\b(?:than|over|against)\b/i.exec(s),
    ms = moves(s, ys[0]!.unit).filter((q) => !than || q.at < than.index);
  if (thing && than && ms.length && /\bthan\b/i.test(than[0])) {
    const a = who(s.slice(0, than.index)),
      b = who(s.slice(than.index + 4)),
      way = ms[ms.length - 1]!;
    if (a && b && a !== b) {
      const w = when ? (named[0] ?? timeOf(pinned) ?? R.whens.at(-1)!.v) : undefined,
        v = (n: string) => R.cells.find((c) => c.name === n && (w === undefined || c.at === w))?.v,
        p = v(a),
        q = v(b);
      if (p !== undefined && q !== undefined && ys.length === 1) return Math.sign(p - q) === way.way ? true : `"${way.word}", and it isn't`;
    }
  }
  return sure && !moves(s, ys[0]!.unit).filter((q) => !new RegExp(`^(?:${UP}|${DOWN})$`, "i").test(q.word)).length ? true : null;
}
export type { Said };
