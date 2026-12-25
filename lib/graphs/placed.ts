import type { F } from "./facts";
import type { Settled } from "./card";
import { colOf, holds, tableOf } from "./choose";
import { about, marksOf, runs, stems, type At } from "./claims";
import { levelOf } from "./lines";
import type { Said } from "./text";
import { book, dayText } from "./num";
import { heldBack } from "./sure";
import { has, type Table } from "./table";
import { many } from "./reader";

/**
 * Whose number it is. A true number beside the wrong name is the easiest false sentence to write: "7D fell
 * from 91.5%" when 91.5% is 7B's. Each test names one way that happens, and each stays quiet unless the
 * words name something and the number belongs somewhere else.
 */
const DAY = /^(?:mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)$/i;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const says = (s: string, l: string) => l.length > 0 && new RegExp(`(?<![\\w.])${esc(l)}${DAY.test(l) ? "[a-z]*" : ""}(?!\\w|\\.\\d)`, "i").test(s);
const named = (t: Table, col: string, s: string): string[] => {
  const c = colOf(t, col);
  return c ? [...new Set(c.levels ?? c.raw.filter((r, i) => t.keep[i] && r))].filter((l) => /[a-z]/i.test(l) && says(s, l)) : [];
};
const at0 = (f: F, col: string) => f.conds.find((c) => c.col === col && c.op === "=")?.value;
/** The stretch of a sentence one of the write-up's numbers sits in: "and at 3.2 µmol/min with it". */
function stretch(q: Said, k = 0): string {
  const s = q.where[k]?.text ?? "",
    i = s.indexOf(q.text),
    cuts = /[,;:.](?=\s|$)|\s+(?:and|but|while|against|than|to)\s+(?=\S*\s*\S*\s*\S*\s*[£$]?\d)/gi;
  if (i < 0 || (s.match(/\d[\d,.]*/g) ?? []).length === 1) return s;
  let a = 0,
    b = s.length;
  for (const c of s.matchAll(cuts)) {
    if (c.index + c[0].length <= i) a = c.index + c[0].length;
    else if (c.index >= i + q.text.length) {
      b = Math.min(b, c.index);
    }
  }
  return s.slice(a, b);
}

const FILL = new Set(
  "the and for was are who had has have not one two all any its our out per did can but yet too now saw got get say said says that this with from were been their them they than then when what which each every more most less only some just also into over about after before during while people person".split(
    " ",
  ),
);
/** Its plain words, three letters or more, cut to five so "vegans" meets "vegan". */
const plain = (s: string) => new Set((s.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !FILL.has(w)).map((w) => w.slice(0, 5)));

