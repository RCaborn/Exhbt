/**
 * The classes of soil texture, as two published systems draw them on the triangle of sand, silt and clay.
 *
 * "ew" is the Soil Survey of England and Wales, in Defra's Technical Advice Note 52 (2006): eleven classes, sand from 0.06 mm. "usda" is the United
 * States Department of Agriculture's Soil Survey Manual: twelve classes, sand from 0.05 mm. The same three numbers can have a different name in each,
 * so the lines are drawn only when the write-up says which system it used, or its own names fit one of the two and not the other.
 *
 * Each corner of a class is [clay, sand] in per cent; silt is the rest. `classOf` puts a soil that stands on a border in the class with more clay, and
 * then the one with more sand, but for the few borders the USDA's own rules give to the other side.
 */
export type System = "ew" | "usda";
export type Texture = { name: string; at: readonly (readonly [number, number])[] };

export const TEXTURES: Record<System, readonly Texture[]> = {
  ew: [
    {
      name: "clay",
      at: [
        [100, 0],
        [55, 45],
        [35, 45],
        [35, 20],
        [55, 0],
      ],
    },
    {
      name: "sandy clay",
      at: [
        [55, 45],
        [30, 70],
        [30, 50],
        [35, 45],
      ],
    },
    {
      name: "silty clay",
      at: [
        [55, 0],
        [35, 20],
        [35, 0],
      ],
    },
    {
      name: "clay loam",
      at: [
        [35, 45],
        [30, 50],
        [18, 50],
        [18, 20],
        [35, 20],
      ],
    },
    {
      name: "silty clay loam",
      at: [
        [35, 20],
        [18, 20],
        [18, 0],
        [35, 0],
      ],
    },
    {
      name: "sandy clay loam",
      at: [
        [30, 70],
        [18, 82],
        [18, 50],
        [30, 50],
      ],
    },
    {
      name: "sandy loam",
      at: [
        [18, 82],
        [15, 85],
        [0, 70],
        [0, 50],
        [18, 50],
      ],
    },
    {
      name: "sandy silt loam",
      at: [
        [18, 50],
        [0, 50],
        [0, 20],
        [18, 20],
      ],
    },
    {
      name: "silt loam",
      at: [
        [18, 20],
        [0, 20],
        [0, 0],
        [18, 0],
      ],
    },
    {
      name: "loamy sand",
      at: [
        [15, 85],
        [10, 90],
        [0, 85],
        [0, 70],
      ],
    },
    {
      name: "sand",
      at: [
        [10, 90],
        [0, 100],
        [0, 85],
      ],
    },
  ],
  usda: [
    {
      name: "clay",
      at: [
        [100, 0],
        [55, 45],
        [40, 45],
        [40, 20],
        [60, 0],
      ],
    },
    {
      name: "silty clay",
      at: [
        [60, 0],
        [40, 20],
        [40, 0],
      ],
    },
    {
      name: "sandy clay",
      at: [
        [55, 45],
        [35, 65],
        [35, 45],
      ],
    },
    {
      name: "clay loam",
      at: [
        [40, 45],
        [27, 45],
        [27, 20],
        [40, 20],
      ],
    },
    {
      name: "silty clay loam",
      at: [
        [40, 20],
        [27, 20],
        [27, 0],
        [40, 0],
      ],
    },
    {
      name: "sandy clay loam",
      at: [
        [35, 65],
        [20, 80],
        [20, 52],
        [27, 45],
        [35, 45],
      ],
    },
    {
      name: "loam",
      at: [
        [27, 45],
        [20, 52],
        [7, 52],
        [7, 43],
        [27, 23],
      ],
    },
    {
      name: "silt loam",
      at: [
        [27, 23],
        [0, 50],
        [0, 20],
        [12, 8],
        [12, 0],
        [27, 0],
      ],
    },
    {
      name: "sandy loam",
      at: [
        [20, 80],
        [15, 85],
        [0, 70],
        [0, 50],
        [7, 43],
        [7, 52],
        [20, 52],
      ],
    },
    {
      name: "silt",
      at: [
        [12, 8],
        [0, 20],
        [0, 0],
        [12, 0],
      ],
    },
    {
      name: "loamy sand",
      at: [
        [15, 85],
        [10, 90],
        [0, 85],
        [0, 70],
      ],
    },
    {
      name: "sand",
      at: [
        [10, 90],
        [0, 100],
        [0, 85],
      ],
    },
  ],
};
export const SYSTEM: Record<System, string> = { ew: "the Soil Survey of England and Wales", usda: "the US Department of Agriculture" };

