import { speaksOf, spoken } from "../forms/curve/shared";
import type { Reading } from "../recast";
import type { Col, Table } from "../table";
import { at, heading, own, text, tokens, wordsIn } from "./shared";

/**
 * Two files about the same places: one says how far out, how deep or how high each site is, and the other holds the readings, by the number of the site. The
 * finding is about the distance, so each reading is given its site's own.
 */
const ALONG =
  /\b(?:distance|depth|height|altitude|elevation|dose|conc\w*|temperature|age|size|area|slope|angle|salinity|ph|light|width|dist|chainage|exposure|income|density)\b/i;
const key = (c: Col): string =>
  tokens(c.name)
    .filter((w) => !/^(?:id|no|number|code|name|num)$/.test(w))
    .join(" ");
const same = (r: string | undefined): string => {
  const s = (r ?? "").trim().toLowerCase();
  return /^\d+(?:\.0+)?$/.test(s) ? String(Number(s)) : s;
};
/** A heading in small letters without its unit: "Hedge / Width (m)" and "width m" both end in width. */
const said = (c: Col): string =>
  heading(c)
    .replace(/\([^)]*\)$/, "")
    .trim()
    .toLowerCase();
export const joined: Reading = (m) => {
  const T = own(m),
    out: ReturnType<Reading> = [];
  for (const A of T)
    for (const k of A.cols) {
      if (k.made || !key(k) || A.n < 5 || new Set(k.raw.map(same)).size !== A.n) continue;
      const X = A.cols.filter(
        (c) =>
          c !== k && !c.made && !!c.num && ALONG.test(wordsIn(c.name)) && new Set(k.raw.map((_, i) => at(A, c, i))).size >= 5 && speaksOf(text(m), c),
      );
      if (!X.length) continue;
      for (const B of T) {
        if (B === A || B.from.kind === "doc-table") continue;
        const j = B.cols.find((c) => !c.made && key(c) === key(k));
        if (!j || X.some((x) => B.cols.some((c) => said(c).endsWith(said(x))))) continue;
        const where = new Map(k.raw.map((r, i) => [same(r), i])),
          rows = Array.from({ length: B.n }, (_, i) => i).filter((i) => B.keep[i] !== 0),
          hit = rows.filter((i) => where.has(same(j.raw[i])));
        if (hit.length < rows.length * 0.8 || hit.length < 8) continue;
        const ys = B.cols
            .filter(
              (c) =>
                c !== j &&
                !c.made &&
                !!c.num &&
                (c.type === "number" || (c.type === "order" && !c.levels)) &&
                !/^(?:no\.?|id|row|n|#|index)$/i.test(c.name.trim()) &&
                spoken(c, m) > 0,
            )
            .sort((a, b) => spoken(b, m) - spoken(a, m))
            .slice(0, 1),
          x = X.sort((a, b) => spoken(b, m) - spoken(a, m))[0]!,
          spot = A.cols.find((c) => c !== k && c !== x && !c.made && !c.num && (c.type === "group" || c.type === "label"));
        if (!ys.length) continue;
        const y = ys[0]!,
          hx = heading(x),
          hy = heading(y);
        out.push({
          from: B,
          head: [wordsIn(k.name).replace(/^./, (q) => q.toUpperCase()), hx, hy, ...(spot ? ["Where"] : [])],
          rowName: "reading",
          rows: hit.flatMap((i) => {
            const a = where.get(same(j.raw[i]))!,
              vx = at(A, x, a),
              vy = at(B, y, i);
            return vx === null || vy === null ? [] : [[k.raw[a]!, vx, vy, ...(spot ? [spot.raw[a] ?? ""] : [])]];
          }),
          notes: [`Each reading's ${wordsIn(x.name).toLowerCase()} is its ${wordsIn(k.name).toLowerCase()}'s, from ${A.from.file}.`],
          offers: [
            {
              form: "curve",
              parts: { x: hx, y: hy, ...(spot ? { where: "Where" } : {}) },
              set: { kind: "line" },
              says: `every ${wordsIn(hy.replace(/\([^)]*\)$/, "")).toLowerCase()} reading along ${wordsIn(hx.replace(/\([^)]*\)$/, "")).toLowerCase()}`,
            },
          ],
        });
      }
    }
  return out;
};