export function misplaced(m: Settled, s: string, at: At, facts: F[], saids: Said[]): string | null {
  const vals = new Map<string, F | Said>([...facts.map((x) => [x.id, x] as const), ...saids.map((x) => [m.ids(x), x] as const)]);
  // A difference between two named rows belongs to those two.
  for (const f of facts)
    if (f.kind === "diff" && f.over && f.parts?.every((p) => p.kind === "value")) {
      const t = tableOf(m, f.table)!,
        has2 = f.parts.map((p) => at0(p, f.over!)).filter((l): l is string => !!l),
        say = named(t, f.over, s);
      if (has2.length === 2 && say.length === 2 && !say.every((l) => has2.includes(l)))
        return `{${f.id}} is the difference between ${has2[1]} and ${has2[0]}, and the words say ${say.join(" and ")}`;
    }
  // In a table of named things, one name in the sentence owns every number in it.
  if (at) {
    const t = tableOf(m, at.v.table)!,
      thing = t.turned?.thing ?? (at.v.small ? at.v.by : undefined),
      say = thing ? named(t, thing, s) : [],
      own = thing
        ? facts
            .filter((f) => f.table === t.id)
            .map((f) => [f, at0(f.parts?.[0] ?? f, thing), at0(f.parts?.[1] ?? f, thing)] as const)
            .filter((q) => q[1])
        : [];
    if (say.length === 1 && own.length && !own.some((q) => q[1] === say[0] || q[2] === say[0]))
      return `{${own[0]![0].id}} is the number for ${own[0]![1]}, and the words say ${say[0]}`;
  }
  // "In the first five minutes", "over the last ten years": the two readings behind the number have to stand at that end, that far apart.
  const stint =
      /\b(first|last|final|opening)\s+(\d+|[a-z]+)\s+(?:seconds?|minutes?|mins?|hours?|days?|weeks?|months?|terms?|years?|laps?|visits?)\b/i.exec(s),
    long = stint
      ? ({
          one: 1,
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
          fifteen: 15,
          twenty: 20,
          thirty: 30,
          forty: 40,
          fifty: 50,
          sixty: 60,
        }[stint[2]!.toLowerCase()] ?? Number(stint[2]))
      : NaN;
  if (stint && Number.isFinite(long))
    for (const f of facts)
      if (f.over && f.parts?.length === 2 && f.parts.every((q) => q.kind === "value")) {
        const t = tableOf(m, f.table)!,
          x = colOf(t, f.over);
        if (!x?.num) continue;
        const where = (v?: string) => {
            for (let i = 0; i < t.n; i++) if (t.keep[i] && (x.raw[i] === v || String(x.num![i]) === v)) return x.num![i]!;
            return undefined;
          },
          [a, b] = f.parts.map((q) => where(at0(q, f.over!))),
          all = [...x.num].filter((v, i) => t.keep[i] === 1 && Number.isFinite(v));
        if (a === undefined || b === undefined) continue;
        const early = /first|opening/i.test(stint[1]!);
        if (early ? Math.min(a, b) !== Math.min(...all) || Math.abs(b - a) !== long : Math.max(a, b) !== Math.max(...all) || Math.abs(b - a) !== long)
          return `{${f.id}} runs from ${Math.min(a, b)} to ${Math.max(a, b)}, and that isn't the ${stint[0].toLowerCase()}`;
      }
  // "The library was over the limit": one named row, held against the level the write-up sets.
  const side =
      /\b(over|above|past|exceed\w*|broke|topped|higher than|more than)\b|\b(under|below|within|inside|short of|less than|lower than|met|meets)\b/i.exec(
        s,
      ),
    aimed = /\b(?:limit|threshold|target|standard|goal|pass mark|cap|ceiling|benchmark)\b/i.exec(s);
  if (at && side && aimed && !/\b(?:not|never|nearly|almost|only|every\w*|all|none|but|except|while|and|from|to)\b|n['\u2019]t\b/i.test(s)) {
    const t = tableOf(m, at.v.table)!,
      y = colOf(t, at.v.y[0]),
      thing = at.v.small === "names" ? at.v.by : undefined,
      say = thing ? named(t, thing, s) : [],
      L = thing ? levelOf(m, at.v) : null;
    if (y?.num && say.length === 1 && L?.kind === "aim") {
      const c = colOf(t, thing)!,
        i = Array.from({ length: t.n }, (_, k) => k).find((k) => t.keep[k] && (c.levels ? c.levels[c.lv![k]!] : c.raw[k]) === say[0]),
        v = i === undefined ? undefined : y.num[i]!;
      if (v !== undefined && (side[1] ? v <= L.value && !/met|meets/i.test(side[0]) : /^(?:met|meets)$/i.test(side[0]) ? false : v > L.value))
        return `${say[0]} is ${v > L.value ? "over" : "not over"} ${L.text}`;
    }
  }
  // "Each extra sheet held 122 g": so much more for one more, which only a slope can say.
  const step = /\b(?:each|every) (?:extra|additional|further|added)\b|\bfor (?:each|every) \w+ more\b/i.exec(s);
  if (
    step &&
    vals.size &&
    !facts.some((f) => f.kind === "slope") &&
    !saids.some((q) => q.where.some((w) => /\b(?:each|every|per|a time|extra)\b/i.test(w.text)))
  )
    return `"${step[0]}" needs the number for one more, and this isn't it`;
  // The largest of all of them, given to one group that doesn't hold it. "Hotter than" or "below" may still use it.
  for (const f of facts)
    if (
      (f.kind === "max" || f.kind === "min") &&
      !f.conds.length &&
      !/\b(?:than|below|under|above|over|against|within|short of|all|overall)\b/i.test(s)
    ) {
      const t = tableOf(m, f.table)!,
        y = colOf(t, f.cols[0]);
      if (!y?.num) continue;
      for (const g of t.cols) {
        if (g.type !== "group" || !g.levels || g.levels.length > 8 || g.levels.some((l) => /^(?:yes|no)$/i.test(l))) continue;
        const who = about(t, g.name, s);
        if (who === null) continue;
        const k = g.levels.indexOf(who);
        let on = false;
        for (let i = 0; i < t.n; i++) if (t.keep[i] && has(y, i) && g.lv![i] === k && Math.abs(y.num[i]! - f.value) < 1e-9) on = true;
        if (!on) return `{${f.id}} isn't from ${who}`;
      }
    }
  // One number, and one group named: some of the rows behind the number have to be that group's.
  if (
    facts.length === 1 &&
    facts[0]!.conds.length &&
    !facts[0]!.parts &&
    !["slope", "link", "fit", "value"].includes(facts[0]!.kind) &&
    !/\b(?:than|against|compared|versus|vs|once|after|before|not|but)\b/i.test(s)
  ) {
    const f = facts[0]!,
      t = tableOf(m, f.table)!,
      rows = Array.from({ length: t.n }, (_, i) => i).filter(
        (i) =>
          t.keep[i] &&
          f.conds.every((c) => {
            const g = colOf(t, c.col);
            return !g || holds(g, i, c);
          }),
      );
    for (const g of t.cols) {
      if (
        g.type !== "group" ||
        g.made ||
        !g.levels ||
        g.levels.length > 8 ||
        g.levels.some((l) => /^(?:yes|no)$/i.test(l)) ||
        f.conds.some((c) => c.col === g.name && c.op !== "=") ||
        f.cols[0] === g.name
      )
        continue;
      const who = about(t, g.name, s);
      if (who !== null && rows.length && !rows.some((i) => g.levels![g.lv![i]!] === who)) return `{${f.id}} holds no rows from ${who}`;
    }
  }
  // A number the write-up gives for some answers, put to another: every sentence that holds it names groups, and never this one.
  const over = at?.v.by ?? at?.v.x;
  if (at && over) {
    const t = tableOf(m, at.v.table)!,
      who = colOf(t, over)?.levels ? about(t, over, s) : null,
      ms = who !== null ? marksOf(t, over) : [];
    if (!/\b(?:than|against|compared|versus|vs)\b/i.test(s))
      for (const q of saids) {
        const in2 = q.where.filter((w) => w.under !== "table").map((w) => ms.filter((l) => l.re?.test(w.text)).map((l) => l.level));
        if (in2.length && in2.every((l) => l.length > 0 && !l.includes(who!)))
          return `{${m.ids(q)}} is the number for ${in2[0]!.join(" and ")}, and the words say ${who}`;
      }
  }
  // With no rows behind it: a word of the title that the write-up keeps for another number out of the same total.
  if (!at) {
    const used = saids.filter((q) => q.where.length),
      title = plain(s.replace(/\{[^}]*\}/g, " ")),
      mine = new Set(used.flatMap((q) => q.where.flatMap((_, k) => [...plain(stretch(q, k))]))),
      kin = m.said.filter(
        (o) =>
          !used.includes(o) &&
          used.some(
            (q) =>
              (q.of !== undefined ? q.of === o.of : o.of === undefined && q.unit === "%" && o.unit === "%") ||
              (q.of === undefined && o.of === undefined && !!q.unit && q.unit === o.unit && q.where.some((w) => o.where.includes(w))),
          ),
      ),
      theirs = new Set(kin.flatMap((o) => o.where.flatMap((_, k) => [...plain(stretch(o, k))])));
    // The sentence the number came from has a name of its own that the title leaves out, and the title has the other's.
    if (
      [...mine].some((w) => !theirs.has(w) && !title.has(w)) &&
      !/\b(?:not|than|over|beat\w*|above|below|against|ahead|before|behind|but|and|while)\b/i.test(s)
    )
      for (const o of kin) {
        const w = [...plain(stretch(o))].find((k) => title.has(k) && !mine.has(k));
        if (w) return `the write-up gives ${o.text}${o.of ? ` of ${o.of}` : ""} beside "${w}", not ${used[0]!.text}`;
      }
    // "From" the untreated one "to" the treated one, whichever is bigger.
    for (const r of runs(s, vals)) {
      const [a, b] = r.ids.map((id) => vals.get(id)!),
        none = (x: F | Said) =>
          "where" in x &&
          Array.isArray(x.where) &&
          (x as Said).where.some((_, k) => /\b(?:without|before|untreated|no|baseline|control|placebo)\b/i.test(stretch(x as Said, k)));
      if (/\bfrom\s*(?:\w+\s+)?$/i.test(r.head) || /\bfrom\s*(?:\w+\s+)?$/i.test(r.gap)) {
        const [from, to] = r.from === a!.value ? [a!, b!] : [b!, a!];
        if (none(to) && !none(from)) return `it runs backwards: ${to.text} came first`;
      }
    }
  }
  return null;
}
/** "5 of 9 came after the fire" where the fire is one of the five: a line under the picture says so. */
export function countsItself(m: Settled, title: string, at: At, f: F | undefined): string | null {
  if (
    !f ||
    at?.v.form !== "dated" ||
    !/\b(?:after|since|following|once)\b/i.test(title) ||
    !/\{F\d+\}|\d|most|bunch/i.test(title) ||
    afterThat(m, title, at, [f])
  )
    return null;
  const from = /(\d{4}-\d\d-\d\d)/.exec(f.where ?? "")?.[1],
    t = tableOf(m, at.v.table)!,
    x = colOf(t, at.v.x),
    label = t.cols.find((c) => c.type === "label" || (c.type === "group" && c !== x)),
    want = stems(title);
  if (!from || !x?.num || !label) return null;
  const d = Date.parse(from) / 864e5,
    first = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && x.num![i] === d);
  return first.some((i) => [...stems(label.raw[i]!)].filter((w) => want.has(w)).length >= 1)
    ? `The ${f.value} ${many(t.rowName)} picked out include ${dayText(d, x.grain ?? "day")} itself`
    : null;
}
/** "5 of 7 came after the vote", held against the dates: strictly after, unless the vote opens the bunch. */
export function afterThat(m: Settled, s: string, at: At, facts: F[]): string | null {
  if (at?.v.form !== "dated") return null;
  const t = tableOf(m, at.v.table)!,
    x = colOf(t, at.v.x),
    label = t.cols.find((c) => c.type === "label" || (c.type === "group" && c !== x)),
    hit = /\b(after|since|once|following|before)\b\s+(.*)$/i.exec(s),
    n = facts.find((f) => f.kind === "count" || f.kind === "top");
  if (!x?.num || !label || !hit || !n) return null;
  const want = stems(hit[2]!),
    fit = Array.from({ length: t.n }, (_, i) => i)
      .filter((i) => t.keep[i])
      .map((i) => ({ i, q: [...stems(label.raw[i]!)].filter((w) => want.has(w)).length }))
      .filter((q) => q.q >= 2)
      .sort((a, b) => b.q - a.q);
  // Two dates in one sentence make two rows with the same words, so the claim only has to fit one of them.
  const best = fit.filter((q) => q.q === fit[0]!.q),
    wrong = best.map((q) => against(x.num![q.i]!));
  if (!best.length || new Set(best.map((q) => label.raw[q.i])).size > 1 || wrong.includes(null)) return null;
  return wrong[0]!;
  function against(d: number): string | null {
    const back = /before/i.test(hit![1]!),
      count = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(x!, i) && (back ? x!.num![i]! < d : x!.num![i]! > d)).length,
      edge = [...(n!.where ?? "").matchAll(/\d{4}-\d\d-\d\d/g)].map((q) => Date.parse(q[0]) / 864e5);
    // The bunch may open with the thing itself; the picture then says the count takes it in.
    return n!.value === count ||
      (n!.value === count + 1 && edge.includes(d)) ||
      (edge.some((e) => e >= d) && !back && edge.length === 2 && n!.value <= count)
      ? null
      : `{${n!.id}} isn't the number ${back ? "before" : "after"} that: it is ${count}`;
  }
}

