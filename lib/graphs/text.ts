import { book, squash, cellNumber, inBrackets, figures, isUnit, normaliseUnit, parseDay, dayNumber, monthOf, MONTH, type Grain } from "./num";
import type { RawTable } from "./read";
import { isNumberish } from "./text-tables";

/**
 * What the person's own writing says about the data: every number with its sentence, how much the
 * write-up leans on it, where it cuts time into before and after, which rows it leaves out, the
 * aims it measures against, its sources and its dates. Words only: no number is worked out here.
 */

/** Strips what could act as markup or a tag when a sentence is put into a prompt. */
export const tame = (s: string) => squash(s.replace(/[<>{}`]/g, " ").replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " "));

export type Sentence = {
  text: string;
  low: string;
  at: number;
  /** Heading it sits under, lower case. */ under: string;
  /** Said as a caution: the number in it isn't the finding. */ wary: boolean;
};
export type Said = {
  /** Its place in a table of the write-up's: which row, then which column. */ cell?: [number, number, number];
  text: string;
  value: number;
  dp: number;
  unit?: string;
  /** Its unit as the write-up writes it, where that is longer than `unit`: "kJ mol⁻¹", "per 10,000 words". */ tail?: string;
  of?: number;
  pm?: number;
  name?: string;
  figs: number;
  /** ±, an interval's end, or a test statistic: true to the material, but never the finding. */
  role: "value" | "error" | "test" | "place";
  where: Sentence[];
  quote: string;
  weight: number;
};

const WARY =
  /nearly handed|mislead|if i stopped|not quoting|first told|told the owner|describes nobody|trap|on paper|my first version|looks like nothing|would be wrong|if i'd put|if you only|hides? (it|the|something)|wouldn't (claim|trust)|not the £|that's true as arithmetic|exaggerat/i;

/** The write-up without its list of sources: volumes, pages and years are not findings. */
export function withoutSources(text: string): string {
  const lines = text.split(/\r?\n/),
    at = lines.findIndex((l) => SOURCES.test(l));
  return at < 0 ? text : lines.slice(0, at).join("\n");
}
const SOURCES = /^\s*#*\s*(\d+\.?\s*)?(references|bibliography|works cited|reference list)\s*:?\s*$/i;

export function sentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let under = "";
  const blocks: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push(para.join(" "));
    para = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) {
      flush();
      continue;
    }
    if (/^#+\s/.test(l) || /^\d+(\.\d+)*\.?\s+[A-Z][^.]{2,60}$/.test(l)) {
      flush();
      blocks.push(`#${l.replace(/^[#\d.\s]+/, "")}`);
      continue;
    }
    if (/^[-*•]\s/.test(l)) {
      flush();
      para.push(l.replace(/^[-*•]\s+/, ""));
      continue;
    }
    // A short line on its own is a cell or a label; a long one that stops mid-sentence runs on.
    if (para.length && (para[para.length - 1]!.length < 50 || (/[.!?:]$/.test(para[para.length - 1]!) && l.length < 50))) flush();
    para.push(l);
  }
  flush();
  const total = blocks.reduce((n, b) => n + b.length, 0) || 1;
  let done = 0;
  for (const b of blocks) {
    if (b[0] === "#") {
      under = b.slice(1).toLowerCase();
      done += b.length;
      out.push({ text: b.slice(1), low: under, at: done / total, under, wary: false });
      continue;
    }
    for (const s of b
      .replace(/\*\*?|__/g, "")
      .split(/(?<=[a-z\d)%"”’][.!?]["”’)]?)\s+(?=[A-Z"“(£\d])(?<!\b(?:e\.g|i\.e|vs|Fig|fig|No|no|pp?|c|approx|Dr|Mr|Mrs|Prof|St|al)\.\s+)/)) {
      const t = squash(s);
      if (t) out.push({ text: t, low: t.toLowerCase(), at: done / total, under, wary: WARY.test(t) });
      done += s.length;
    }
  }
  // "… a rise of 12.6%. If I stopped there this would be a very happy report."
  for (let i = 0; i + 1 < out.length; i++)
    if (/^(if i stopped|that's true as arithmetic|that's the number i nearly|if you only)/i.test(out[i + 1]!.text)) out[i]!.wary = true;
  return out;
}

/* ---------------- stated numbers ---------------- */

const NUM =
  /(?<![\w.,/^–-]|\d[-–])([-+−–]\s?(?=[£$€.\d]))?([£$€])?(\d{1,3}(?:,\d{3})+(?!\d)|\d+)?(\.\d+)?(?=(\s?%|\s?per ?cent\b|\s(?:percentage )?points?\b|\s?(?:[A-Za-zµ°²³£][A-Za-zµ°²³/£]{0,8}))?)(?!\d)/g;
const NOT_A_FINDING =
  /\b(fig(?:ure|\.)?|photo|table|tab\.|section|chapter|part|listing|experiment|appendix|eq(?:uation|\.)?|page|pp?\.|step|level|year|question)\s*$/i;
const SPELT: Record<string, number> = book({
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
});

/** The sentence before each one, so "Its wettest month was December" can be read as being about whoever came just before. */
const FORMER = new WeakMap<Sentence, Sentence>();
export const former = (s: Sentence) => FORMER.get(s);
/** A sentence's words, with the one before when it opens with "it" or "they". */
export const heard = (s: Sentence): string =>
  /^(it|its|they|their|both|this|these)\b/.test(s.low) && FORMER.has(s) ? `${s.low} ${FORMER.get(s)!.low} ` : `${s.low} `;
export function statedNumbers(all: Sentence[], tables: RawTable[]): Said[] {
  const out = new Map<string, Said>();
  const add = (s: Omit<Said, "where" | "quote" | "weight" | "figs">, from: Sentence, quote: string) => {
    const key = `${Math.abs(s.value)}|${s.unit ?? ""}|${s.of ?? ""}|${s.role === "value" ? "" : s.role}`,
      had = out.get(key);
    if (had) {
      had.where.push(from);
      if (!had.name && s.name) had.name = s.name;
      had.cell ??= s.cell;
      had.pm ??= s.pm;
      had.tail ??= s.tail;
      if (s.dp > had.dp) {
        had.dp = s.dp;
        had.text = s.text;
        had.figs = figures(s.text);
      }
      return;
    }
    out.set(key, { ...s, figs: figures(s.text), where: [from], quote, weight: 0 });
  };
  all.forEach((s, i) => {
    if (i && all[i - 1]!.under === s.under) FORMER.set(s, all[i - 1]!);
  });
  for (const s of all) {
    const t = s.text;
    NUM.lastIndex = 0;
    for (let m = NUM.exec(t); m; m = NUM.exec(t)) {
      if (!m[3] && !m[4]) {
        NUM.lastIndex = m.index + 1;
        continue;
      }
      const before = t.slice(0, m.index),
        end = m.index + m[0].length,
        after = t.slice(end);
      if (NOT_A_FINDING.test(before)) continue;
      const digits = (m[3] ?? "").replace(/,/g, "") + (m[4] ?? ""),
        bare = Number(digits);
      const next = (m[5] ?? "").trim();
      const pm = /^\s*(?:±|\+\/-)\s*(\d*\.?\d+)/.exec(after),
        rest = pm ? after.slice(pm[0].length) : after,
        long = m[2] ? undefined : tailAfter(rest);
      const large =
          m[2] === "£"
            ? /^\s?(m|k|bn|million|billion)\b/i.exec(rest)?.[1]!.toLowerCase().replace("million", "m").replace("billion", "bn")
            : undefined,
        unit = m[2]
          ? m[2] + (large ?? "")
          : /^(%|per ?cent)$/i.test(next) || (pm && /^\s?%/.test(rest))
            ? "%"
            : /points?$/i.test(next)
              ? "points"
              : long
                ? long.unit
                : unitAfter(rest);
      if (!m[2] && !m[4] && !m[3]?.includes(",") && !unit && /^(1[4-9]|20)\d\d$/.test(digits)) continue; // a year
      if (new RegExp(`^\\s?(st|nd|rd|th)?\\s(of\\s)?${MONTH}\\b`, "i").test(after) || new RegExp(`${MONTH}\\s$`, "i").test(before)) continue; // a day of the month
      if (/^s\b/.test(after) && digits.length === 4) continue; // the 1870s
      if (/^\s?%?\s?(ci\b|confidence|of requests|interval)/i.test(after) && /^9[059]$/.test(digits)) continue; // "95% CI"
      if (/^\s*[:/]\s*\d/.test(after) || /\d\s*[:/]\s*$/.test(before)) continue; // a time, a ratio, a fraction
      const minus = !!m[1] && /[-−–]/.test(m[1]) && !/\d\s?$/.test(before);
      const value = minus ? -bare : bare,
        dp = m[4] ? m[4].length - 1 : 0;
      const role: Said["role"] =
        /(±|\+\/-)\s*$/.test(before) || /(standard error|se|sd)\s*(of|=)?\s*$/i.test(before)
          ? "error"
          : /(\bp|\bt\s?\(\d+\)|\bf\s?\([\d, ]+\)|\bdf|\bchi\S*|\bdz?|\bz)\s*[=<>≈]\s*$/i.test(before) ||
              /\bt\($/.test(before) ||
              (/(\[|ci\s*\(?|from\s*−?[\d.]+\s*to\s*|\bci\b.{0,12}|interval.{0,24})$/i.test(before) && /95%/.test(before))
            ? "test"
            : placed(before, after)
              ? "place"
              : "value";
      const of = /^\s*(?:out )?of (?:the |my |these )?(?:first |last )?(\d[\d,]*)\b(?!\s?(?:%|[a-z]{1,2}\b))/i.exec(after)?.[1];
      const whole = of ? undefined : /\bout of (\d+) [a-z]+, (?:\d+ [a-z ]+? and )?$/i.exec(before)?.[1];
      const text = `${minus ? "−" : ""}${m[2] ?? ""}${m[3] ?? "0"}${m[4] ?? ""}${unit === "%" ? "%" : (large ?? "")}`;
      add(
        {
          text,
          value,
          dp,
          unit,
          role,
          ...(of && Number(of.replace(/,/g, "")) >= bare ? { of: Number(of.replace(/,/g, "")) } : {}),
          ...(whole && Number(whole) >= bare ? { of: Number(whole) } : {}),
          ...(pm ? { pm: Number(pm[1]) } : {}),
          ...(long ? { tail: long.tail } : {}),
        },
        s,
        quoteAround(t, m.index, end),
      );
    }
    // "Six people did it", "two of them went the applicant's way", "only one of the six"
    for (const w of t.matchAll(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+of\s+(?:the\s+)?(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\b/gi,
    )) {
      const of = SPELT[w[2]!.toLowerCase()] ?? Number(w[2]);
      const v = SPELT[w[1]!.toLowerCase()]!;
      if (v <= of) add({ text: String(v), value: v, dp: 0, of, role: "value" }, s, quoteAround(t, w.index!, w.index! + w[0].length));
    }
  }
  // "There were 18 decisions and two of them went the applicant's way"
  for (const s of all)
    for (const w of s.text.matchAll(/\b(\d+) \w+ and (one|two|three|four|five|six|seven|eight|nine|ten|\d+) of (?:them|these)\b/gi)) {
      const v = SPELT[w[2]!.toLowerCase()] ?? Number(w[2]);
      add({ text: String(v), value: v, dp: 0, of: Number(w[1]), role: "value" }, s, quoteAround(s.text, w.index!, w.index! + w[0].length));
    }
  // A file of a few finished results is the write-up's own table under another name.
  const small = tables.every((t) => t.rows.length < 10);
  tables.forEach((t, ti) => {
    if (t.from.kind === "doc-table" || (small && t.rows.every((r) => r[0] && !isNumberish(r[0]))))
      t.rows.forEach((r, ri) => {
        const rowName = isNumberish(r[0] ?? "") && t.head[0] ? `${t.head[0]} ${r[0]}` : (r[0] ?? "");
        r.forEach((c, i) => {
          if (i === 0 || !isNumberish(c)) return;
          const n = cellNumber(c, false, t.loss);
          if (!n) return;
          const head = t.head[i] ?? "",
            unit = n.unit ?? (/%/.test(c) ? "%" : (unitIn(head) ?? t.unit)),
            nm = tame([rowName, /^Column \d+$/.test(head) ? "" : head].filter(Boolean).join(", ")).slice(0, 60);
          const s: Sentence = { text: `${nm}: ${c}`, low: `${nm}: ${c} ${t.caption ?? ""}`.toLowerCase(), at: 0.5, under: "table", wary: false };
          const whole = head === "Count" && t.head[i + 1] === "Out of" ? Number(r[i + 1]) : undefined;
          if (head === "Out of" || (/^(1[4-9]|20)\d\d$/.test(c.trim()) && /year|date/i.test(head))) return;
          add(
            {
              text: (inBrackets(c) ? `\u2212${c.replace(/[()\s]/g, "")}` : c)
                .replace(/\s*\(.*\)$/, "")
                .replace(/\s*[A-Za-zµ°²³/]+$/, "")
                .trim(),
              value: n.v,
              dp: n.dp,
              unit,
              role: "value",
              name: nm,
              cell: [ti, ri, i],
              ...(whole ? { of: whole } : {}),
            },
            s,
            s.text,
          );
        });
      });
  });
  for (const s of out.values()) s.weight = leaning(s, all);
  // "The points have a gradient of 4.033, which gives g = 9.79": the headline rests on the number before it.
  const list = [...out.values()];
  for (const s of list)
    for (const w of s.where) {
      const m = /\b(which gives|giving|so g\b|and that gives|which makes|which works out)/i.exec(w.text);
      if (!m || w.wary) continue;
      const at = w.text.indexOf(s.text.replace(/^−/, ""));
      if (at < 0 || at > m.index) continue;
      const lead = Math.max(
        0,
        ...list.filter((q) => q !== s && q.where.includes(w) && w.text.indexOf(q.text.replace(/^−/, ""), m.index) > 0).map((q) => q.weight),
      );
      s.weight += lead * 0.6;
    }
  return [...out.values()].sort((a, b) => b.weight - a.weight);
}
const placed = (before: string, after: string) =>
  /\b(week|wk|day|weeks|days|run|runs|site|number|no\.?|visit|trial|session|aged|between|every|per|visits)\s*$/i.test(before) ||
  (/^\s?(to|and|-|–)\s?\d+/.test(after) && /\b(weeks?|days?|between|from|aged|runs?)\s*$/i.test(before));
const unitIn = (head: string) => {
  const m = /\(([^)]+)\)/.exec(head)?.[1];
  return m && isUnit(m) ? normaliseUnit(m) : /%/.test(head) ? "%" : undefined;
};
function unitAfter(after: string): string | undefined {
  const m = /^\s?([A-Za-zµ°£][A-Za-zµ°/£]*[²³23]?(?:\/[A-Za-z]+[²³23]?)?)(?![\w])/.exec(after);
  return m && isUnit(m[1]!) && !(m[1] === "p" || m[1] === "A" || m[1] === "K")
    ? normaliseUnit(m[1]!)
    : m?.[1] === "p" && /^p\b/.test(after)
      ? "p"
      : undefined;
}
const SYMBOL =
  /^(?:m|cm|mm|km|s|ms|h|g|mg|kg|µg|ng|mol|mmol|µmol|J|kJ|MJ|N|kN|W|kW|V|mV|A|mA|K|Pa|kPa|MPa|Hz|L|l|ml|mL|dm|°C|dB|C|T|eV|S|lx|lm|cd|rad|min|day|yr|ha)[²³23]?$/;
/** A unit of more than one part, as written: "m/s²", "kJ mol⁻¹", "m s⁻²", "W/m²K", "per 10,000 words", "a week" is left to the words. */
function tailAfter(after: string): { tail: string; unit?: string } | undefined {
  const per = /^\s?(per (?:\d[\d,]*|hundred|thousand|million)(?: [a-z]{3,}(?![a-z]*\.\w))?)/i.exec(after);
  if (per)
    return {
      tail: per[1]!.replace(
        / (?:and|in|at|for|on|from|with|when|than|but|before|after|the|by|to|compared|against|while|over|under|was|were|which|where)$/i,
        "",
      ),
    };
  const powers = /^\s?((?:[A-Za-zµ°]{1,4}[²³]?)(?:[ ·][A-Za-zµ°]{1,4}(?:⁻[¹²³]|\^?-[123]))+)(?!\w)/.exec(after);
  if (powers) {
    const w = powers[1]!.replace(/\^?-1/g, "⁻¹").replace(/\^?-2/g, "⁻²").replace(/\^?-3/g, "⁻³"),
      us = w.split(/[ ·]/);
    if (!us.every((q) => SYMBOL.test(q.replace(/⁻[¹²³]/, "")))) return undefined;
    const plain = `${us[0]}${us
      .slice(1)
      .map((q) => `/${q.replace("⁻¹", "").replace("⁻", "")}`)
      .join("")}`;
    return { tail: w, unit: normaliseUnit(plain) };
  }
  const slash = /^\s?([A-Za-zµ°]{1,4}[²³]?(?:\/(?:\d+ ?)?[A-Za-zµ°]{1,4}[²³]?(?:[A-Z])?)+)(?!\w)/.exec(after);
  if (slash && slash[1]!.split("/").every((q) => SYMBOL.test(q.replace(/^\d+ ?/, "").replace(/([²³])K$/, "$1"))))
    return { tail: slash[1]!, unit: normaliseUnit(slash[1]!) };
  return undefined;
}
const quoteAround = (t: string, a: number, b: number, max = 160) => {
  if (t.length <= max) return tame(t);
  const from = Math.max(0, Math.min(a - (max - (b - a)) / 2, t.length - max)),
    cut = t.slice(from, from + max);
  return tame(
    cut.replace(from > 0 ? /^\S*\s/ : /^/, from > 0 ? "…" : "").replace(from + max < t.length ? /\s\S*$/ : /$/, from + max < t.length ? "…" : ""),
  );
};

/** How far the write-up leans on a number: said more than once, in its summary or its conclusion, and not as a warning. */
function leaning(s: Said, all: Sentence[]): number {
  const real = s.where.filter((w) => !w.wary),
    body = real.filter((w) => w.under !== "table");
  let w = 1 + 0.4 * Math.min(3, Math.max(0, s.where.length - 1));
  const firstBlock = body.some((x) => x.at < 0.14),
    end = body.some((x) => /conclu|summary|abstract|recommend/.test(x.under) || x.low.startsWith("abstract"));
  if (end) w += 1.2;
  if (firstBlock) w += 0.6;
  if (
    body.some((x) =>
      /\b(result|average|mean|median|fell|rose|dropped|went from|went up|means|found|gives?|faster|slower|higher|lower|more|less)\b/.test(x.low),
    )
  )
    w += 0.5;
  if (!body.length && s.where.some((x) => x.under === "table")) w = Math.min(w, 1.3);
  if (s.where.some((x) => x.wary)) w *= real.length ? 0.5 : 0.25;
  if (s.role !== "value") w *= s.role === "place" ? 0.3 : 0.2;
  // How it was set up is not what was found.
  if (
    body.length &&
    body.every((x) => /method|introduction|background|material|design\b|theory|limit/.test(x.under)) &&
    !/result/.test(body[0]!.under)
  )
    w *= 0.5;
  if (all.length && s.figs <= 1 && !s.of && !(s.unit === "%" && s.value >= 10)) w *= 0.6;
  return w;
}

/** The write-up says, near this number, that nothing clearly changed. */
const NULL =
  /\b(not (?:a )?clear|(?:no|not|didn['’]t|doesn['’]t|did not) clearly|no (?:clear|significant|measurable|real|detectable|obvious|convincing) |not (?:statistically )?(?:significant|distinguishable|different)|(?:also )?not distinguishable|didn['’]t (?:clearly )?(?:change|differ|move)|did not (?:clearly )?(?:change|differ|move)|no evidence|can['’]t tell|couldn['’]t (?:find|tell)|interval includes (?:zero|nothing|no)|hardly differ|almost the same|(?:includes|crosses|spans|straddles) zero|interval (?:holds|covers|contains) zero|could be (?:just )?(?:chance|luck)|too (?:small|close) to (?:call|tell|be sure))/i;
export const saysNothing = (s: Said, all: Sentence[]) =>
  s.where.some((w) => NULL.test(w.text) || NULL.test(all[all.indexOf(w) + 1]?.text ?? "") || NULL.test(all[all.indexOf(w) - 1]?.text ?? ""));
/** "Every 5.37 days", "for all 80 hours", "all summer": how often or how long, which says nothing about each thing. "All 12 plants" does. */
export const LASTS =
  /\b(?:every|each|all|any)\s+(?:(?:the|of the|single|other)\s+)?(?:(?:\d[\d.,]*|\{[FS]\d+\}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|few)[\s-]?(?:\u00b0\s?[CF]?|(?:degrees?|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|nights?|weeks?|months?|terms?|years?|decades?|mm|cm|m|km|metres?|miles?|kilometres?|kg|g|ml|l|litres?)\b)|(?:second|minute|hour|day|night|morning|evening|week|weekend|month|term|summer|winter|spring|autumn|season|year|time)\b)|\b(?:at|after|above|in) all\b|\ball (?:along|over|round|the way|right|together)\b/gi;
/** "The phone did not lower recall": that nothing happened is the finding, and it is held against the readings as one. "Does not lower" is about every phone, so it isn't here. */
const UNDONE =
  /\b(?:did|has|have|had)(?:n['\u2019]?t| not)\s+(?:[a-z]+ly\s+)?(?:lower|raise|cut|slow|speed|change|affect|alter|improve|increase|reduce|boost|harm|hurt|help|hinder|worsen|shift|differ|make (?:a|any|much) difference)(?:e?d)?\b/i;
export const nullWords = (t: string) =>
  NULL.test(t) ||
  UNDONE.test(t) ||
  /\b(no|little|hardly any|barely any) (?:clear |real )?(?:difference|change|effect|link|sign)\b|\b(?:stayed|stays|remained|was|were|is|are|about|much|almost|exactly) (?:about |much |almost |exactly )?(?:the )?same\b|\bunchanged\b|\b(?:no odds|no (?:better|worse|faster|slower|bigger|taller|stronger|quicker) (?:\w+ )?than|equally (?:well|good|bad|fast|slow|strong|high|low|big)|(?:as|just as) (?:well|good|fast|strong|high|big) as|level with each other)\b|\bthe same (?:size|height|length|value|result|answer|number|slope|average|score)\b/i.test(
    t,
  );

/* ---------------- aims ---------------- */

const LEAST = "(?:smallest|least|minimum) (?:\\w+ )?(?:change|difference|gap|effect|improvement|gain|shift)|tolerance";
const RULE =
  "rule(?= (?:is|was|says|sets|allows|gives|states|of [\\d\\u00a3$\\u20ac]))|legal (?:limit|maximum|minimum)|safe level|cut-?off|ceiling|cap(?= (?:is|was|of))";
const AIM = new RegExp(
  `\\b(${LEAST}|${RULE}|design strength|target|limit|threshold|goal|pass mark|accepted|standard of|benchmark|guidelines?|minimum of|maximum of|at least|recommended|claimed|advertised)\\b`,
  "i",
);
/** A limit on how much a thing changes. It has a size and no side, and it only belongs on a graph of changes. */
const MOVE = "change|difference|gap|shift|move|drop|fall|reduction|cut|decrease|rise|gain|increase|improvement|effect";
const TRUST =
  /\b(?:trust|believe|count(?:s|ed)?|matters?|real|meaningful|worth|noise|chance|luck|treat(?:ed)?|call(?:ed)?|accept(?:ed)?|clear|reliabl[ey]|big enough|take (?:it )?seriously|notice(?:able|d)?)\b/i;
/** "I trust a change of 4 or more", "a drop under 3 could be chance": how far a thing has to move before it counts, and which way when the word says. */
export const trusted = (s: Said, w: Sentence): { way: 1 | -1 | 0 } | null => {
  if (!TRUST.test(w.text)) return null;
  const n = s.text.replace(/%$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    m = new RegExp(
      `\\b(${MOVE})s?\\s(?:of |by )?(?:(?:at least|under|below|less than|smaller than|more than|over|above|bigger than|within)\\s)?${n}(?![\\d]|\\.\\d)([^.;,]{0,24})`,
      "i",
    ).exec(w.text);
  if (!m) return null;
  if (
    !/\b(?:at least|under|below|less than|smaller than|more than|over|above|bigger than|within)\s\S+$/i.test(
      m[0].slice(0, m[0].length - m[2]!.length),
    ) &&
    !/\bor (?:more|less|over|under|bigger|smaller|above|below|higher|lower)\b/i.test(m[2]!)
  )
    return null;
  return { way: /^(?:drop|fall|reduction|cut|decrease)$/i.test(m[1]!) ? -1 : /^(?:rise|gain|increase)$/i.test(m[1]!) ? 1 : 0 };
};
/** "Two goes by the same person can differ by 0.03 s for no reason": how much a thing changes by itself. */
const CHANCE = (s: Said) =>
  new RegExp(
    `\\b(?:can|could|may|might|often|will) (?:differ|vary|change|move|shift|wander) (?:by )?(?:up to |as much as |about )?${s.text.replace(/%$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\d|\\.\\d)`,
    "i",
  );
export const isLeast = (s: Said) =>
  s.where.some(
    (w) =>
      trusted(s, w) ||
      CHANCE(s).test(w.text) ||
      new RegExp(`\\b(?:${LEAST})\\b[^.;]{0,40}?${s.text.replace(/%$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(w.text),
  );
/** A number the work is measured against: "a 28 day cube strength of 40 N/mm²", "the accepted 9.81". */
export const isAim = (s: Said) => !!s.unit && s.unit !== "points" && s.unit !== "%" && aimed(s);
/** The write-up says outright that this is the limit: "a target of 95%", "the 5% limit", "the limit is 6 m". A percentage, or a figure as small as 6, needs that said of it. */
export const namedAim = (s: Said) => {
  const n = s.text
      .replace(/^[£$€]/, "")
      .replace(/%$/, "")
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    w = "(?:target|limit|threshold|goal|pass mark|benchmark|guideline|standard|maximum|minimum|ceiling|cut-?off|cap|rule)";
  return s.where.some((q) =>
    new RegExp(
      `(?<!\\b(?:over|above|below|under|than|past|missed|met|beat|reached) (?:the |its |our |their )?)\\b${w}\\b(?: (?!at |with |by |in |on )\\w+){0,5} [£$€]?(?<![\\d.])${n}(?!\\d|[.,]\\d)|(?<![\\d.])${n} ?(?:%|per ?cent|[^\\s\\d,.;]{1,6}) (?:\\w+ )?${w}\\b`,
      "i",
    ).test(q.text),
  );
};
/** The same for a scale with no unit, "the safe limit of pH 4.6": only when the column's own name stands before the number. */
export const isAimOf = (s: Said, col: string, unit?: string) =>
  isLeast(s) && unit && (s.unit ? s.unit === unit : s.where.some((w) => trusted(s, w)))
    ? true
    : unit === "%"
      ? s.unit === "%" && s.of === undefined && namedAim(s) && aimed(s)
      : unit
        ? s.unit === unit && isAim(s)
        : !s.unit &&
          s.figs > 0 &&
          s.where.some((w) =>
            new RegExp(`\\b${col.replace(/[^\w ]/g, ".")}\\s+(?:of\\s+)?${s.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\d.]*\\d)`, "i").test(
              w.text,
            ),
          ) &&
          aimed(s);
/** "28 kN the design asks for", "the standard allows 40 dB": a level set by something that isn't called a target. */
const SETTER = "design|standard|code|brief|guidance|guideline|manual|specification|spec|rule|law|council|supplier|maker|recipe";
const asked = (s: Said, w: Sentence): string | null => {
  const n = s.text.replace(/%$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    m =
      new RegExp(
        `(?<![\\d.])${n}\\s?[^\\s,.;]{0,8}\\s(?:that |which )?(?:the|our|their|its)\\s(${SETTER})s?\\s(asks? for|calls? for|requires?|needs?|allows?|sets?|recommends?)\\b`,
        "i",
      ).exec(w.text) ??
      new RegExp(
        `\\b(?:the|our|their|its)\\s(${SETTER})s?\\s(asks? for|calls? for|requires?|needs?|allows?|sets?|recommends?)\\s(?:at least |at most |up to |under |over )?${n}(?![\\d]|\\.\\d)`,
        "i",
      ).exec(w.text);
  return m ? `${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1).toLowerCase()} ${m[2]!.toLowerCase()}` : null;
};
const aimed = (s: Said) =>
  s.role === "value" &&
  s.where.some((w) => {
    if (asked(s, w) || trusted(s, w)) return true;
    const n = s.text.replace(/%$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      at = new RegExp(`(?<![\\d.])${n}(?![\\d]|\\.\\d)`);
    for (const m of w.text.matchAll(new RegExp(AIM.source, "gi"))) {
      // "5.2 over the design strength" measures against the aim. It isn't the aim.
      if (/\b(over|above|below|under|than|past|from)\s+(the\s+|my\s+|its\s+)?$/i.test(w.text.slice(0, m.index))) {
        const next = w.text.slice(m.index + m[0].length, m.index + m[0].length + 14);
        if (!at.test(next) || /^\s(?:at|with|by|on|in|when|because)\b/i.test(next)) continue;
      }
      const after = /change|difference|gap|effect|improve|gain|shift|tolerance/i.test(m[0])
        ? w.text.slice(m.index + m[0].length, m.index + m[0].length + 40)
        : w.text.slice(m.index + m[0].length, m.index + m[0].length + 60).split(",")[0]!;
      if (at.test(after) || new RegExp(`(?<![\\d.])${n}\\s?\\S{0,8}\\s$`).test(w.text.slice(0, m.index))) return true;
    }
    return false;
  });
export const aimName = (s: Said) => {
  for (const w of s.where) {
    const by = asked(s, w);
    if (by) return by;
    if (trusted(s, w)) return "Smallest trusted change";
    const m = AIM.exec(w.text);
    if (!m && CHANCE(s).test(w.text)) return "Chance, up to";
    if (m) {
      const why =
        new RegExp(`^${LEAST}$`, "i").test(m[0]) && !/^tolerance$/i.test(m[0])
          ? /^ (?:that |which |I |we )(?:(?:can|could|would) )?(?:counts?|matters?|trust(?:ed)?|be trusted|is worth \w+|means anything|is real)\b/i.exec(
              w.text.slice(m.index + m[0].length),
            )?.[0]
          : undefined;
      if (why) return `Smallest change ${/trust/i.test(why) ? "trusted" : "that matters"}`;
      const name = m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase();
      if (!/^(Accepted|Expected|Required|True|Published|Claimed|Advertised|Recommended)$/.test(name)) return name;
      // "The recommended minimum is 50 cm" is a minimum, and "value" would lose that.
      const what =
        /^ ((?:daily |weekly |safe )?(?:minimum|maximum|limit|level|dose|amount|intake|rate|speed|time|distance|depth|height|width|temperature))\b/i.exec(
          w.text.slice(m.index + m[0].length),
        )?.[1];
      return `${name} ${what?.toLowerCase() ?? "value"}`;
    }
  }
  return "Aim";
};

/* ---------------- where the write-up cuts time ---------------- */

export type Cut = {
  from: number;
  to?: number;
  kind: "count" | "date" | "size";
  word: string;
  unit?: string;
  /** The sentence says something began or changed here. */ began: boolean;
  said: number;
};
const BEGAN =
  /\b(launch|went up|put up|introduc|start|began|begin|raised|rise|change|switched|installed|opened|came in|new |policy|intervention|baseline|before|after|marks|since)\w*/i;
const NOUN: Record<string, string> = book({
  wk: "week",
  wks: "week",
  weeks: "week",
  days: "day",
  runs: "run",
  trials: "trial",
  sessions: "session",
  visits: "visit",
  months: "month",
  rounds: "round",
  number: "no",
  "no.": "no",
  no: "no",
  steps: "step",
  generation: "generation",
  epochs: "epoch",
});

export function cutsIn(all: Sentence[], span: { from: number; to: number } | null): Cut[] {
  const out = new Map<string, Cut>();
  const add = (c: Omit<Cut, "said" | "began">, s: Sentence) => {
    const k = `${c.kind}|${c.word}|${c.from}|${c.to ?? ""}`,
      had = out.get(k),
      began = BEGAN.test(s.text);
    if (had) {
      had.said++;
      had.began ||= began;
    } else out.set(k, { ...c, began, said: 1 });
  };
  for (const s of all) {
    const t = s.text;
    for (const m of t.matchAll(
      /\b(weeks?|wks?|days?|runs?|trials?|sessions?|visits?|months?|rounds?|number|no\.|epochs?|steps?)\s+(\d{1,4})(?:\s*(?:to|-|–)\s*(\d{1,4}))?(?!\s*(?:%|:|\.\d))/gi,
    )) {
      const word = NOUN[m[1]!.toLowerCase()] ?? m[1]!.toLowerCase();
      add({ kind: "count", word, from: Number(m[2]), ...(m[3] ? { to: Number(m[3]) } : {}) }, s);
    }
    if (span) for (const d of datesIn(t, span)) add({ kind: "date", word: d.grain, from: d.from, ...(d.to !== undefined ? { to: d.to } : {}) }, s);
    for (const m of t.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s?(mm|cm|m|km|s|min|h|g|kg|°C)\b(?!\/)/g))
      add({ kind: "size", word: m[2]!, unit: m[2]!, from: Number(m[1]) }, s);
  }
  return [...out.values()];
}
/** Days named in a sentence, in the years the data covers when the sentence leaves the year out. */
export function datesIn(t: string, span: { from: number; to: number }): { from: number; to?: number; grain: Grain }[] {
  const out: { from: number; to?: number; grain: Grain }[] = [],
    inside = (d: number) => d >= span.from - 1 && d <= span.to + 1;
  const years = [...new Set([new Date(span.from * 864e5).getUTCFullYear(), new Date(span.to * 864e5).getUTCFullYear()])];
  const place = (day: number, mon: string, y?: string) => {
    for (const yr of y ? [Number(y)] : years) {
      const d = dayNumber(yr, monthOf(mon), day);
      if (d !== null && inside(d)) return d;
    }
    return null;
  };
  let rest = t;
  for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2})(?:\\s(${MONTH}))?\\s*(?:to|-|–|and)\\s*(\\d{1,2})\\s(${MONTH})(?:\\s(\\d{4}))?`, "gi"))) {
    const a = place(Number(m[1]), m[2] ?? m[4]!, m[5]),
      b = place(Number(m[3]), m[4]!, m[5]);
    if (a !== null && b !== null && b > a) {
      out.push({ from: a, to: b, grain: "day" });
      rest = rest.replace(m[0], " ");
    }
  }
  for (const m of rest.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s(${MONTH})(?:\\s(\\d{4}))?`, "gi"))) {
    const a = place(Number(m[1]), m[2]!, m[3]);
    if (a !== null) out.push({ from: a, grain: "day" });
  }
  for (const m of rest.matchAll(/\b(\d{4}) Q([1-4])\b/g)) {
    const d = parseDay(m[0]);
    if (d && inside(d.d)) out.push({ from: d.d, grain: "quarter" });
  }
  for (const m of rest.matchAll(/\b(first|second|third|fourth|last) quarter of (\d{4})\b/gi)) {
    const q = ["first", "second", "third", "fourth"].indexOf(m[1]!.toLowerCase());
    const d = dayNumber(Number(m[2]), (q < 0 ? 3 : q) * 3, 1);
    if (d !== null && inside(d)) out.push({ from: d, grain: "quarter" });
  }
  for (const m of rest.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)) {
    const d = parseDay(m[0]);
    if (d && inside(d.d)) out.push({ from: d.d, grain: "day" });
  }
  return out;
}

/** "Before the ruling there were 18 cases": the words after before, after or since that could name one row. */
export function namesAfter(all: Sentence[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of all)
    for (const m of s.text.matchAll(/\b(?:before|after|since|until)\s+(?:the\s+)?([A-Z][\w'’-]{3,})\b/gi))
      if (/^[A-Z]/.test(m[1]!)) out.set(m[1]!, (out.get(m[1]!) ?? 0) + 1);
  return out;
}

/* ---------------- rows left out ---------------- */

const LEFT =
  /\b(left (?:it|them|him|her|this|these|both|that one|all \d+|\S+(?: \S+)? itself)?\s?out|leave (?:it |them )?out|excluded?|removed|dropped (?:it|them)|threw (?:it|them) out|thrown out|struck (?:it |them )?(?:out|off)|t(?:ook|aken?|aking) (?:it|them|him|her|this|these|that|both|that one|this one)\s?out|disqualified|discarded|omitted|disregarded|not (?:been )?(?:included|used|counted)|ignored?)\b/i;
/** "Nobody was left out", "it was not removed": the words are there and nothing is gone. */
const STAYS =
  /\b(?:not|never|nobody|nothing|none|no one|weren['\u2019]t|wasn['\u2019]t|isn['\u2019]t|didn['\u2019]t)\b(?: \w+){0,2} (?:left (?:\w+ )?out|leave (?:\w+ )?out|excluded?|removed|dropped|struck|disqualified|discarded|omitted|disregarded|ignored?)\b/i;
export const saysOut = (s: string) => LEFT.test(s) && !STAYS.test(s);
/** Ways of saying it that mean a row only where a reading is spoken of: "I took out one reading of 5,000", "three cards could not be used". A cannula is taken out too. */
const DROPPED =
  /\b(?:t(?:ook|aken?|aking)|left|leaving|cut|threw|thrown) out (?:the |that |those |these |a |an |one |two |three |four |five |\d+ )?(?:[\w-]+ ){0,3}?(?:readings?|values?|results?|rows?|points?|outliers?|scores?|measurements?|answers?|entr(?:y|ies)|figures?|times?|cases?|one|two|three)\b|\b(?:readings?|values?|results?|rows?|points?|outliers?|scores?|measurements?|answers?|entr(?:y|ies)|figures?|ones) (?:was|were|is|are|had been|have been) (?:taken|cut|thrown) out\b|\b(?:could|can)(?: ?not|n['\u2019]t) (?:be )?used?\b|\bgot rid of\b|\bdeleted\b/i;
export const saysDropped = (s: string) => saysOut(s) || (DROPPED.test(s) && !STAYS.test(s));
/** A sentence after one of those that goes on to say which and why: "two were typing slips (88,000 and 4,200)", "the other had a loose probe". */
export const saysWhy = (s: string) =>
  /\b(?:jokes?|outliers?|errors?|mistakes?|typos?|faults?|faulty|false|wrong|glitch\w*|spikes?|slips?|the (?:other|others|first|second|last)(?: one)?|(?:one|two|three|both) (?:was|were|had|of them)|impossible|maximum|top of|test (?:entry|entries|orders?)|duplicates?)\b/i.test(
    s,
  );
/** What somebody calls the same thing done over again: the repeat, the redo, the second go. */
const OVER =
    "(?:repeat(?:ed)?|re-?do(?:ne)?|re-?run|re-?test|re-?measure(?:ment|d)?|duplicate|(?:second|2nd|third|extra|spare) (?:go|run|reading|attempt|try|test|measurement|one))s?",
  /** "The repeat of T17", "the repeats of T17 and T20": what is spoken of stands before the name. */
  OVER_OF = new RegExp(`\\b${OVER} (?:of|for|on|from) (?:the )?(?:\\w[\\w-]*(?:, and |, | and | & ))*$`, "i"),
  /** "T17's repeat", "the T17 redo". */
  ITS_OVER = new RegExp(`^(?:['\u2019]s)? ${OVER}\\b`, "i"),
  /** A row named as one: "T17 redo", "T17 (repeat)". */
  ONE_OVER = new RegExp(`^(.*\\w)[ _-]*\\(?${OVER}\\)?$`, "i");
/**
 * Whether the write-up says a row it names was left out, in the same sentence or the one after. Where it speaks of the repeat of T17, that is the row "T17 redo", and T17
 * itself stays.
 */
export function leftOut(label: string, all: Sentence[]): string | null {
  const named = (l: string) => new RegExp(`(?<![\\w])${l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "i"),
    first = ONE_OVER.exec(label)?.[1],
    /** Where the sentence names this very row. */
    at = (s: string): number => {
      const own = named(label).exec(s),
        of = first ? named(first).exec(s) : null,
        over = (m: RegExpExecArray) => OVER_OF.test(s.slice(0, m.index)) || ITS_OVER.test(s.slice(m.index + m[0].length));
      return own && !over(own) ? own.index : of && over(of) ? of.index : -1;
    };
  for (let i = 0; i < all.length; i++)
    if (at(all[i]!.text) >= 0) {
      const s = all[i]!.text;
      const same = LEFT.exec(s);
      if (same && !STAYS.test(s) && !/\b(kept|with(?:out)? it|(?<!not )(?<!not been )included)\b/i.test(s) && Math.abs(same.index - at(s)) < 130)
        return tame(s);
    }
  return null;
}
export const cellSaysOut = (c: string) =>
  saysOut(c) ||
  /\b(?:do not use|don['\u2019]t use|does(?: not|n['\u2019]t) count|not valid|invalid|void|reject(?:ed)?|unusable|discard|omit|disregard)\b/i.test(c);

/* ---------------- sources and dated events ---------------- */

export const TYPES = ["book", "article", "newspaper", "law report", "official paper", "website", "source"] as const;
export type Reference = { label: string; year: number; type: (typeof TYPES)[number]; cited: number };
export function references(text: string): Reference[] {
  const lines = text.split(/\r?\n/),
    at = lines.findIndex((l) => SOURCES.test(l));
  if (at < 0) return [];
  const body = lines.slice(0, at).join("\n"),
    out: Reference[] = [];
  let buf: string[] = [];
  const entries: string[] = [];
  for (const l of lines.slice(at + 1)) {
    const t = l.trim();
    if (!t) {
      if (buf.length) entries.push(buf.join(" "));
      buf = [];
      continue;
    }
    if (/^#/.test(t)) break;
    if (buf.length && /\b(1[4-9]|20)\d\d\b/.test(buf.join(" "))) {
      entries.push(buf.join(" "));
      buf = [];
    }
    buf.push(t);
  }
  if (buf.length) entries.push(buf.join(" "));
  for (const e of entries.slice(0, 400)) {
    const dated = new RegExp(`\\b\\d{1,2} ${MONTH} (1[4-9]\\d\\d|20\\d\\d)\\b`, "i").exec(e);
    const m =
      /\((?:c\.?\s?)?(1[4-9]\d\d|20\d\d)[a-z]?\)/.exec(e) ??
      dated ??
      /\b(1[4-9]\d\d|20\d\d)[a-z]?\)?[.,]?\s*$/.exec(e) ??
      /\b(1[4-9]\d\d|20\d\d)\b/.exec(e);
    if (!m) continue;
    const year = Number(m[1]);
    const type: Reference["type"] = dated
      ? "newspaper"
      : /\bv\.?\s+[A-Z]|^(re|r v|ex parte|in re)\s/i.test(e)
        ? "law report"
        : /https?:|available at|accessed/i.test(e) && !/\bpp?\.|\bvol/i.test(e)
          ? "website"
          : /\b(government|commission|assembly|parliament|ministry|department|office for|hmso|council|act \d{4})\b/i.test(e.split(/\(\d{4}/)[0] ?? e)
            ? "official paper"
            : /['‘"“].{8,}['’"”]|\bjournal\b|\breview\b|\d+\s?\(\d+\)|\bpp?\.\s?\d+/i.test(e)
              ? "article"
              : /(press|publish|books|house|printed|ltd|[a-z]:\s[A-Z])/i.test(e)
                ? "book"
                : "source";
    const who = /^['‘"“]/.test(e) ? "" : (/^([A-Z][\w'’-]+)/.exec(e)?.[1] ?? "");
    const title = /['‘"“](.{4,60}?)['’"”]/.exec(e)?.[1] ?? e.split(/[,(]/)[0]!;
    // Cited by surname and year, by case name, or by paper and date.
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let cited = 0;
    if (type === "law report") cited = (body.match(new RegExp(esc(e.split(/\s\(/)[0]!), "g")) ?? []).length;
    else if (dated) {
      const paper = /['’"”],?\s(?:\w+\s)?(\w+),/.exec(e)?.[1] ?? /(\w+),\s\d{1,2}\s/.exec(e)?.[1] ?? "";
      const day = /(\d{1,2}) (\w{3})\w* (\d{4})/.exec(dated[0])!;
      if (paper) cited = (body.match(new RegExp(`${esc(paper)},? ${day[1]} ${day[2]}\\w* ${day[3]}`, "g")) ?? []).length;
    } else if (who)
      cited = (body.match(new RegExp(`\\b${esc(who)}(?:\\s(?:et al\\.?|and\\s\\w+|&\\s\\w+))?,?\\s\\(?(?:c\\.?\\s?)?${year}`, "g")) ?? []).length;
    out.push({ label: tame(who && type !== "newspaper" ? `${who} ${year}` : `${title} ${year}`).slice(0, 40), year, type, cited });
  }
  return out;
}
export type Event = { d: number; grain: Grain; label: string };
/** Dates the prose gives to events. Citations in brackets are taken out first: their years are not events. */
export function events(all: Sentence[]): Event[] {
  const out = new Map<number, Event>();
  for (const s of all) {
    if (s.under.startsWith("reference") || s.under === "table") continue;
    const t = s.text.replace(/\((?:[^()]|\([^()]*\))*\b(?:1[4-9]|20)\d\d(?:[^()]|\([^()]*\))*\)/g, "");
    const put = (d: number | null, grain: Grain) => {
      if (
        d !== null &&
        !out.has(d) &&
        ![...out.values()].some((e) => grain !== "day" && e.grain === "day" && Math.abs(e.d - d) < (grain === "year" ? 366 : 32) && e.d >= d)
      )
        out.set(d, { d, grain, label: tame(t).slice(0, 90) });
    };
    for (const m of t.matchAll(new RegExp(`\\b(\\d{1,2}) (${MONTH}) (1[4-9]\\d\\d|20\\d\\d)\\b`, "gi")))
      put(dayNumber(Number(m[3]), monthOf(m[2]!), Number(m[1])), "day");
    for (const m of t.matchAll(/\b(?:in|was|of) (1[4-9]\d\d|20\d\d)\b(?!\s*(?:to|-|–|or))/gi)) put(dayNumber(Number(m[1]), 0, 1), "year");
  }
  // "In 1884" and "19 May 1884" are one event, dated once loosely and once to the day.
  const all2 = [...out.values()].sort((a, b) => a.d - b.d),
    y = (d: number) => new Date(d * 864e5).getUTCFullYear();
  return all2.filter((e) => e.grain !== "year" || !all2.some((o) => o.grain === "day" && y(o.d) === y(e.d)));
}
