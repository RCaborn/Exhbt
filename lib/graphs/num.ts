/** Numbers, units and dates as people type them. Pure: the readers, the facts and the checks share it. */

export const squash = (s: string) => s.replace(/[\u00a0\s]+/g, " ").trim();
/** A person's own words inside a search pattern: a column headed "*" or "[a" is no pattern. */
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A small dictionary that answers to its own words and no others. A plain object answers to "constructor" as well, and a racing team is one. */
export const book = <T,>(o: Record<string, T>): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, o);
export const MINUS = "\u2212";
const inYear = (d: number) => new Date(d * 864e5).getUTCFullYear();
/** From one date to another, in years as people count them, or in whole months, weeks or days: `step` is how many days one has. */
export const between = (a: number, b: number, step: number): number => (step > 300 ? inYear(b) - inYear(a) : Math.round((b - a) / step));

/* ---------------- units ---------------- */

/** Units with a size, by what they measure, so 1.24 s in a column of ms and 580 cm beside 5.8 m are understood. */
const SIZED: Record<string, [string, number]> = book({
  ms: ["time", 0.001],
  s: ["time", 1],
  sec: ["time", 1],
  secs: ["time", 1],
  seconds: ["time", 1],
  second: ["time", 1],
  min: ["time", 60],
  mins: ["time", 60],
  minutes: ["time", 60],
  h: ["time", 3600],
  hr: ["time", 3600],
  hrs: ["time", 3600],
  hours: ["time", 3600],
  nm: ["length", 1e-9],
  µm: ["length", 1e-6],
  um: ["length", 1e-6],
  mm: ["length", 0.001],
  cm: ["length", 0.01],
  m: ["length", 1],
  km: ["length", 1000],
  ng: ["mass", 1e-9],
  µg: ["mass", 1e-6],
  ug: ["mass", 1e-6],
  mg: ["mass", 0.001],
  g: ["mass", 1],
  kg: ["mass", 1000],
  Hz: ["frequency", 1],
  kHz: ["frequency", 1000],
  MHz: ["frequency", 1e6],
  GHz: ["frequency", 1e9],
  "£": ["pounds", 1],
  GBP: ["pounds", 1],
  "£m": ["pounds", 1e6],
  "£k": ["pounds", 1000],
  "£bn": ["pounds", 1e9],
  p: ["pounds", 0.01],
  pence: ["pounds", 0.01],
  "N/mm2": ["stress", 1],
  MPa: ["stress", 1],
  kPa: ["stress", 0.001],
  N: ["force", 1],
  kN: ["force", 1000],
  ml: ["volume", 0.001],
  mL: ["volume", 0.001],
  l: ["volume", 1],
  L: ["volume", 1],
  Wh: ["energy", 1],
  kWh: ["energy", 1000],
  MWh: ["energy", 1e6],
  GWh: ["energy", 1e9],
  J: ["work", 1],
  kJ: ["work", 1000],
  W: ["power", 1],
  kW: ["power", 1000],
  MW: ["power", 1e6],
  mA: ["current", 0.001],
  A: ["current", 1],
  mV: ["volts", 0.001],
  V: ["volts", 1],
  KB: ["bytes", 1e3],
  MB: ["bytes", 1e6],
  GB: ["bytes", 1e9],
  TB: ["bytes", 1e12],
});
/** Thousands, millions and billions of whatever is counted, as letters after a number. "K" is kelvin until something beside it says it isn't, and "k" is a thousand for certain. */
const SIZES: Record<string, number> = book({ k: 1e3, K: 1e3, M: 1e6, bn: 1e9 });
export const sizeOf = (u?: string): number | undefined => (u ? SIZES[u] : undefined);
/** "M" for "M" and "million", "bn" for "B", "bn" and "billion", "K" for "K" and "thousand". */
export const sizeIn = (word: string): string | undefined =>
  /^(?:M|millions?)$/.test(word)
    ? "M"
    : /^(?:B|bn|billions?)$/i.test(word) && word !== "b"
      ? "bn"
      : /^(?:K|thousands?)$/.test(word)
        ? "K"
        : undefined;
