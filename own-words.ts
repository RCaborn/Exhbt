import { inside, printed } from "./laid";
import { measured } from "./measure";
import { squash } from "./num";
import type { Cell, Copied } from "./plan";
import { PLOT_LIMITS } from "./recipe";

/**
 * Code's own title, where the student's can't stand. "Daylight factor by distance" only names the columns, which the picture has already: a stranger learns nothing. So it
 * says what the marks show, in the numbers that are printed: where a line starts and ends, which row came highest, which gap is widest. It never says why, nor what is better.
 */
const words = (s: string) => s.trim().split(/\s+/).length,
  cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
  low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s),
  WHEN =
    /^(?:(?:the )?(?:start|end|baseline)|before|after|(?:week|day|month|year|visit|round|term|session|lap|quarter|age|hour)\b.*|(?:before|after) .*|.*\b(?:minutes?|hours?|days?|weeks?|months?|years?)|.*\b(?:1[0-9]|20)\d\d\b.*)$/i,
  TIMED = /^(?:before|after)\b/i;
type Own = { name: string; c: Cell };
export function statement(p: Copied, text = ""): string | null {
  /* "Water bottle, £8" beside "Headphones, £80" is the water bottle. */
  const heads = [p.rows.map((r) => r.name), p.across.map((a) => a.name)].map((l) => {
      const h = l.map((n) => n.replace(/\s*(?:,(?!\d)|\().*$/, "").trim());
      return new Map(l.map((n, k) => [n, h[k]!.length > 2 && new Set(h).size === l.length ? h[k]! : n]));
    }),
    name = (n: string) => inside(squash(heads[0]!.get(n) ?? heads[1]!.get(n) ?? n), text),
    say = (c: Cell) => printed(c, p.unit),
    M = cap(
      squash(
        (p.measure || "")
          .replace(/,\s.*$/, "")
          .replace(/\s*\([^)]*\)/g, "")
          .replace(/^(?:the )?(?:median|mean|average)\s+(?:of\s+)?/i, ""),
      ),
    ),
    many = /[a-z]{2,}(?<!s)s$/.test(M.split(/\s+(?:per|of|in|for|at)\s+/)[0] ?? ""),
    be = many ? "were" : "was",
    unit = (n: string) => (p.acrossUnit && /^[\d.,]+$/.test(n) ? `${n}${/^[%°]/.test(p.acrossUnit) ? "" : " "}${p.acrossUnit}` : n),
    where = (n: string) =>
      TIMED.test(n)
        ? low(n)
        : /^(?:the )?(?:start|end|baseline)$/i.test(n)
          ? `at ${low(n).replace(/^(?:the )?(start|end)$/, "the $1")}`
          : /\b(?:1[0-9]|20)\d\d/.test(n)
            ? `in ${name(n)}`
            : `at ${name(unit(n))}`,
    /* "Day" beside "Night" is a shift, and "Day" by itself says no time. */ forWhom = (n: string) =>
      WHEN.test(n) && !/^(?:day|week|month|year|term|season)$/i.test(n.trim()) ? where(n) : `for ${name(n)}`;
  /** The one row at the top, or null where two of them share it. */
  const top = (l: Own[]): Own | null => {
      const s = [...l].sort((a, b) => b.c.v - a.c.v);
      return s.length > 1 && s[0]!.c.v > s[1]!.c.v && !s[0]!.c.bound && say(s[0]!.c) !== say(s[1]!.c) ? s[0]! : null;
    },
    column = (j: number): Own[] => p.rows.flatMap((r) => (r.cells[j] ? [{ name: r.name, c: r.cells[j]! }] : [])),
    tops = (l: Own[], what = "", alone = false): string[] => {
      const a = top(l),
        b = top(l.map((o) => ({ ...o, c: { ...o.c, v: -o.c.v } }))),
        foot = b && l.find((o) => o.name === b.name),
        high = Math.max(...l.map((o) => o.c.v)),
        level = l.filter((o) => o.c.v === high);
      if (a)
        return [
          ...(foot && l.length > 2 && !what && !alone
            ? [`${cap(name(a.name))} came highest, at ${say(a.c)}, and ${name(foot.name)} lowest, at ${say(foot.c)}`]
            : []),
          `${cap(name(a.name))} ${what ? `had the highest ${what}` : "came highest"}, at ${say(a.c)}`,
          `Highest: ${name(a.name)}, at ${say(a.c)}`,
        ];
      if (level.length === l.length && l.length > 1) return [`${l.length === 2 ? "Both" : `All ${l.length}`} came to ${say(level[0]!.c)}`];
      return level.length > 1
        ? [
            `${cap(name(level[0]!.name))} and ${name(level[1]!.name)} came highest, at ${say(level[0]!.c)}`,
            `${level.length} of the ${l.length} share the highest, ${say(level[0]!.c)}`,
          ].slice(level.length === 2 ? 0 : 1)
        : [];
    };
  const tries = (): string[] => {
    const one = p.rows.length === 1 ? p.rows[0]! : null;
    if (p.kind === "dates") {
      const d = [...column(0)].sort((a, b) => a.c.v - b.c.v);
      return d.length > 1
        ? [`${cap(name(d[0]!.name))} came first and ${name(d.at(-1)!.name)} last`, `First of the ${d.length}: ${name(d[0]!.name)}`]
        : [];
    }
    if (p.kind === "shares") {
      const l = p.rows
        .flatMap((r) => (r.cells[0] && r.cells[1]?.v ? [{ name: r.name, a: r.cells[0], b: r.cells[1], s: r.cells[0].v / r.cells[1].v }] : []))
        .sort((a, b) => b.s - a.s);
      if (!l.length) return [];
      const of = `${l[0]!.a.text} of ${l[0]!.b.text}`;
      return l.length === 1
        ? [`${M} ${be} ${of}`, `It came to ${of}`]
        : l[0]!.s - l[1]!.s > 0.005
          ? [`${cap(name(l[0]!.name))} had the largest share, ${of}`]
          : [`${cap(name(l[0]!.name))} and ${name(l[1]!.name)} came level, at ${of} and ${l[1]!.a.text} of ${l[1]!.b.text}`];
    }
    if (p.kind === "cloud") {
      const h = measured(p.across[1]?.name ?? ""),
        l = column(1),
        a = top(l);
      return a && h.name ? [`${cap(name(a.name))} had the highest ${low(h.name)}, at ${printed(a.c, h.unit)}`] : [];
    }
    if (p.kind === "whole" || (one && p.across.length > 1 && p.kind === "dots")) {
      const l = (one ?? p.rows[0])!.cells.flatMap((c, j) => (c && p.across[j] ? [{ name: p.across[j]!.name, c }] : []));
      return tops(l, "", p.kind === "whole").map((t) =>
        p.kind === "whole" ? t.replace("came highest, at", "was the largest part, at").replace(/^Highest:/, "Largest part:") : t,
      );
    }
    if (p.kind === "lines") {
      const run = (r: Copied["rows"][number]) => r.cells.flatMap((c, j) => (c && p.across[j] ? [{ name: p.across[j]!.name, c }] : []));
      if (one) {
        const l = run(one),
          a = l[0],
          b = l.at(-1);
        if (!a || !b || a === b) return [];
        const go = Math.sign(b.c.v - a.c.v),
          size = Math.abs(b.c.v - a.c.v),
          back = Math.max(...l.slice(1).map((x, i) => go * (l[i]!.c.v - x.c.v))),
          way = go > 0 ? "rose" : "fell",
          V = l.map((q) => q.c.v),
          span = Math.max(...V) - Math.min(...V),
          peak = l[V.indexOf(Math.max(...V))]!,
          dip = l[V.indexOf(Math.min(...V))]!,
          over = peak.c.v - Math.max(a.c.v, b.c.v),
          under = Math.min(a.c.v, b.c.v) - dip.c.v;
        // Up and then down again: the turn is what the line shows, whatever its two ends say.
        if (span > 0 && Math.max(over, under) > span * 0.15)
          return over >= under
            ? [`${M} peaked at ${say(peak.c)} ${where(peak.name)}`, `It peaked at ${say(peak.c)} ${where(peak.name)}`]
            : [`${M} ${be} lowest ${where(dip.name)}, at ${say(dip.c)}`, `Lowest ${where(dip.name)}, at ${say(dip.c)}`];
        return go && back <= size * 0.15 && say(a.c) !== say(b.c)
          ? [
              `${M} ${way} from ${say(a.c)} ${where(a.name)} to ${say(b.c)} ${where(b.name)}`,
              `${M} ${way} from ${say(a.c)} to ${say(b.c)} ${where(b.name).replace(/^(?:at|in) /, "by ")}`,
              `${go > 0 ? "Up" : "Down"} from ${say(a.c)} ${where(a.name)} to ${say(b.c)} ${where(b.name)}`,
              `${go > 0 ? "Up" : "Down"} from ${say(a.c)} to ${say(b.c)}`,
            ]
          : [`${M} ${be} ${say(a.c)} ${where(a.name)} and ${say(b.c)} ${where(b.name)}`, `It started at ${say(a.c)} and ended at ${say(b.c)}`];
      }
      const last = p.across.length - 1,
        l = [...column(last)].sort((a, b) => Number(p.strong.includes(b.name)) - Number(p.strong.includes(a.name)));
      if (l.length === 2 && p.rows.length === 2)
        return [`${cap(name(l[0]!.name))} ended at ${say(l[0]!.c)} and ${name(l[1]!.name)} at ${say(l[1]!.c)}`];
      return tops(l).map((t) => t.replace("came highest,", "ended highest,").replace(/ and (.+) lowest,/, " and $1 lowest,"));
    }
    if (p.kind === "pairs" || p.kind === "sides") {
      const [x, y] = p.across.map((a) => a.name) as [string, string];
      if (one) {
        const [a, b] = one.cells;
        return a && b ? [`${M} ${be} ${say(a)} ${forWhom(x)} and ${say(b)} ${forWhom(y)}`, `${say(a)} ${forWhom(x)}, ${say(b)} ${forWhom(y)}`] : [];
      }
      const gaps = p.rows
        .flatMap((r) => (r.cells[0] && r.cells[1] ? [{ name: r.name, a: r.cells[0], b: r.cells[1], s: Math.abs(r.cells[0].v - r.cells[1].v) }] : []))
        .sort((a, b) => b.s - a.s);
      const up = gaps.filter((g) => g.b.v > g.a.v).length,
        down = gaps.filter((g) => g.b.v < g.a.v).length,
        n = Math.max(up, down),
        them = low(p.rowsAre || "rows"),
        way = up > down ? "higher" : "lower";
      // Many people, or many things: how many went the same way says more than whichever of them went furthest.
      if (gaps.length > 5 && n >= gaps.length * 0.6)
        return [
          `${n === gaps.length ? `All ${n}` : `${n} of ${gaps.length}`} ${them} came ${way} ${forWhom(y)} than ${forWhom(x)}`,
          `${n === gaps.length ? `All ${n}` : `${n} of ${gaps.length}`} ${them} came ${way} ${forWhom(y)}`,
          `${n === gaps.length ? `All ${n}` : `${n} of ${gaps.length}`} came ${way} ${forWhom(y)}`,
        ];
      if (gaps.length === 2 && p.rows.length === 2) {
        const [r, s] = p.rows as [Copied["rows"][number], Copied["rows"][number]],
          d = [0, 1].map((j) => Math.sign(r.cells[j]!.v - s.cells[j]!.v));
        if (d[0]! * d[1]! < 0) {
          const [a, b] = d[0]! > 0 ? [r, s] : [s, r];
          return [
            `${cap(name(a.name))} came higher ${forWhom(x)}, ${name(b.name)} ${forWhom(y)}`,
            `${cap(name(a.name))} came higher on one, ${name(b.name)} on the other`,
          ];
        }
        if (gaps[0]!.s <= gaps[1]!.s * 1.0001 && d[0] && d[0] === d[1]) return [`${cap(name((d[0] > 0 ? r : s).name))} came higher both times`];
      }
      return gaps.length > 1 && gaps[0]!.s > gaps[1]!.s * 1.0001
        ? [
            `${cap(name(gaps[0]!.name))} had the widest gap: ${say(gaps[0]!.a)} ${forWhom(x)}, ${say(gaps[0]!.b)} ${forWhom(y)}`,
            `${cap(name(gaps[0]!.name))} had the widest gap, ${say(gaps[0]!.a)} against ${say(gaps[0]!.b)}`,
          ]
        : [];
    }
    if (one) return one.cells[0] ? [`${M} ${be} ${say(one.cells[0])}`] : [];
    return tops(column(0));
  };
  /** Where a number is missing, or two share the top: the highest of all that is printed. */
  const any = (): string[] => {
    if (["dates", "shares", "cloud"].includes(p.kind)) return [];
    const all = p.rows.flatMap((r) => r.cells.flatMap((c, j) => (c ? [{ name: r.name, j, c }] : []))),
      a = top(all);
    if (!a) return all.length > 1 && all.every((o) => o.c.v === all[0]!.c.v) ? [`All ${all.length} came to ${say(all[0]!.c)}`] : [];
    const j = (a as unknown as { j: number }).j,
      at = p.across.length > 1 ? ` ${forWhom(p.across[j]!.name)}` : "";
    return [`Highest: ${name(a.name)}${at}, ${say(a.c)}`, `The highest came to ${say(a.c)}`];
  };
  return (
    [...tries(), ...any()]
      .map((t) => cap(squash(t)))
      .find((t) => words(t) <= PLOT_LIMITS.titleWords && !/[?{}]|undefined/.test(t) && !/^\s*(?:was|were|fell|rose)\b/i.test(t)) ?? null
  );
}
