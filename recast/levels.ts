import { against, speaksOf } from "../forms/curve/shared";
import type { Reading } from "../recast";
import type { Col } from "../table";
import { isUnit } from "../num";
import { at, heading, own, text, usable, wordsIn } from "./shared";

/**
 * A dose or a concentration read again with and without something else, whose amount stands in a column of its own: "phosphate_mM" with 0 and 2 in it. That column
 * only sorts the readings into two curves, or three or four, and each is named by its amount.
 */
const ALONG =
    /\b(?:conc\w*|dose|substrate|dilution|temperature|temp|depth|distance|time|voltage|current|ph|light|intensity|pressure|speed|flow|frequency)\b/i,
  AMOUNT = /^(?:[pn\u00b5\u03bcm]?M|[mn\u00b5\u03bcu]?g\/m?L|%|ppm|mg|\u00b0C|V|mV|A|mA|m|cm|kPa|bar|lux)$/;
export const levels: Reading = (m) =>
  own(m).flatMap((t) => {
    const { rows, note } = usable(t, m),
      cs = t.cols.filter((c) => !c.made && !!c.num && c.type !== "date"),
      kinds = (c: Col) => new Set(rows.map((i) => at(t, c, i)).filter((v) => v !== null)).size,
      unitOf = (c: Col): string | undefined => /[_\s(]([mn\u00b5\u03bcu]?g\/m?L|[mn\u00b5\u03bcu]?mol\/L)\)?$/.exec(c.name)?.[1] ?? c.unit,
      dose = (c: Col) => AMOUNT.test(unitOf(c) ?? "") || ALONG.test(wordsIn(c.name));
    if (rows.length < 10 || t.cols.some((c) => !c.made && c.type === "group" && !c.num && new Set(c.raw).size < 6)) return [];
    for (const g of cs)
      for (const x of cs)
        for (const y of cs) {
          if (g === x || x === y || g === y || !dose(g) || !dose(x)) continue;
          const kg = kinds(g),
            kx = kinds(x),
            ky = kinds(y);
          if (
            kg < 2 ||
            kg > 4 ||
            kx < 5 ||
            ky < kx * 1.2 ||
            rows.length < kg * kx * 0.8 ||
            !speaksOf(text(m), y) ||
            !(against(y.name, x.name, m) || /\b(?:curves?|against|along|fitted?)\b/i.test(text(m)))
          )
            continue;
          const gu = unitOf(g) ?? "",
            name = wordsIn(
              gu && g.name.replace(/[)\s]+$/, "").endsWith(gu)
                ? g.name
                    .replace(/[)\s]+$/, "")
                    .slice(0, -gu.length)
                    .replace(/[_\s(]+$/, "")
                : heading(g).replace(/\([^)]*\)$/, ""),
            ).replace(/^[a-z]/, (c) => c.toUpperCase()),
            zero = (v: number) =>
              v === 0 ? `No ${name.toLowerCase()}` : `${v}${gu === "%" ? "" : " "}${gu} ${name.toLowerCase()}`.replace(/\s+/g, " ").trim(),
            X = heading(x, t, m),
            Y = heading(y, t, m),
            got = rows.flatMap((i) => {
              const a = at(t, g, i),
                b = at(t, x, i),
                c = at(t, y, i);
              return a === null || b === null || c === null ? [] : [[zero(a), b, c]];
            });
          return [
            {
              from: t,
              head: [name, X, Y],
              rows: got,
              rowName: "reading",
              notes: note,
              offers: [
                {
                  form: "curve" as const,
                  parts: { x: X, y: Y, name },
                  set: { kind: "line", ...(isUnit(/\(([^)]*)\)$/.exec(Y)?.[1] ?? "") ? {} : { say: true }) },
                  says: `${wordsIn(Y.replace(/\([^)]*\)$/, "")).toLowerCase()} along ${wordsIn(X.replace(/\([^)]*\)$/, ""))}, a curve for each amount of ${name.toLowerCase()}`,
                },
              ],
            },
          ];
        }
    return [];
  });