const PLAIN = [
  "%",
  "°C",
  "°",
  "deg",
  "degC",
  "K",
  "ppm",
  "ppb",
  "Hz",
  "kHz",
  "MHz",
  "Pa",
  "m/s",
  "m/s2",
  "km/h",
  "mph",
  "kg/m3",
  "g/cm3",
  "mol",
  "mM",
  "bpm",
  "dB",
  "$",
  "€",
  "£/hr",
  "GBP/hr",
  "kcal",
  "ml/kg/min",
  "mg/l",
  "mg/L",
  "g/l",
  "g/L",
  "lux",
  "wpm",
  "mmHg",
  "hPa",
  "°F",
  "rpm",
  "Nm",
  "s2/m",
  "s2",
  "m2",
  "m3",
  "mm2",
  "cm2",
  "cm3",
  "km2",
  "kbit/s",
  "Mbit/s",
  "Gbit/s",
  "OD",
  "mOD",
  "mOD/min",
  "OD600",
  "RFU",
  "U/ml",
  "U/mL",
];
const KNOWN = new Set(["pM", "nM", "µM", "mM", "cm-1", ...Object.keys(SIZED), ...PLAIN]);
/** One letter is a unit only where a unit is written: in brackets, after a slash, or right after a number. */
const LOOSE = new Set([...KNOWN].filter((u) => u.length > 1 || u === "%" || u === "£" || u === "°" || u === "$" || u === "€"));

