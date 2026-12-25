import { normaliseUnit, plainName } from "../../num";
import { cap, has, low, number, squash } from "../kit";
import { FALSE, speaksOf, type Say } from "./shared";
import type { Col } from "../../table";
import type { Material, Table } from "../types";

/**
 * What a line could be fitted to: a column of the file, or a number for each row that the write-up says was worked out from several, a share of one column in
 * another, a gain in decibels, a score added up from its items, or a sum written out over the headings. None is taken on trust. A column that no file holds is
 * used only where the fit through it gives back the student's own numbers (fitted.ts).
 */
export type Yard = {
  name: string;
  unit?: string;
  dp: number;
  vals: (number | null)[];
  /** The columns it came from. */ of: Col[];
  /** How one row's number was worked out: "4,035 of 9,658". */ how?: (i: number) => string;
  ends?: [number, number];
  note?: string;
};

const LETTERS: Record<string, [RegExp, string]> = {
  f: [/^k?hz$/i, "Frequency"],
  t: [/^(?:s|min|h|ms|days?)$/i, "Time"],
  T: [/^(?:\u00b0?c|k|)$/i, "Temperature"],
};
/** "10^-3 s^-1" as it is said: "\u00d710\u207b\u00b3 per second". */
export function sayUnit(u: string | undefined): string | undefined {
  if (!u) return undefined;
  const up = (d: string) =>
      [...d]
        .map((c) => (c === "-" || c === "\u2212" ? "\u207b" : ("\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079"[Number(c)] ?? c)))
        .join(""),
    LONG: Record<string, string> = { s: "second", min: "minute", h: "hour" };
  if (/^(?:\u00d7\s?)?10\s?\^\s?[-\u2212]3\s*s\s?\^\s?[-\u2212]1$/.test(u.trim())) return "per 1,000 seconds";
  return squash(
    u
      .replace(/10\s?\^\s?([-\u2212]?\d+)/, (_, d: string) => `\u00d710${up(d)}`)
      .replace(/(?:^|\s|\/|\.)?([A-Za-z]{1,3})\s?\^\s?[-\u2212]1\b/g, (_, w: string) => ` per ${LONG[w] ?? w}`)
      .replace(/\b([A-Za-z]+)_per_([A-Za-z]+)\b/, "$1 per $2"),
  );
}
/** A column's heading as a reader knows it, with its unit apart: "pct_private_rent" is Private rent in %. */
const HEAD = new WeakMap<object, { name: string; unit?: string }>();
export function heading(c: Col, m: Material): { name: string; unit?: string } {
  const had = HEAD.get(c);
  if (had) return had;
  const h = headingOf(c, m);
  HEAD.set(c, h);
  return h;
}
const headingName = (n: string, m: Material): string =>
  /^[kK]['\u2032]?$/.test(n) && /\brate constants?\b/i.test(m.wrote ?? m.text) ? `Rate constant ${n.toLowerCase()}` : cap(n);
function headingOf(c: Col, m: Material): { name: string; unit?: string } {
  const raw = c.name.trim(),
    split = /^(.*?)\s*[/(\[]\s*([^()\[\]]+?)\s*[)\]]?\s*$/.exec(raw),
    unitish = (u: string) =>
      /^(?:\u00b0?[CFK]|%|10\s?\^|[\u00b5mknM]?[A-Za-z]{1,3}(?:[\s/.^\u207b\u00b9-]|$)|counts?|(?:hundred|thousand|million)s? )/.test(u) &&
      u.length < 20;
  let name = raw,
    unit = c.unit ?? undefined;
  if (split && split[1] && unitish(split[2]!)) {
    name = split[1];
    unit = unit ?? split[2];
  } else name = plainName(raw);
  // "k × 10³ / M⁻¹ s⁻¹" heads readings that are thousandths: 30.1 there is 30.1 ×10⁻³.
  const tens = /^(.+?)\s*[\u00d7x]\s*10\s?(?:\^\s?)?([\u00b2\u00b3\u2074-\u2079]|[2-9])$/.exec(name);
  if (tens)
    return {
      name: headingName(tens[1]!, m),
      unit: `\u00d710\u207b${/\d/.test(tens[2]!) ? "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079"[Number(tens[2])] : tens[2]}${unit ? ` ${unit}` : ""}`,
    };
  name = name
    .replace(/_/g, " ")
    .replace(/^Q\d+\s+/i, "")
    .trim();
  const pct = /^(?:pct|percent(?:age)?|perc)\s+(?:of\s+)?(.+)$|^(.+?)\s+(?:pct|percent)$/i.exec(name);
  if (pct) {
    name = (pct[1] ?? pct[2])!;
    unit = "%";
  }
  const mins = /^(mins?|hrs?|hours|minutes|secs?|seconds)\s+(.+)$/i.exec(name);
  if (mins) name = `${{ m: "Minutes", h: "Hours", s: "Seconds" }[mins[1]![0]!.toLowerCase()]} on ${mins[2]}`;
  if (unit === undefined) {
    const tail = /^(.+?)\s(k?g ha|t ha|mOD per min|pts|[\u00b5m]?[MgLl]|[mck]m|km ?h|mph|[um\u00b5]mol|l per 100 ?km)$/.exec(name);
    if (tail) {
      name = tail[1]!;
      unit =
        { "kg ha": "kg/ha", "t ha": "t/ha", pts: "points", kmh: "km/h", "km h": "km/h", umol: "\u00b5mol", "l per 100km": "l per 100 km" }[
          tail[2]!
        ] ?? tail[2];
    }
  }
  // The same steps under a fuller heading in the write-up's own table: "N rate (kg/ha)" for "N".
  if (name.length < 3 && c.num) {
    const mine = new Set([...c.num].filter((v) => !Number.isNaN(v)));
    for (const t of m.tables)
      for (const q of t.cols) {
        if (q === c || !q.num || q.made || mine.size < 3) continue;
        const its = new Set([...q.num].filter((v) => !Number.isNaN(v))),
          full = plainName(q.name).trim();
        if (its.size === mine.size && [...its].every((v) => mine.has(v)) && full.length > name.length + 2) {
          const h = heading(q, { ...m, tables: [] });
          return { name: h.name, unit: h.unit ?? unit };
        }
      }
  }
  // The three plant foods go by their letters on every farm and by their names everywhere else.
  const food = { N: "Nitrogen", P: "Phosphorus", K: "Potassium" }[/^[NPK]\b/.exec(name)?.[0] ?? ""];
  if (food && new RegExp(food, "i").test(m.wrote ?? m.text)) name = `${food}${name.slice(1)}`;
  const one = LETTERS[name.length === 1 ? name : name.toLowerCase() === "temp" ? "T" : ""];
  if (one && one[0].test(unit ?? "")) name = one[1];
  else {
    const code =
      /[A-Z].*[A-Z]/.test(name) && !/\s/.test(name)
        ? new RegExp(`\\b${name.replace(/[^\w]/g, "\\$&")}\\)?,?\\s+(?:was|is|as)\\s+(?:used as\\s+)?(?:the|a|an|my)\\s+([a-z]{4,})`).exec(
            m.wrote ?? m.text,
          )
        : null;
    if (code) name = `${cap(code[1]!)} (${name})`;
  }
  if (/^[CFK]$/.test(unit ?? "") && /temp/i.test(name)) unit = unit === "K" ? "K" : `\u00b0${unit}`;
  return {
    name: name
      .replace(/^k'/, "Rate constant k\u2032")
      .replace(/^k$/, "Rate constant k")
      .replace(/^./, (a) => a.toUpperCase()),
    ...(unit ? { unit: /[\s^]/.test(unit) ? sayUnit(unit) : normaliseUnit(unit) || unit } : {}),
  };
}

const nums = (t: Table): Col[] => t.cols.filter((c) => !c.made && !!c.num && c.type !== "date");
const dpOf = (v: readonly (number | null)[]): number => {
  const top = Math.max(...v.map((x) => Math.abs(x ?? 0)));
  return top >= 100 ? 1 : top >= 10 ? 2 : top >= 1 ? 3 : 5;
};
/** The columns a reading stands in, and those the write-up says it worked out of them. */
export function yards(t: Table, m: Material): Yard[] {
  const text = m.wrote ?? m.text,
    cs = nums(t),
    out: Yard[] = cs
      .filter((c) => c.type !== "order" && !/^(?:id|no|number|plot|block|row|sample|well|site|run|index)$/i.test(plainName(c.name).trim()))
      .filter((c) => c.type === "number" || new Set(c.num!).size > 4)
      .map((c) => {
        const h = heading(c, m);
        return {
          name: h.name,
          ...(h.unit ? { unit: h.unit } : {}),
          dp: c.dp,
          vals: Array.from({ length: t.n }, (_, i) => (has(c, i) ? c.num![i]! : null)),
          of: [c],
        };
      });
  const row = (cols: Col[], f: (v: number[]) => number): (number | null)[] =>
    Array.from({ length: t.n }, (_, i) => {
      if (!cols.every((c) => has(c, i))) return null;
      const v = f(cols.map((c) => c.num![i]!));
      return Number.isFinite(v) ? v : null;
    });
  // One column over another, where a sentence speaks of both and says so.
  const over = m.sentences.filter((s) => /\b(?:divid\w+|over|per|ratio|share|proportion|percent\w*|as a|out of)\b|[/\u00f7%]/i.test(s.text));
  for (const a of cs)
    for (const b of cs) {
      if (a === b || (b.type === "group" && new Set(b.num!).size < 5)) continue;
      const s = over.find((q) => speaksOf(q.text, a) && speaksOf(q.text, b));
      if (!s) continue;
      const v = row([a, b], ([p, q]) => p! / q!),
        all = v.filter((x): x is number => x !== null);
      if (all.length < 4) continue;
      const called =
          /\b(?:work(?:ed|ing)? out|calculat\w+|comput\w+|took|got|defin\w+|express\w+|measur\w+)\s+(?:the |a |each \w+'s )?([a-z][a-z' -]{2,28}?)\s+(?:as|by|from)\b/i.exec(
            s.text,
          )?.[1],
        part = all.every((x) => x >= 0 && x <= 1),
        name = called ? cap(called) : `${cap(heading(a, m).name)} over ${low(heading(b, m).name)}`,
        x = part ? v.map((q) => (q === null ? null : q * 100)) : v;
      out.push({
        name,
        ...(part ? { unit: "%" } : {}),
        dp: dpOf(x),
        vals: x,
        of: [a, b],
        how: (i) => `${number(a.num![i]!, a.dp)} ${part ? "of" : "over"} ${number(b.num![i]!, b.dp)}`,
        note: `${name} is ${low(heading(a, m).name)} divided by ${low(heading(b, m).name)}`,
      });
    }
  // What came out over what went in, in decibels.
  if (/\bdB\b|\bdecibels?\b/.test(text)) {
    const io = (re: RegExp) => cs.filter((c) => re.test(c.name.replace(/_/g, " "))),
      outs = io(/\bv?\s?out\b|\boutput\b/i),
      ins = io(/\bv?\s?in\b|\binput\b/i);
    for (const a of outs)
      for (const b of ins) {
        const v = row([a, b], ([p, q]) => (p! > 0 && q! > 0 ? 20 * Math.log10(p! / q!) : NaN));
        if (v.filter((x) => x !== null).length > 4)
          out.push({
            name: "Gain",
            unit: "dB",
            dp: 2,
            vals: v,
            of: [a, b],
            how: (i) => `${number(a.num![i]!, a.dp)} out for ${number(b.num![i]!, b.dp)} in`,
            note: "Gain is 20 log\u2081\u2080 of the output over the input",
          });
      }
  }
  out.push(...added(t, m, cs));
  out.push(...written1(t, m, cs));
  return out;
}

/** The items of a questionnaire added up, the ones worded the other way round turned first. */
function added(t: Table, m: Material, cs: Col[]): Yard[] {
  const text = m.wrote ?? m.text;
  if (!/\b(?:score|total|scale|add(?:ed|ing) (?:them |it )?up|sum(?:med)?)\b/i.test(text)) return [];
  const at = cs.map((c) => /^(.*?[A-Za-z].*?|[A-Za-z]+)[\s_.-]*(\d{1,2})\w?$/.exec(c.code ?? c.name)),
    stems = new Map<string, { c: Col; n: number }[]>();
  cs.forEach((c, i) => {
    const q = at[i];
    if (q) (stems.get(q[1]!) ?? stems.set(q[1]!, []).get(q[1]!)!).push({ c, n: Number(q[2]) });
  });
  return [...stems.values()].flatMap((items): Yard[] => {
    if (items.length < 3 || items.length > 60) return [];
    const all = items.flatMap(({ c }) => [...c.num!].filter((v) => !Number.isNaN(v))),
      said = /\((\d)\s?(?:to|-|\u2013)\s?(\d{1,2})\s(?:each|for each|on each)/i.exec(text),
      lo = said ? Number(said[1]) : Math.min(...all),
      hi = said ? Number(said[2]) : Math.max(...all);
    if (hi - lo > 10 || hi - lo < 1 || Math.min(...all) < lo || Math.max(...all) > hi) return [];
    const turn = new Set<number>();
    m.sentences.forEach((s, k) => {
      if (!/\brevers\w*|\bother way (?:round|around)|\bturned (?:round|around)/i.test(s.text)) return;
      for (const q of [
        s.text,
        /\brevers/i.test(s.text) && !/\bitems?|questions?|statements?\b/i.test(s.text) ? (m.sentences[k - 1]?.text ?? "") : "",
      ])
        for (const f of q.matchAll(/\b(?:items?|questions?|statements?|q)\s?((?:\d{1,2}(?:\s?,\s?|\s?(?:and|&)\s?)?)+)/gi))
          for (const d of f[1]!.matchAll(/\d+/g)) turn.add(Number(d[0]));
    });
    const cols = items.map((q) => q.c),
      v = Array.from({ length: t.n }, (_, i) =>
        items.every((q) => has(q.c, i)) ? items.reduce((n, q) => n + (turn.has(q.n) ? lo + hi - q.c.num![i]! : q.c.num![i]!), 0) : null,
      ),
      means = /\bhigher (?:score|total|number)s?\b[^.;]{0,30}?\bmeans?\s+(?:a |an )?([a-z][^.;,)]{2,30})/i.exec(text)?.[1],
      names = [
        ...text.matchAll(
          /\b(?!(?:mean|average|total|median|higher|lower|the|my|a|this|that|each|reverse|overall)\b)([a-z-]{3,14} (?:score|scale|index))\b/gi,
        ),
      ].map((q) => q[1]!.toLowerCase()),
      best = names.sort((a, b) => names.filter((q) => q === b).length - names.filter((q) => q === a).length)[0],
      ends: [number, number] = [lo * items.length, hi * items.length];
    return [
      {
        name: `${cap((best ?? "score").replace(/scale$/, "score"))}${means ? `, higher means ${means.trim()}` : ""}`,
        dp: 0,
        vals: v,
        of: cols,
        ends,
        how: (i) =>
          `${items.length} answers added up${turn.size ? ", with the turned ones turned back" : ""}: ${items.map((q) => (turn.has(q.n) ? lo + hi - q.c.num![i]! : q.c.num![i]!)).join(" + ")}`,
        note: `Each score is ${items.length} answers added up${turn.size ? `, with ${[...turn].sort((a, b) => a - b).join(" and ")} turned round first` : ""}`,
      },
    ];
  });
}

type Node = (i: number) => number;
/** A sum typed out over the headings or in the write-up, "yield t/ha = kg x (100 - MC)/85 / area x 10", worked out for every row. */
function written1(t: Table, m: Material, cs: Col[]): Yard[] {
  const lines = [...(t.over ?? []), ...(m.wrote ?? m.text).split(/\n/)].filter((l) => /=/.test(l) && l.length < 220 && /[a-z]/i.test(l)),
    out: Yard[] = [];
  for (const l of lines) {
    const [left, ...rest] = l.split("=");
    if (rest.length !== 1 || !left || !/[x*\u00d7/+\u2212-]/.test(rest[0]!)) continue;
    const right = rest[0]!.replace(/\.\s*$/, ""),
      tokens = [...right.matchAll(/\d+(?:\.\d+)?|[()+*/\u00d7\u00f7\u2212-]|[A-Za-z%][A-Za-z%_]*(?:\s(?!x\s)[A-Za-z%_]+)*/g)]
        .map((q) => q[0])
        .flatMap((w) => (/^x$/i.test(w) ? ["*"] : / x$/.test(w) ? [w.slice(0, -2), "*"] : [w]));
    const names = [...new Set(tokens.filter((w) => /^[A-Za-z%]/.test(w)))];
    if (!names.length || names.length > 5) continue;
    const like = (w: string): Col[] => {
        const l1 = w.toLowerCase(),
          q = cs
            .map((c) => {
              const n = plainName(c.name).toLowerCase().replace(/_/g, " "),
                own = n.split(/\s+/);
              return {
                c,
                n:
                  n === l1 || c.unit?.toLowerCase() === l1
                    ? 3
                    : own.includes(l1) || l1.split(/\s+/).every((p) => own.some((o) => o.startsWith(p.slice(0, 5))))
                      ? 2
                      : l1.length <= 3 && own[0]?.[0] === l1[0]
                        ? 1
                        : 0,
              };
            })
            .filter((x) => x.n),
          top = Math.max(0, ...q.map((x) => x.n));
        return q.filter((x) => x.n === top).map((x) => x.c);
      },
      maps = names.map(like);
    if (maps.some((q) => !q.length) || maps.reduce((n, q) => n * q.length, 1) > 32) continue;
    let ways: Col[][] = [[]];
    for (const q of maps) ways = ways.flatMap((w) => q.filter((c) => !w.includes(c)).map((c) => [...w, c]));
    for (const w of ways) {
      const f = parsed(tokens, (n) => {
        const c = w[names.indexOf(n)]!;
        return (i) => (has(c, i) ? c.num![i]! : NaN);
      });
      if (!f) continue;
      const vals = Array.from({ length: t.n }, (_, i) => {
          const v = f(i);
          return Number.isFinite(v) ? v : null;
        }),
        unit = /(\S+\/\S+|%)/.exec(left)?.[1],
        name = squash(left.replace(unit ?? "\u0000", " "))
          .replace(/^(?:the|note:?)\s+/i, "")
          .replace(/\s\d.*$|\s(?:at|in|as)\s.*$/i, "");
      if (!name || name.length > 40 || vals.filter((v) => v !== null).length < 4) continue;
      out.push({
        name: cap(name),
        ...(unit ? { unit } : {}),
        dp: 2,
        vals,
        of: w,
        note: `${cap(name)} is worked out as the file says: ${squash(right)}`,
      });
    }
  }
  return out;
}
function parsed(tokens: string[], of: (n: string) => Node): Node | null {
  let k = 0;
  const atom = (): Node | null => {
      const w = tokens[k++];
      if (w === undefined) return null;
      if (w === "(") {
        const e = sum();
        return tokens[k++] === ")" ? e : null;
      }
      if (/^\d/.test(w)) return () => Number(w);
      if (/^[-\u2212]$/.test(w)) {
        const e = atom();
        return e && ((i) => -e(i));
      }
      return /^[A-Za-z%]/.test(w) ? of(w) : null;
    },
    chain = (next: () => Node | null, ops: RegExp, act: (o: string, a: number, b: number) => number) => (): Node | null => {
      let a = next();
      while (a && k < tokens.length && ops.test(tokens[k]!)) {
        const o = tokens[k++]!,
          b = next(),
          left = a;
        if (!b) return null;
        a = (i) => act(o, left(i), b(i));
      }
      return a;
    };
  const times = chain(atom, /^[*/\u00d7\u00f7]$/, (o, a, b) => (/[*\u00d7]/.test(o) ? a * b : a / b)),
    sum: () => Node | null = chain(times, /^[+\u2212-]$/, (o, a, b) => (o === "+" ? a + b : a - b));
  const e = sum();
  return e && k === tokens.length ? e : null;
}

/**
 * The rows the write-up says it left out of a fit: a row it calls by name ("well B5"), one with the largest or smallest value of its column where the sentence, or the one before
 * it, gives that very value ("typed 600 minutes"), and the people who didn't agree to take part.
 */
export function leftOut(t: Table, m: Material, says: readonly Say[]): { row: number; why: string }[] {
  const out = new Map<number, string>(),
    gone = /\b(?:left (?:\w+ ){0,3}out|exclud\w+|remov\w+|omit\w*|dropp?ed|discard\w*|took (?:\w+ ){0,3}out|not (?:used|included))\b/i;
  for (let i = 0; i < t.n; i++) if (t.keep[i] === 0) out.set(i, t.left.find((l) => l.row === i)?.why ?? "");
  m.sentences.forEach((s, k) => {
    if (!gone.test(s.text) && !(FALSE.test(s.text) && /\bout of (?:the|that|this) fit\b/i.test(s.text))) return;
    const near = [k, k - 1],
      names = /\b(?:it|them|that|this|those|both)\b/i.test(s.text) ? `${m.sentences[k - 1]?.text ?? ""} ${s.text}` : s.text;
    for (const c of t.cols) {
      if (c.made) continue;
      if (c.type === "label")
        for (let i = 0; i < t.n; i++) {
          const w = c.raw[i]!;
          if (w && w.length < 24 && /\d|^[A-Z]/.test(w) && new RegExp(`(?<![\\w-])${w.replace(/[^\w\s]/g, "\\$&")}(?![\\w-])`).test(names))
            out.set(i, s.text);
        }
    }
    for (const c of nums(t)) {
      if (c.type !== "number") continue;
      const v = [...c.num!].filter((x) => !Number.isNaN(x)),
        hi = Math.max(...v),
        lo = Math.min(...v);
      for (const w of says)
        if (
          near.includes(w.k) &&
          (w.v === hi || w.v === lo) &&
          w.v !== 0 &&
          !/\b(?:leaving|left with|from|to)\s$/i.test(w.s.slice(0, w.at)) &&
          (speaksOf(w.s, c) ||
            (w.unit && c.unit === w.unit) ||
            (new RegExp(`${w.text}\\s+\\w`).test(w.s) && v.filter((x) => x === w.v).length === 1 && w.v >= 10))
        )
          for (let i = 0; i < t.n; i++) if (c.num![i] === w.v) out.set(i, s.text);
    }
    if (/\bconsent\w*/i.test(s.text))
      for (const c of t.cols)
        if (/\bconsent/i.test(c.name)) for (let i = 0; i < t.n; i++) if (/^(?:2|0|no|n|false)$/i.test(c.raw[i] ?? "")) out.set(i, s.text);
  });
  return [...out].map(([row, why]) => ({ row, why }));
}
/** Whether a write-up speaks of a column by any word of its heading, in the file or in full: its first four letters are enough. */
export function mentioned(c: Col, m: Material): boolean {
  const text = (m.wrote ?? m.text).toLowerCase(),
    h = heading(c, m).name;
  return (
    (h !== plainName(c.name) && h.length > 3 && text.includes(h.toLowerCase().slice(0, 6))) ||
    `${plainName(c.name).replace(/_/g, " ")} ${h}`
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .some((w) => w.length > 3 && !/^(?:rate|mean|total|value|number)$/.test(w) && new RegExp(`\\b${w.slice(0, 5)}`).test(text))
  );
}