const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  day = (y: number, mo: number, d: number) => Date.UTC(y, mo, d) / 864e5;
const WHEN =
  /\b(?:(\d{1,2})(?:st|nd|rd|th)?(?: of)? )?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*,? ((?:1[0-9]|20)\d\d)\b|\b((?:1[0-9]|20)\d\d)\b/gi;
type Spell = { a: number; b: number; said: string };
const spells = (s: string): Spell[] =>
  [...s.matchAll(WHEN)].map((q) => {
    if (q[4]) return { a: day(+q[4], 0, 1), b: day(+q[4] + 1, 0, 1) - 1, said: q[4] };
    const mo = MON.indexOf(q[2]!.slice(0, 3).toLowerCase()),
      y = +q[3]!;
    return q[1]
      ? { a: day(y, mo, +q[1]), b: day(y, mo, +q[1]), said: dayText(day(y, mo, +q[1]), "day") }
      : {
          a: day(y, mo, 1),
          b: day(y, mo + 1, 1) - 1,
          said: `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][mo]} ${y}`,
        };
  });
const COUNTS: Record<string, number> = book({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  twenty: 20,
});
/** The row a title's event is, when the table gives it a date of its own. */
export function eventRow(t: Table, xName: string, title: string): number {
  const label = t.cols.find((c) => c.type === "label" || (c.type === "group" && c.name !== xName)),
    want = stems(/\b(?:after|since|once|following|before|from)\b\s+(.*)$/i.exec(title)?.[1] ?? "");
  if (!label) return -1;
  const fit = label.raw
      .map((r, i) => ({ i, q: t.keep[i] ? [...stems(r)].filter((w) => want.has(w)).length : 0 }))
      .filter((k) => k.q > 0)
      .sort((a, b) => b.q - a.q),
    top = fit.filter((k) => k.q === fit[0]!.q);
  // Two of its words, or half of them when no other row has any: "the mill fire" is the day the shed at the mill burned.
  return top.length === 1 && (top[0]!.q >= Math.min(2, want.size) || (fit.length === 1 && top[0]!.q * 2 >= want.size)) ? top[0]!.i : -1;
}
/**
 * "Most letters came after the May 1912 notice", counted against the dates. What stands on the day itself
 * isn't after it. When only counting it in makes the claim true, the title says "from May 1912 on" instead.
 */