export function normaliseUnit(u: string): string {
  const t = u.replace(/²/g, "2").replace(/³/g, "3").replace(/\^/g, "").replace(/μ/g, "µ").replace(/\s+/g, "").trim();
  if (/^(percent|percentagepoints?|pct)$/i.test(t)) return "%";
  if (t === "degrees" || t === "deg" || t === "º") return "°";
  if (t === "degC" || t === "℃") return "°C";
  if (t === "uM") return "µM";
  if (t === "cm⁻1" || t === "cm⁻¹" || t === "1/cm") return "cm-1";
  if (t === "hrs") return "hr";
  if (/^(gbp|pounds?)$/i.test(t)) return "£";
  if (/^£(m|million|millions)$/i.test(t)) return "£m";
  if (/^£(k|thousands?|000s?|'000s?)$/i.test(t)) return "£k";
  if (/^£(bn|billions?)$/i.test(t)) return "£bn";
  const bits = /^([kmg])(?:bps|bits?\/s|b\/s|bits?ps)$/i.exec(t);
  if (bits && !/MB|GB|KB/.test(t)) return `${bits[1]!.toLowerCase() === "k" ? "k" : bits[1]!.toUpperCase()}bit/s`;
  if (t === "GBP/hr" || t === "£/h") return "£/hr";
  return t;
}
/** One known measure over another: "µg/l", "mm/h", "µmol/min". */
const RATE =
  /^(?:[nµukmc]?(?:g|l|L|m|mol)|[mk]?J|kcal|k?W|k?N|£|\$|€|[mck]?m[23])\/(?:ms|s|sec|min|h|hr|hour|day|d|week|wk|month|year|yr|[nµmk]?g|100g|[mµcd]?[lL]|[mck]?m[23]?|ha|mol|kWh)$/;
export const isUnit = (u: string) => KNOWN.has(u) || KNOWN.has(normaliseUnit(u)) || RATE.test(normaliseUnit(u));
/** So much in so much time: more of it is faster. */
export const isPace = (u?: string) => !!u && (/^(?:mph|wpm)$/.test(u) || /^[a-zA-Zµ]+[23]?\/(?:ms|s|sec|min|h|hr|hour|day|d)$/.test(u));
/** How many of `to` one of `from` is, or null when they don't measure the same thing. */
export function unitFactor(from: string | undefined, to: string | undefined): number | null {
  if (!from || !to) return null;
  const a = normaliseUnit(from),
    b = normaliseUnit(to);
  if (a === b) return 1;
  if (SIZES[a] && SIZES[b]) return SIZES[a]! / SIZES[b]!;
  const x = SIZED[a],
    y = SIZED[b];
  return x && y && x[0] === y[0] ? x[1] / y[1] : null;
}

/** "10 min", "After 30 s", "20 \u00b0C": a step along the top with its own unit, which says nothing of the numbers under it. */
export const isStep = (name: string): boolean => {
  const m =
    /^(?:(?:at|after|for|in|t\s?=)\s*)?[-\u2212<>~\u2248\u2264\u2265]?\s?\d[\d.,]*(?:\s?(?:-|\u2013|to)\s?\d[\d.,]*)?\s?([^\d\s.,()]\S*)$/i.exec(
      squash(name),
    );
  return !!m && (isUnit(m[1]!) || /^(?:days?|weeks?|months?|years?|wks?|metres?|miles?)$/i.test(m[1]!));
};
/** The unit in a heading, and the heading without it: "L (cm)", "10 swings /s", "dur_ms", "Max temp °C", "Takings (£)". */
export function headingUnit(name: string): { unit?: string; short: string } {
  const n = squash(name);
  if (isStep(n)) return { short: n };
  const inside = [...n.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)];
  for (const m of inside) {
    const first = (m[1] ?? m[2] ?? "").split(/[,;]/)[0]!.trim();
    if (/^(?:%|per ?cent)\s+(?:of|who|that|with|in)\b/i.test(first)) return { unit: "%", short: squash(n.replace(m[0], " ")) || n };
    if (first && isUnit(first)) return { unit: normaliseUnit(first), short: squash(n.replace(m[0], " ")).replace(/\s+,/g, ",") || n };
  }
  const whole = /^(.*\S)\s+([^\s/]+\/[^\s/]+)$/.exec(n);
  if (whole && isUnit(whole[2]!)) return { unit: normaliseUnit(whole[2]!), short: whole[1]! };
  const slash = /^(.*\S)\s*\/\s*([^\s/]+(?:\/[^\s/]+)?)$/.exec(n);
  if (slash && isUnit(slash[2]!)) return { unit: normaliseUnit(slash[2]!), short: slash[1]! };
  // "flow_ml_per_min" is in ml/min. "charcoal_per_cm3" is a count for each cubic centimetre, and "cm3" alone would be a volume.
  const per = /^(?:(.*[^_])_)?([A-Za-zµ%£]+)_per_([A-Za-zµ]+[23]?)$/.exec(n);
  if (per && per[1] && isUnit(`${per[2]}/${per[3]}`)) return { unit: normaliseUnit(`${per[2]}/${per[3]}`), short: per[1] };
  if (per && isUnit(per[3]!)) return { short: `${n.slice(0, -per[3]!.length)}${per[3]!.replace(/2$/, "²").replace(/3$/, "³")}` };
  // "flow_L_min" and "speed_km_h" are so much in each. "depth_m_min" is a least depth: only an amount of a liquid is read over a minute.
  const over = /^(.*[^_])_([A-Za-zµ]+[23]?)_(s|h|min)$/.exec(n);
  if (over && (over[3] !== "min" || /^(?:m|µ|u)?l$/i.test(over[2]!)) && isUnit(`${over[2]}/${over[3]}`))
    return { unit: normaliseUnit(`${over[2]}/${over[3]}`), short: over[1]! };
  const under = /^(.*[^_])_([A-Za-zµ%£]+[23]?)$/.exec(n);
  if (under && isUnit(under[2]!)) return { unit: normaliseUnit(under[2]!), short: under[1]! };
  // "level_db", "temp_c": the unit in small letters, as a logger writes it.
  const low =
    under &&
    book<string>({
      db: "dB",
      hz: "Hz",
      khz: "kHz",
      mmhg: "mmHg",
      kwh: "kWh",
      kw: "kW",
      mpa: "MPa",
      ...(/power|watt/i.test(under[1]!) ? { w: "W" } : {}),
      ...(/temp/i.test(under[1]!) ? { c: "°C", degc: "°C", f: "°F" } : {}),
    })[under[2]!.toLowerCase()];
  if (low) return { unit: low, short: under![1]! };
  const bare = n.replace(/\([^)]*\)/g, " ");
  const words = squash(bare).split(" ");
  // "Coliforms per 100 ml" are coliforms: the millilitres are what they were counted in.
  if (/(?:\bper|\bper \d[\d,.]*|\bin \d[\d,.]*|[^\s/]\/\d[\d,.]*)$/i.test(words.slice(0, -1).join(" "))) return { short: n };
  for (let i = words.length - 1; i >= 1; i--) {
    const w = words[i]!;
    if (LOOSE.has(w) || LOOSE.has(normaliseUnit(w)) || (i === words.length - 1 && /^[msg]$/.test(w))) {
      const rest = words.filter((_, k) => k !== i).join(" ");
      return { unit: normaliseUnit(w), short: rest || n };
    }
  }
  if (n === "%") return { unit: "%", short: "%" };
  return { short: n };
}

