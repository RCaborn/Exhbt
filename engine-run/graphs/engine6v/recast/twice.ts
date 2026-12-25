import type { Reading } from "../recast";
import type { Col, Table } from "../table";
import type { Material } from "../read-all";
import { at, mean, own, round, spelled, text, wordsIn } from "./shared";

/**
 * Two ways of measuring, each used on the same few goes: "J1_FP, J1_APP, J2_FP, J2_APP". What is asked is how far the two ways are apart, so each case has one
 * average for each way, over the goes both ways have. The goes against one another are no finding.
 */
type Grid = { ways: [string, string]; goes: string[]; at: Map<string, Col>; go: string };
function crossed(cols: readonly Col[]): Grid | null {
  const cut = (n: string) => {
      const w = n
        .trim()
        .split(/[\s_.-]+/)
        .filter(Boolean);
      return w.length === 2
        ? w
        : /^([A-Za-z]+)(\d{1,2})$/.test(n.trim())
          ? [n.trim().replace(/\d+$/, ""), n.trim().replace(/^\D+/, "")]
          : w.length === 3
            ? /\d/.test(w[2]!)
              ? [w[0]!, `${w[1]}${w[2]}`]
              : [`${w[0]}${w[1]}`, w[2]!]
            : null;
    },
    C = cols.flatMap((c) => {
      const w = cut(c.name.replace(/\s*\([^)]*\)\s*$/, ""));
      return w ? [{ c, w }] : [];
    });
  for (const [g, y] of [
    [0, 1],
    [1, 0],
  ] as const) {
    const on = C.filter((q) => /\d$/.test(q.w[g]!) && !/\d$/.test(q.w[y]!)),
      stem = (s: string) => s.replace(/\d+$/, "").toLowerCase(),
      first = on[0] && stem(on[0].w[g]!),
      same = on.filter((q) => stem(q.w[g]!) === first),
      ways = [...new Set(same.map((q) => q.w[y]!))],
      goes = [...new Set(same.map((q) => q.w[g]!))];
    if (ways.length !== 2 || goes.length < 2 || same.length !== ways.length * goes.length) continue;
    return { ways: ways as [string, string], goes, at: new Map(same.map((q) => [`${q.w[y]} ${q.w[g]}`, q.c])), go: first ?? "" };
  }
  return null;
}
const AGREE =
  /\b(?:agree\w*|bland|limits of agreement|bias|against (?:a|the) (?:gold|reference)|valid\w*|reliab\w*|compared? (?:with|to|against)|same (?:jump|thing|sample|reading|person|patient|site)|both (?:methods|ways|devices|tools)|two (?:methods|ways|devices|tools))\b/i;
/** Words that are said only of two ways of measuring one thing. */
const SURE =
  /\b(?:agreement|agree|bland|limits of agreement|valid(?:ity|ate[ds]?|ation)|reliab\w*|both (?:methods|ways|devices|tools|markers|raters)|two (?:methods|ways|devices|tools|markers|raters))\b/i;
/** The way that is the yardstick is the one the other is held against. */
const yard = (ways: [string, string], names: [string, string], m: Material): boolean => {
  const T = text(m).toLowerCase(),
    pos = (s: string) =>
      new RegExp(`(?:with|to|against|than|on)\\s+(?:an?\\s|the\\s)?${s.toLowerCase().replace(/[^\w ]/g, "\\$&")}`).test(T) ? 1 : 0;
  return pos(names[0]) >= pos(names[1]) || /\b(?:ref|gold|std|lab|true|standard)\b/i.test(ways[0]);
};

export const twice: Reading = (m) =>
  own(m).flatMap((t: Table) => {
    const g = crossed(t.cols.filter((c) => !c.made && !!c.num && c.type !== "date"));
    if (!g || t.n < 5 || !AGREE.test(text(m))) return [];
    const id = t.cols.find((c) => !c.made && new Set(c.raw).size === t.n && ![...g.at.values()].includes(c)),
      called = g.ways.map((w) => spelled(w, t, m) ?? (w.length > 3 ? w : null)) as [string | null, string | null],
      names = g.ways.map((w, k) => wordsIn(called[k] ?? w).replace(/^./, (q) => q.toUpperCase())) as [string, string];
    const order = yard(g.ways, names, m) ? [0, 1] : [1, 0],
      dp = Math.max(...[...g.at.values()].map((c) => c.dp));
    let short = 0;
    const rows = Array.from({ length: t.n }, (_, i) => i)
      .filter((i) => t.keep[i] !== 0)
      .flatMap((i) => {
        const V = g.goes
          .map((q) => order.map((k) => at(t, g.at.get(`${g.ways[k]} ${q}`)!, i)))
          .filter((v) => v.every((x) => x !== null)) as number[][];
        if (!V.length) return [];
        if (V.length < g.goes.length) short++;
        return [[id?.raw[i] ?? String(i + 1), round(mean(V.map((v) => v[0]!)), dp + 1), round(mean(V.map((v) => v[1]!)), dp + 1)]];
      });
    if (rows.length < 5) return [];
    const unit = [...g.at.values()][0]!.unit ?? /\bin (cm|mm|m|kg|g|s|ms|bpm|mmHg)\b/.exec((t.over ?? []).join(" "))?.[1];
    return [
      {
        from: t,
        head: [id?.name ?? "Case", ...order.map((k) => `${names[k]}${unit ? ` (${unit})` : ""}`)],
        rows,
        ask: ["agree"],
        ...(SURE.test(text(m)) ? { ways: true } : {}),
        instead: ["agree"],
        rowName: t.rowName,
        notes: [
          `Each reading is the average of ${g.goes.length} goes${short ? `, and of the ones measured both ways where one was missed (${short} of ${rows.length})` : ""}.`,
        ],
      },
    ];
  });