/** The class of one soil, by the system's written limits. The three are taken as shares of their own sum, so 99 or 101 from rounding does no harm. */
export function classOf(sys: System, sand: number, silt: number, clay: number): string {
  const sum = sand + silt + clay;
  if (!(sum > 0)) return "";
  const c = r((clay * 100) / sum),
    s = r((sand * 100) / sum),
    z = r(100 - c - s);
  if (r(z + 1.5 * c) < 15) return "sand";
  if (r(z + 2 * c) < 30) return "loamy sand";
  if (sys === "ew") {
    if ((c >= 35 && s >= 45) || (c >= 30 && z <= 20 && s >= 45)) return "sandy clay";
    if (c >= 35) return z >= 45 ? "silty clay" : "clay";
    if (c >= 18) return s >= 50 ? "sandy clay loam" : s >= 20 ? "clay loam" : "silty clay loam";
    return s >= 50 ? "sandy loam" : s >= 20 ? "sandy silt loam" : "silt loam";
  }
  if (c >= 35 && s > 45) return "sandy clay";
  if (c >= 40) return z >= 40 ? "silty clay" : "clay";
  if (c >= 20 && z < 28 && s > 45) return "sandy clay loam";
  if (c >= 27) return s > 20 ? "clay loam" : "silty clay loam";
  if (z >= 80 && c < 12) return "silt";
  if (z >= 50) return "silt loam";
  return c >= 7 && s <= 52 ? "loam" : "sandy loam";
}
const r = (v: number): number => Math.round(v * 1e6) / 1e6;

/** How far a soil stands from the nearest border between two classes, in points of a hundred. */
export function toBorder(sys: System, sand: number, silt: number, clay: number): number {
  const sum = sand + silt + clay,
    p = flat((clay * 100) / sum, (sand * 100) / sum);
  let near = Infinity;
  for (const t of TEXTURES[sys])
    t.at.forEach((a, k) => {
      const b = t.at[(k + 1) % t.at.length]!;
      if ((a[0] === 0 && b[0] === 0) || (a[1] === 0 && b[1] === 0) || (a[0] + a[1] === 100 && b[0] + b[1] === 100)) return;
      near = Math.min(near, away(p, flat(a[0], a[1]), flat(b[0], b[1])));
    });
  return near;
}
/** On the triangle itself, where a step of one in a hundred is the same length whichever way it is taken. */
const flat = (clay: number, sand: number): [number, number] => [100 - sand - clay / 2, (clay * Math.sqrt(3)) / 2];
function away(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
}

const EW =
    /\bEngland (?:and|&) Wales\b|\bSSEW\b|\bLandIS\b|\bHodgson\b|\bNatural England\b|\bCranfield\b|\b(?:UK|British)\b(?: \w+){0,3} (?:texture|textural|triangle|classes|classification)\b/i,
  US =
    /\bUSDA\b|\bUS Department of Agriculture\b|\bUnited States Department of Agriculture\b|\bNRCS\b|\bSoil Survey Staff\b|\b(?:US|American)\b(?: \w+){0,3} (?:texture|textural|triangle|classes|classification)\b/i;
/** The system a write-up names. Null when it names neither, or both. */
export const systemIn = (text: string): System | null => {
  const a = EW.test(text),
    b = US.test(text);
  return a === b ? null : a ? "ew" : "usda";
};
/** A class as people type it: "Sandy-loam", "SCL", "silty loam", "medium sandy loam". "" when it is none of a system's. */
export function textureIn(sys: System, word: string): string {
  const w = word
      .toLowerCase()
      .replace(/[-_/]+/g, " ")
      .replace(/\b(?:fine|medium|coarse|very|heavy|light|calcareous|organic|humose|stony)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^silty loam$/, "silt loam")
      .replace(/s$/, ""),
    short: Record<string, string> = {
      c: "clay",
      zc: "silty clay",
      sic: "silty clay",
      sc: "sandy clay",
      cl: "clay loam",
      zcl: "silty clay loam",
      sicl: "silty clay loam",
      scl: "sandy clay loam",
      sl: "sandy loam",
      szl: "sandy silt loam",
      zl: "silt loam",
      sil: "silt loam",
      ls: "loamy sand",
      s: "sand",
      l: "loam",
      z: "silt",
      si: "silt",
    },
    full = short[w] ?? w;
  return TEXTURES[sys].some((t) => t.name === full) ? full : "";
}
/** "More clay" is a part of a soil. "Two are clay" is what kind it is. */
const KIND = /\b(?:is|are|was|were|be|as|a|to|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s$/i;
/** The classes words name, the longest first at each place: "silty clay loam" is never also "clay loam". */
export function namedIn(sys: System, words: string): { name: string; at: number }[] {
  const all = [...TEXTURES[sys].map((t) => t.name)].sort((a, b) => b.length - a.length),
    out: { name: string; at: number }[] = [],
    re = new RegExp(`\\b(${all.map((n) => n.replace(/ /g, "[ -]")).join("|")})s?\\b`, "gi");
  for (const m of words.replace(/silty loam/gi, "silt loam ").matchAll(re))
    if (/[ -]|loam/i.test(m[1]!) || KIND.test(words.slice(0, m.index))) out.push({ name: m[1]!.toLowerCase().replace(/-/g, " "), at: m.index });
  return out;
}