/** A heading as a reader would say it: no unit, no underscores, no brackets, unless they say the numbers are in thousands. */
export function plainName(name: string): string {
  const s = squash(
    headingUnit(name)
      .short.replace(/_/g, " ")
      .replace(/\((?!\s*(?:in )?(?:hundreds|thousands?|millions?|billions?|'?000s?|k|bn)\s*\))[^)]*\)/gi, " ")
      .replace(/(?<!\d)\s*\/\s*|\s*\/\s*(?!\d)/g, " "),
  );
  // "Energy, kWh" without its unit is "Energy", and "Energy, and room temperature" is what its comma made of it.
  return s.replace(/\s*[,;:]$/, "") || squash(name);
}

/* ---------------- numbers ---------------- */

const GAP = new Set([
  "",
  "-",
  "–",
  "—",
  "--",
  ".",
  "..",
  "...",
  "n/a",
  "na",
  "nan",
  "null",
  "none",
  "nil",
  "missing",
  "?",
  "#n/a",
  "#div/0!",
  "#value!",
  "#ref!",
  "#name?",
  "#num!",
]);
export const isGap = (s: string) => GAP.has(s.trim().toLowerCase());

const CELL =
  /^([~≈])?\s*([-+−–])?\s*([£$€])?\s*([-+−–])?\s*(\d{1,3}(?:,\d{3})+|\d+|(?=\.\d))(\.\d+)?(?:[eE]([-+]?\d+))?\s*([^\d\s(][^\d(]{0,11}?[23²³]?)?\s*(\([^)]*\))?$/;
export type Cell = {
  v: number;
  dp: number;
  unit?: string;
  /** Words stuck to the number that aren't a unit: "approx", "p" for provisional. */ tail?: string;
};

/** An accountant's loss, the whole cell in brackets: "(1.3)", "(£1.3m)", "£(1.3)". "12.4 (1.3)" isn't one: that is a value and its spread. */
const LOSS = /^([£$€])?\s*\(\s*([£$€])?\s*(\d{1,3}(?:,\d{3})+|\d+|(?=\.\d))(\.\d+)?\s*(%|k|m|bn)?\s*\)\s*(%|k|m|bn)?$/i;
export const inBrackets = (s: string) => LOSS.test(s.trim());

export const DOWNS = "\u25bc\u25be\u25bd\u2193\u2b07\u21e9";
const NUM = "(?:[£$€]\\s?)?(?:\\d{1,3}(?:,\\d{3})+|\\d+)?(?:\\.\\d+)?(?<=\\d)",
  UNIT = "\\s?[A-Za-zµ°%²³/]{1,8}",
  DOWN = DOWNS,
  UP = "\u25b2\u25b4\u25b3\u2191\u2b06\u21e7";
const SPREAD = new RegExp(
    `^(\\D{0,3}${NUM})(${UNIT})?\\s?(?:\u00b1|\\+\\s?/\\s?[-\u2212\u2013]|\\+[-\u2212\u2013])\\s?${NUM}(${UNIT})?((?:\\s?\\([^)]*\\))?)$`,
  ),
  WAY = new RegExp(`^(?:([${DOWN}${UP}])\\ufe0f?|(down|up)\\s)\\s*([-\u2212\u2013+]?\\s?${NUM}(?:${UNIT})?)$`, "i"),
  WAY2 = new RegExp(`^([-\u2212\u2013+]?\\s?${NUM}(?:${UNIT})?)\\s?([${DOWN}${UP}])\\ufe0f?$`);
/** An average without the spread typed after it: "21.4 \u00b1 1.2 cm" as "21.4 cm". Null for a cell with none. */
export function noSpread(s: string): string | null {
  const m = SPREAD.exec(s);
  return m ? `${m[1]}${m[2] ?? (m[3] ? ` ${m[3].trim()}` : "")}${m[4]}` : null;
}
/** "\u25bc18%" and "down 18%" as "\u221218%", "\u25b212%" as "12%". Null for a cell with no arrow. A minus typed with its arrow is one minus. */
export function noArrow(s: string): string | null {
  const a = WAY.exec(s),
    b = a ? null : WAY2.exec(s);
  if (!a && !b) return null;
  if (
    a?.[2] &&
    !/(?:\d|%|\bpoints?|\bpts|\bmarks?|\bpp|\bper ?cent)$/i.test(a[3]!) &&
    !isUnit(/[^\d\s.,]+$/.exec(a[3]!)?.[0] ?? "") &&
    !/^\D?[£$€][\d.,]+(?:k|m|bn)$/i.test(a[3]!)
  )
    return null;
  const down = a ? (a[1] ? DOWN.includes(a[1]) : /down/i.test(a[2]!)) : DOWN.includes(b![2]!),
    n = (a ? a[3]! : b![1]!).trim();
  return down ? `\u2212${n.replace(/^[-\u2212\u2013+]\s?/, "")}` : n;
}
const ODD = [
    /^\d{1,3}:[0-5]\d(?::[0-5]\d)?(?:\.\d+)?$/,
    /^\d{1,3}\s?(?:h|m)[a-z]{0,6}\s?\d{1,2}(?:\.\d+)?\s?(?:(?:m|s)[a-z]{0,6})?(?:\s?\d{1,2}(?:\.\d+)?\s?s[a-z]{0,6})?$/i,
    new RegExp(`^${NUM}\\s?(?:thousand|million|billion)$`, "i"),
  ],
  MARK = /^(\d+(?:\.\d+)?)\s?(?:\/|out of)\s?(\d+)(?:\s?\(\s?\d+(?:\.\d+)?\s?%\s?\))?$/i;
/** "4.1/5", "18/20 (90%)" and "15 out of 20": the most the mark could be. */
export const outOf = (s: string): number | undefined => {
  const m = MARK.exec(s.trim());
  return m && Number(m[1]) <= Number(m[2]) && Number(m[2]) > 1 && !/^0\d/.test(m[2]!) && !/^0\d/.test(m[1]!) ? Number(m[2]) : undefined;
};
/** A cell people read as one number, typed another way: a spread, an arrow, a time, a mark out of something, millions in words. */
export const oddly = (raw: string): boolean => {
  const s = squash(raw);
  return s.length < 40 && /\d/.test(s) && (noSpread(s) !== null || noArrow(s) !== null || outOf(s) !== undefined || ODD.some((r) => r.test(s)));
};

/** A cell as a number, or null. `comma` reads "1,25" as one and a quarter, for files that separate cells with semicolons. `loss` reads a number that stands in brackets as below zero. */
export function cellNumber(raw: string, comma = false, loss = false): Cell | null {
  let s = raw.trim();
  if (!s || s.length > 40 || !/\d/.test(s)) return null;
  if (/[^\d.,\s]/.test(s)) s = noSpread(s) ?? noArrow(s) ?? s;
  const debt = LOSS.exec(s);
  if (debt) {
    if (!loss) return null;
    s = `-${debt[1] ?? debt[2] ?? ""}${debt[3] ?? ""}${debt[4] ?? ""}${debt[5] ?? debt[6] ?? ""}`;
  }
  if (comma && /^[-+−]?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  const m = CELL.exec(s);
  if (!m) return null;
  const digits = (m[5] ?? "").replace(/,/g, "") + (m[6] ?? "");
  let v = Number(digits || "x");
  if (!Number.isFinite(v)) return null;
  if (m[7]) v *= 10 ** Number(m[7]);
  if (/[-−–]/.test(m[2] ?? "") || /[-−–]/.test(m[4] ?? "")) v = -v;
  const word = (m[8] ?? "").trim();
  // "£1.3m" is in millions of pounds. It isn't pounds, nor metres.
  const unit = m[3]
    ? /^(?:k|m|bn|million|billion)$/i.test(word)
      ? normaliseUnit(`${m[3]}${word}`)
      : m[3]
    : word && isUnit(word)
      ? normaliseUnit(word)
      : sizeIn(word);
  // "7 d" and "28 days" are names of sets, not readings in a unit we know; the column decides.
  return {
    v,
    dp: Math.max(0, (m[6]?.length ?? 1) - 1 - Number(m[7] ?? 0)),
    unit,
    tail: word && (!unit || (word === "B" && !m[6])) ? word : m[9] ? m[9] : undefined,
  };
}

/** A column's cells on one scale, where some are typed in thousands or millions: "860K", "1.9M" and "950". One nobody can read ("1.7T") among them and none is a number: it would be drawn at the wrong size. `own` is the heading's unit. */
export function oneSize(l: (Cell | null)[], own?: string): (Cell | null)[] {
  const has = l.filter((c): c is Cell => !!c),
    size = (c: Cell) => sizeOf(c.unit) ?? (c.unit || (c.tail && !/^\(/.test(c.tail)) ? undefined : 1);
  if (
    (own && !sizeOf(own)) ||
    (!has.some((c) => c.unit === "M" || c.unit === "bn") && !(has.some((c) => c.unit === "K") && has.some((c) => size(c) === 1)))
  )
    return l;
  if (has.some((c) => !size(c))) return l.map(() => null);
  const n = (u: string) => has.filter((c) => c.unit === u).length,
    to = ["M", "bn", "K"].sort((a, b) => n(b) - n(a))[0]!,
    unit = to === "K" ? "k" : to;
  return l.map((c) => {
    if (!c) return c;
    const f = size(c)! / sizeOf(to)!;
    return { ...c, unit, v: f === 1 ? c.v : Number((c.v * f).toPrecision(12)), dp: Math.max(0, c.dp - Math.round(Math.log10(f))) };
  });
}

export function round(v: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round((v + Math.sign(v) * 1e-9) * f) / f;
}
/** 1234.5 as "1,234.5", with a true minus sign and no "-0". */
export function plainNumber(v: number, dp: number): string {
  const r = round(v, dp);
  const body = Math.abs(r).toFixed(Math.max(0, dp));
  const [w, d] = body.split(".");
  return (r < 0 ? MINUS : "") + w!.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (d ? `.${d}` : "");
}
export function withUnit(text: string, unit?: string): string {
  if (!unit) return text;
  if (unit === "£" || unit === "$" || unit === "€") return text.startsWith(MINUS) ? MINUS + unit + text.slice(1) : unit + text;
  if (/^£(?:m|k|bn)$/.test(unit))
    return `${text.startsWith(MINUS) ? MINUS : ""}£${text
      .replace(MINUS, "")
      .replace("£", "")
      .replace(/(m|k|bn)$/, "")}${unit.slice(1)}`;
  if (unit === "£/hr") return `${text.startsWith(MINUS) ? MINUS + "£" + text.slice(1) : "£" + text} an hour`;
  if (unit === "%" || unit === "°" || unit === "p" || (SIZES[unit] && unit !== "K")) return text + (unit === "k" ? "K" : unit);
  // "1 second", where the unit is a word.
  const u = prettyUnit(unit);
  return `${text} ${text === "1" && /^[a-z]{3,}[^su]s$/.test(u) ? u.slice(0, -1) : u}`;
}
/** Enough decimals for three figures, never more than the file's own plus one. */
export function sensibleDp(v: number, own: number): number {
  const a = Math.abs(v);
  const want = a === 0 ? own : Math.max(0, 2 - Math.floor(Math.log10(a)));
  return Math.min(want, own + 1, 6);
}
/** Significant figures as written: "48.6" 3, "2,500" 2 (its noughts may be rounding), "0.60" 2, "40" 1. */
export function figures(text: string): number {
  const d = text.replace(/[^\d.]/g, "");
  const t = d.replace(".", "").replace(/^0+/, "");
  return (d.includes(".") ? t : t.replace(/0+$/, "")).length || 0;
}

/* ---------------- dates: days since 1970-01-01 ---------------- */

export type Grain = "year" | "quarter" | "month" | "day" | "time";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
export const monthOf = (w: string) => MONTHS.indexOf(w.slice(0, 3).toLowerCase());
/** Days since 1970, or null for a day that doesn't exist. Works for years before 100 and before 1970. */
export function dayNumber(y: number, m: number, d: number): number | null {
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(2000, m, d));
  t.setUTCFullYear(y, m, d);
  return t.getUTCMonth() === m && t.getUTCDate() === d ? Math.round(t.getTime() / 86_400_000) : null;
}
const longYear = (y: string) => (y.length === 2 ? (Number(y) < 60 ? 2000 : 1900) + Number(y) : Number(y));

export type Day = { d: number; grain: Grain };
/** One date. `mdy` puts the month first in 03/04/2025; the column decides which it is (datesIn). */
/** A day with the time that stands after it: hours, minutes, seconds and am or pm, from group `k` of the match. */
function at(d: number | null, m: RegExpExecArray, k: number): Day | null {
  if (d === null) return null;
  let h = Number(m[k] ?? 0);
  const half = m[k + 3]?.[0]?.toLowerCase();
  if ((half && h > 12) || h > 24 || Number(m[k + 1] ?? 0) > 59) return null;
  /* no clock says 25:70, so the cell is no date */ if (half) h = (h % 12) + (half === "p" ? 12 : 0);
  const t = (h * 3600 + Number(m[k + 1] ?? 0) * 60 + Number(m[k + 2] ?? 0)) / 86400;
  return { d: d + t, grain: t > 0 ? "time" : "day" };
}
export function parseDay(raw: string, mdy = false): Day | null {
  // "2022*" is 2022 with a note to it.
  const s = raw.trim().replace(/(\d)\s?[*\u2020\u2021]+$/, "$1");
  let m: RegExpExecArray | null;
  // "2026/03/01 1:11:02 pm GMT" is what an online form writes. Its afternoon is after its morning.
  if ((m = /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?(?:\s?([ap]\.?m\b\.?))?)?/i.exec(s))) {
    const d = dayNumber(Number(m[1]), Number(m[3]) - 1, Number(m[4]));
    return d === null ? null : at(d, m, 5);
  }
  // "02/02/2026 13:25" and "3/2/26, 1:25 pm": what most loggers and spreadsheets write.
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:(?:\s+|,\s*|T)(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?\s?([ap]\.?m\.?)?)?$/i.exec(s))) {
    const d = mdy ? dayNumber(longYear(m[3]!), Number(m[1]) - 1, Number(m[2])) : dayNumber(longYear(m[3]!), Number(m[2]) - 1, Number(m[1]));
    return at(d, m, 4);
  }
  if (
    (m = new RegExp(
      `^(\\d{1,2})(?:st|nd|rd|th)?[ -](${MONTH})[ ,-]+(\\d{4}|\\d{2})(?:(?:\\s+|,\\s*)(\\d{1,2}):(\\d{2})(?::(\\d{2}(?:\\.\\d+)?))?\\s?([ap]\\.?m\\.?)?)?$`,
      "i",
    ).exec(s))
  ) {
    const d = dayNumber(longYear(m[3]!), monthOf(m[2]!), Number(m[1]));
    return at(d, m, 4);
  }
  if ((m = /^(\d{4})[ -]?Q([1-4])$/i.exec(s)) || (m = /^Q([1-4])[ -]?(\d{4})$/i.exec(s))) {
    const [y, q] = m[1]!.length === 4 ? [m[1]!, m[2]!] : [m[2]!, m[1]!];
    return { d: dayNumber(Number(y), (Number(q) - 1) * 3, 1)!, grain: "quarter" };
  }
  if ((m = new RegExp(`^(${MONTH})[ '-]+(\\d{4}|\\d{2})$`, "i").exec(s)))
    return { d: dayNumber(longYear(m[2]!), monthOf(m[1]!), 1)!, grain: "month" };
  if ((m = /^(\d{4})-(\d{2})$/.exec(s)) && Number(m[2]) <= 12) return { d: dayNumber(Number(m[1]), Number(m[2]) - 1, 1) ?? 0, grain: "month" };
  if ((m = /^(?:c\.?\s?)?(1[4-9]\d{2}|20\d{2})$/.exec(s))) return { d: dayNumber(Number(m[1]), 0, 1)!, grain: "year" };
  return null;
}
const NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dayText(d: number, grain: Grain, short = false): string {
  const t = new Date(Math.floor(d) * 86_400_000),
    y = t.getUTCFullYear(),
    m = t.getUTCMonth();
  if (grain === "year") return String(y);
  if (grain === "quarter") return `${y} Q${Math.floor(m / 3) + 1}`;
  if (grain === "month") return `${NAMES[m]} ${y}`;
  const day = `${t.getUTCDate()} ${NAMES[m]}${short ? "" : ` ${y}`}`;
  if (grain === "day") return day;
  const mins = Math.round((d - Math.floor(d)) * 1440);
  return `${day}, ${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
}
export const yearOf = (d: number) => new Date(Math.floor(d) * 86_400_000).getUTCFullYear();

/* ---------------- sums ---------------- */

export type Stats = {
  n: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  min: number;
  max: number;
  p90: number;
  p95: number;
  p99: number;
  sd: number;
};
/** The value `p` of the way through a sorted list, between neighbours in a straight line (as Excel, numpy and R do by default). */
export function quantile(sorted: ArrayLike<number>, p: number): number {
  const i = (sorted.length - 1) * p,
    a = Math.floor(i),
    b = Math.ceil(i);
  return sorted[a]! + (sorted[b]! - sorted[a]!) * (i - a);
}
export function stats(values: ArrayLike<number>): Stats | null {
  const s = Float64Array.from(values).sort(),
    n = s.length;
  if (!n) return null;
  let sum = 0;
  for (const v of s) sum += v;
  const mean = sum / n;
  let sq = 0;
  for (const v of s) sq += (v - mean) ** 2;
  return {
    n,
    mean,
    median: quantile(s, 0.5),
    q1: quantile(s, 0.25),
    q3: quantile(s, 0.75),
    min: s[0]!,
    max: s[n - 1]!,
    p90: quantile(s, 0.9),
    p95: quantile(s, 0.95),
    p99: quantile(s, 0.99),
    sd: n > 1 ? Math.sqrt(sq / (n - 1)) : 0,
  };
}
export type Line = { slope: number; start: number; r: number; n: number };
export function fitLine(x: number[], y: number[]): Line | null {
  const n = x.length;
  if (n < 3) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n,
    my = y.reduce((a, b) => a + b, 0) / n;
  let xx = 0,
    xy = 0,
    yy = 0;
  for (let i = 0; i < n; i++) {
    const a = x[i]! - mx,
      b = y[i]! - my;
    xx += a * a;
    xy += a * b;
    yy += b * b;
  }
  if (xx <= 0 || yy <= 0) return null;
  return { slope: xy / xx, start: my - (xy / xx) * mx, r: xy / Math.sqrt(xx * yy), n };
}
export function ranks(v: number[]): number[] {
  const o = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]),
    out = new Array<number>(v.length);
  for (let i = 0; i < o.length; ) {
    let j = i;
    while (j < o.length && o[j]![0] === o[i]![0]) j++;
    for (let k = i; k < j; k++) out[o[k]![1]] = (i + j - 1) / 2;
    i = j;
  }
  return out;
}
export const rankLink = (x: number[], y: number[]) => fitLine(ranks(x), ranks(y))?.r ?? 0;

/** A unit as it is printed: N/mm², kg/m³. */
export const prettyUnit = (u: string) =>
  u
    .replace(/([a-z])2$/i, "$1²")
    .replace(/([a-z])3$/i, "$1³")
    .replace(/^s2\//, "s²/");
