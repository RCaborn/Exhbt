/**
 * The words of the key given to the sets they stand for.
 */
import type { BarLot, Lot, Work } from "./types";
import { crossShape, markerShape } from "./markers";
import { lum, near, uniq } from "./small";

export function namesOf(w: Work) {
  const { g, M, series, barInfo, ends } = w;
  const all: (Lot | BarLot)[] = [...series, ...(barInfo?.series ?? [])];
  if (M.legend) {
    const hit = new Set<Lot | BarLot>();
    for (const e of M.legend) {
      const ks = e.keys,
        col = uniq(ks.flatMap((k) => [k.fill, k.stroke]).filter((c) => c && lum(c) < 0.97)),
        hasLine = ks.some((k) => k.pts.length === 2 || (k.pts.length === 3 && k.h < 0.2)),
        dash = ks.find((k) => k.dash)?.dash ?? false,
        shp =
          ks.map((k) => (k.pts.length === 2 ? null : markerShape(k)?.shape)).filter(Boolean)[0] ??
          (ks.length >= 2 && ks.every((k) => k.pts.length === 2) ? crossShape(ks) : null);
      let c = all.filter((s) => !hit.has(s) && (col.includes(s.colour ?? null) || (s.line && col.includes(s.line))));
      if (c.length > 1) {
        const byShape = c.filter((s) => (shp ? s.shape === shp : s.bare || s.kind === "bars"));
        if (byShape.length) c = byShape;
      }
      if (c.length > 1) {
        const near1 = (q: (s: Lot | BarLot) => boolean) => c.filter(q),
          a1 = near1((s) => (s.dash || false) === dash),
          a2 = near1((s) => String(s.dash || "").split("|")[0] === String(dash || "").split("|")[0]),
          a3 = near1((s) => !!s.dash === !!dash);
        c = a1.length ? a1 : a2.length ? a2 : a3.length ? a3 : c;
      }
      if (c.length === 1 && !!c[0].dash !== !!dash && ks.every((k) => k.pts.length === 2) && c[0].bare) c = [];
      if (c.length === 1) {
        c[0].name = e.name;
        hit.add(c[0]);
      } else if (c.length > 1) {
        if (!g.manyColours) g.blockers.push(`the key "${e.name}" matches ${c.length} sets of marks`);
      } else if (!(g.area && ks.some((k) => k.rect))) g.blockers.push(`the key "${e.name}" has no marks that match it`);
    }
    g.legend = M.legend.map((e) => e.name);
  }

  // small marks drawn on the ends of the error bars belong to the bars
  for (let i = series.length - 1; i >= 0; i--) {
    const s = series[i];
    if (s.kind !== "points" || s.name || s.at.length < 4) continue;
    if (
      s.at.filter((p) =>
        ends.some(([x, y, v, own]) => own !== s && (v ? near(x, p[0], 0.5) && near(y, p[1], s.size!) : near(y, p[1], 0.5) && near(x, p[0], s.size!))),
      ).length >=
      0.95 * s.at.length
    )
      series.splice(i, 1);
  }
}