export function sinceThat(
  m: Settled,
  t: Table,
  xName: string,
  title: string,
  fill: (s: string) => string = (q) => q,
): { value: number; of: number; from: number; to: number; title: string; said: string; back: boolean } | { bad: string } | null {
  const x = colOf(t, xName),
    hit = /\b(after|since|following|from|before)\b\s+(.*)$/i.exec(title);
  if (!x?.num || !hit) return null;
  const rest = hit[2]!,
    want = [...stems(rest.replace(WHEN, " "))];
  let on = spells(rest)[0];
  const near = m.sentences
    .filter((s) => s.under !== "table" && want.some((w) => stems(s.text).has(w)))
    .flatMap((s) => spells(s.text))
    .filter((q) => q.a === q.b && (!on || (q.a >= on.a && q.a <= on.b)));
  if (!on || on.a !== on.b) {
    const one = new Set(near.map((q) => q.a));
    if (one.size === 1) on = { ...near[0]!, said: on?.said ?? near[0]!.said };
  }
  // Or the event is one of the rows: "after the mill fire", where the fire has its own date in the table.
  const own = eventRow(t, x.name, title);
  if (own >= 0) on = { a: x.num[own]!, b: x.num[own]!, said: rest.replace(/[.,;].*$/, "") };
  if (!on || (own >= 0 && /\b(?:in|over|during) the (?:\w+ )?(?:days|weeks|months|years|decades?)\s*$/i.test(title.slice(0, hit.index)))) return null;
  const rows = Array.from({ length: t.n }, (_, i) => i).filter((i) => t.keep[i] && has(x, i)),
    span = (i: number): Spell => spells(x.raw[i] ?? "")[0] ?? { a: x.num![i]!, b: x.num![i]!, said: "" },
    S = rows.map(span),
    n = rows.length;
  if (n < 3) return null;
  const back = /before/i.test(hit[1]!),
    from = /from|since/i.test(hit[1]!),
    past = S.filter((q) => (back ? q.b < on!.a : q.a > on!.b)).length,
    off = S.filter((q) => (back ? q.b <= on!.b : q.a >= on!.a)).length,
    unsure = S.filter((q) => (q.a < on!.a && q.b > on!.b) || (q.a === on!.a && q.b > on!.b && on!.a === on!.b)).length;
  const head0 = title.slice(0, hit.index),
    head = fill(head0),
    most = /\b(?:most|the majority|more than half)\b/i.test(head),
    num = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)\b/i.exec(head.replace(WHEN, " ")),
    k = num ? (COUNTS[num[1]!.toLowerCase()] ?? Number(num[1])) : undefined,
    all = /\b(?:all|every)\b/i.test(head),
    fits = (q: number) => (k !== undefined ? q === k : most ? q * 2 > n : all ? q === n : q > 0);
  const dates = S.map((q) => q.a).sort((a, b) => a - b),
    end = back ? on.a : dates.at(-1)!,
    make = (value: number, a: number, title2: string) => ({
      value,
      of: n,
      from: back ? dates[0]! : a,
      to: back ? on!.a - (value === off ? 0 : 1) : end,
      title: title2,
      back,
      said: `${back ? "before" : value === past && !from ? "after" : "from"} ${on!.said}${back || (value === past && !from) ? "" : " on"}`,
    });
  if (from ? fits(off) : fits(past) && !unsure) return make(from ? off : past, from ? on.a : (dates.find((d) => d > on!.b) ?? on.b), title);
  if (!from && !back && fits(off) && !unsure) {
    const tidy = head0
      .replace(/[\s,]+$/, "")
      .replace(/\b(?:(?:were|was|are|is) (?:all )?(?:sent|written|made|dated)|came?|comes?|happened|fell|falls?|took place)$/i, "date");
    return make(off, on.a, `${tidy} from ${on.said} on${heldBack(rest)}`);
  }
  return { bad: `${past} of ${n} ${back ? "came before" : "came after"} it${off !== past ? `, and ${off} with the day itself` : ""}` };
}
