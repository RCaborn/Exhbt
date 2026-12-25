import { cap } from "./laid";
import { ABOUT } from "./copied";
import type { Checked } from "@/components/graphs/draw";
import { limitThere } from "./held";
import { about } from "./likeness";
import { unitFactor } from "./num";
import type { Paper } from "./paper";
import type { Material } from "./read-all";
import { written } from "./written";

/**
 * The line the write-up judges its numbers by ("at least 50 mm"), drawn on a picture of the file's own rows. The answer names it, and it stands only where the
 * write-up gives it for this measure in this unit, and where it falls among the readings or near them. A picture with a line already keeps its own.
 */
export function bounded(g: Checked, a: { limit?: { value: string; name: string; on: string }; measure: string }, paper: Paper, m: Material): Checked {
  const r = g.recipe,
    l = a.limit,
    w = l?.value ? written(l.value)[0] : undefined,
    form = r.form;
  if (!l || !w || !l.name.trim() || l.on === "across" || r.guide || !["marks", "time", "cloud"].includes(form) || (r.log?.length && w.v <= 0))
    return g;
  const y = r.y[0],
    name = y ? (r.names?.[y] ?? y) : "";
  if (!y || (form === "marks" && r.y.length > 1 && !r.small) || !(about(a.measure, name) >= 0.5 || about(name, a.measure) >= 0.5)) return g;
  const t = m.tables.find((q) => q.id === r.table),
    held = r.y.flatMap((n) => {
      const c = g.data?.cols.find((q) => q.name === n),
        own = t?.cols.find((q) => q.name === n);
      return [
        {
          unit: c?.unit ?? own?.unit,
          v: own?.num
            ? Array.from(own.num as ArrayLike<number>).filter((_, i) => t!.keep[i])
            : (c?.v ?? []).map((v) => (v === null ? NaN : v / 10 ** (c?.dp ?? 0))),
        },
      ];
    }),
    unit = held[0]!.unit,
    V = held.flatMap((q) => q.v).filter((v) => Number.isFinite(v));
  const k = w.unit && unit ? unitFactor(w.unit, unit) : 1;
  if (V.length < 3 || !k || held.some((q) => q.unit !== unit) || limitThere(w, l.name, a.measure, unit, paper) !== null) return g;
  const v = Math.round(w.v * k * 1e6) / 1e6,
    lo = Math.min(...V),
    hi = Math.max(...V),
    span = hi - lo || Math.abs(hi) || 1;
  if (v < lo - span * 0.6 || v > hi + span * 0.6) return g;
  const id = `S${1 + Math.max(0, ...r.stated.map((s) => Number(s.id.slice(1)) || 0))}`;
  return {
    ...g,
    recipe: {
      ...r,
      stated: [...r.stated, { id, text: k === 1 ? w.text.replace(/[^\d.,-]+$/, "") : String(v), value: v, ...(unit ? { unit } : {}), quote: "" }],
      guide: {
        kind: "level",
        at: id,
        axis: form === "marks" ? "x" : "y",
        name: ABOUT.test(l.value) ? `${cap(l.name.trim())}, about` : cap(l.name.trim()),
      },
    },
  };
}
