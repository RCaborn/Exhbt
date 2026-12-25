/**
 * The words of the key given to the sets they stand for.
 */
import type { BarLot, BoxLot, Lot, Work } from "./types";
import { crossShape, isStroke, markerShape } from "./markers";
import { lum, near, uniq } from "./small";

type Any = Lot | BarLot | BoxLot;

export function namesOf(w: Work) {
  const { g, M, series, barInfo, boxInfo, ends } = w;
  const all: Any[] = [...series, ...(barInfo?.series ?? []), ...(boxInfo?.series ?? [])];
  if (M.legend) {
    const hit = new Set<Any>();
    for (const e of M.legend) {
      const ks = e.keys,
        col = uniq(ks.flatMap((k) => [k.fill, k.stroke]).filter((c) => c && lum(c) < 0.97)),
        hasLine = ks.some((k) => isStroke(k)),
        dash = ks.find((k) => k.dash)?.dash ?? false,
        shp =
          ks.map((k) => (isStroke(k) ? null : markerShape(k)?.shape)).filter(Boolean)[0] ??
          (ks.length >= 2 && ks.every(isStroke) ? crossShape(ks) : null);
      let c = all.filter((s) => !hit.has(s) && (col.includes(s.colour ?? null) || (s.line && col.includes(s.line))));
      if (c.length > 1) {
        const byShape = c.filter((s) => (shp ? s.shape === shp : s.bare || s.kind === "bars" || s.kind === "boxes"));
        if (byShape.length) c = byShape;
      }
      if (c.length > 1) {
        const near1 = (q: (s: Any) => boolean) => c.filter(q),
          a1 = near1((s) => (s.dash || false) === dash),
          a2 = near1((s) => String(s.dash || "").split("|")[0] === String(dash || "").split("|")[0]),
          a3 = near1((s) => !!s.dash === !!dash);
        c = a1.length ? a1 : a2.length ? a2 : a3.length ? a3 : c;
      }
      if (c.length === 1 && !!c[0].dash !== !!dash && ks.every(isStroke) && c[0].bare) c = [];
      if (c.length === 1) {
        c[0].name = e.name;
        hit.add(c[0]);
      } else if (c.length > 1) {
        if (!g.manyColours) g.blockers.push(`the key "${e.name}" matches ${c.length} sets of marks`);
      } else if (!(g.area && ks.some((k) => k.rect))) {
        // a key can name a limit drawn right across the graph
        const across = ks.every(isStroke) ? M.rules.filter((r) => col.includes(r.stroke ?? r.fill) && !!r.dash === !!dash) : [];
        if (across.length === 1) w.ruled.set(across[0], e.name);
        else (g.missing ??= []).push(e.name);
      }
      (g.keys ??= []).push({ name: e.name, colours: col, dashed: !!dash });
    }
    g.legend = M.legend.map((e) => e.name);
    if (M.keyTitle) g.keyTitle = M.keyTitle;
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
