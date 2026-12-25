import { squash } from "../num";
import { READ_LIMITS } from "../recipe";
import { cell, tableOf, type Column, type Found, type Held } from "./bytes";

/** The other shapes a JSON file of data comes in: columns of one length, pandas' several layouts, and GeoJSON, where each place is a row. */
type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const text = (c: unknown): string =>
  c === null || c === undefined || typeof c === "object"
    ? ""
    : typeof c === "boolean"
      ? c
        ? "yes"
        : "no"
      : typeof c === "number"
        ? cell(c)
        : String(c);

/** The tables, or null where the file is a plain list of records or nothing this knows. */
export function readShapes(v: unknown, file: string): Held | null {
  const problems: string[] = [],
    tables = shapes(v, file, problems);
  return tables ? { tables, problems } : null;
}
function shapes(v: unknown, file: string, problems: string[]): Found[] | null {
  if (!obj(v))
    return Array.isArray(v) &&
      v.length > 1 &&
      v.slice(0, 50).every((r) => Array.isArray(r) && r.length > 0 && r.length < 200 && r.every((c) => !obj(c) && !Array.isArray(c))) &&
      (v[0] as unknown[]).every((c) => typeof c === "string")
      ? [grid(v[0] as unknown[], v.slice(1) as unknown[][], file, problems)]
      : null;
  if (Array.isArray(v.features) && (v.type === "FeatureCollection" || v.features.some((f) => obj(f) && f.type === "Feature"))) {
    const t = places(v.features, file, problems);
    return t ? [t] : [];
  }
  if (v.type === "Feature") {
    const t = places([v], file, problems);
    return t ? [t] : [];
  }
  // {"columns": [...], "data": [[...], ...]}
  const names = v.columns ?? v.fields ?? v.header,
    rows = v.data ?? v.rows ?? v.values;
  if (Array.isArray(names) && Array.isArray(rows) && rows.length > 1 && rows.every((r) => Array.isArray(r)))
    return [
      grid(
        names.map((n) => (obj(n) ? (n.name ?? n.label ?? "") : n)),
        rows as unknown[][],
        file,
        problems,
      ),
    ];
  const all = Object.entries(v),
    found: Found[] = [];
  if (!all.length || all.length > 5000) return null;
  // {"week": [1, 2, 3], "height": [2.1, 3.4, 5.2]}
  const lists = all.filter(
      (e): e is [string, unknown[]] => Array.isArray(e[1]) && e[1].length > 1 && !e[1].some((c) => c !== null && typeof c === "object"),
    ),
    sizes = new Map<number, [string, unknown[]][]>();
  for (const e of lists) sizes.set(e[1].length, [...(sizes.get(e[1].length) ?? []), e]);
  for (const [n, set] of sizes)
    if (set.length > 1 || (lists.length === 1 && set[0]![1].some((c) => typeof c === "number")))
      found.push(
        tableOf(
          set.map(([name, c]): Column => ({ name, at: (i) => text(c[i]) })),
          n,
          file,
          problems,
        ),
      );
  if (found.length) return found;
  // {"height": {"0": 2.1, "1": 3.4}, "week": {"0": 1, "1": 2}}, as pandas writes it; or {"Leeds": {"rain": 12, "sun": 4}, "Hull": {...}}, a row for each name.
  const inner = all.filter((e): e is [string, Obj] => obj(e[1]));
  if (inner.length > 1 && inner.length === all.length && inner.every(([, o]) => Object.values(o).every((c) => c === null || typeof c !== "object"))) {
    const keys = [...new Set(inner.slice(0, 500).flatMap(([, o]) => Object.keys(o)))],
      first = Object.keys(inner[0]![1]);
    if (!keys.length || !inner.every(([, o]) => Object.keys(o).length >= keys.length * 0.6)) return null;
    if (first.every((k, i) => k === String(i))) {
      const n = Math.max(...inner.map(([, o]) => Object.keys(o).length));
      return n > 1
        ? [
            tableOf(
              inner.map(([name, o]) => ({ name, at: (i) => text(o[String(i)]) })),
              n,
              file,
              problems,
            ),
          ]
        : null;
    }
    return [
      tableOf(
        [{ name: " ", at: (i) => inner[i]![0] }, ...keys.map((k): Column => ({ name: k, at: (i) => text(inner[i]![1][k]) }))],
        inner.length,
        file,
        problems,
      ),
    ];
  }
  return null;
}
const grid = (names: unknown[], rows: unknown[][], file: string, problems: string[]) =>
  tableOf(
    names.slice(0, 5000).map((n, k): Column => ({ name: squash(text(n)) || `Column ${k + 1}`, at: (i) => text(rows[i]![k]) })),
    rows.length,
    file,
    problems,
  );

/** One row for each place: what is known about it, and where it is. */
function places(list: unknown[], file: string, problems: string[]): Found | null {
  const all = list.slice(0, READ_LIMITS.rows).filter(obj);
  if (!all.length) return null;
  const about = all.map((f) => (obj(f.properties) ? f.properties : {})),
    at = all.map((f) => middle(f.geometry, 0)),
    keys = [...new Set(about.slice(0, 500).flatMap((p) => Object.keys(p)))].filter((k) =>
      about.some((p) => p[k] !== null && p[k] !== undefined && typeof p[k] !== "object"),
    );
  // Some files keep metres on a national grid instead of degrees.
  const degrees = at.every((q) => !q || (Math.abs(q[0]) <= 360 && Math.abs(q[1]) <= 90)),
    has = (n: RegExp) => keys.some((k) => n.test(k.trim())),
    where: Column[] = at.some(Boolean)
      ? [
          { name: degrees ? "Latitude" : "Northing", at: (i) => (at[i] ? String(Number(at[i]![1].toFixed(degrees ? 6 : 1))) : "") },
          { name: degrees ? "Longitude" : "Easting", at: (i) => (at[i] ? String(Number(at[i]![0].toFixed(degrees ? 6 : 1))) : "") },
        ]
      : [];
  const own = has(/^(?:lat|latitude|northing)$/i) && has(/^(?:lon|lng|long|longitude|easting)$/i),
    cols: Column[] = [...(own ? [] : where), ...keys.map((k): Column => ({ name: k, at: (i) => text(about[i]![k]) }))];
  if (!cols.length) return null;
  const areas = all.some((f) => obj(f.geometry) && /Polygon/.test(String(f.geometry.type)));
  // The place goes last, after what it is called, but inside the columns that are read.
  const put = own || cols.length <= READ_LIMITS.columns ? [...cols.slice(own ? 0 : where.length), ...(own ? [] : where)] : cols;
  const lines = drawn(all.map((f) => f.geometry));
  return tableOf(put, all.length, file, problems, {
    ...(lines.length ? { lines } : {}),
    ...(areas && !own ? { notes: ["Each area's latitude and longitude are its middle."] } : {}),
  });
}
/** Every line there is, an area's edge included, thinned evenly to what a drawing needs. */
function drawn(shapes: unknown[]): number[][] {
  const all: unknown[][] = [],
    take = (g: unknown, deep: number): void => {
      if (!obj(g) || deep > 4) return;
      if (g.type === "GeometryCollection" && Array.isArray(g.geometries)) {
        for (const q of g.geometries.slice(0, 50)) take(q, deep + 1);
        return;
      }
      const c = g.coordinates;
      if (!Array.isArray(c)) return;
      if (g.type === "LineString") all.push(c);
      else if (g.type === "MultiLineString" || g.type === "Polygon") all.push(...c.filter(Array.isArray));
      else if (g.type === "MultiPolygon") for (const p of c) if (Array.isArray(p)) all.push(...p.filter(Array.isArray));
    };
  for (const g of shapes) take(g, 0);
  const most = [...all].sort((a, b) => b.length - a.length).slice(0, 2000),
    step = Math.max(1, Math.ceil(most.reduce((a, l) => a + l.length, 0) / 40_000));
  return most.map((l) => l.filter((_, i) => i % step === 0 || i === l.length - 1).flatMap((p) => spot(p) ?? [])).filter((l) => l.length > 3);
}
type Spot = [number, number];
const spot = (p: unknown): Spot | null =>
  Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? [p[0] as number, p[1] as number] : null;
/** Where a shape is: a point as it stands, the middle of a line's or a cluster's points, and the balance point of an area's largest part. */
function middle(g: unknown, deep: number): Spot | null {
  if (!obj(g) || deep > 4) return null;
  const c = g.coordinates;
  if (g.type === "GeometryCollection") {
    for (const q of Array.isArray(g.geometries) ? g.geometries.slice(0, 50) : []) {
      const m = middle(q, deep + 1);
      if (m) return m;
    }
    return null;
  }
  if (g.type === "Point") return spot(c);
  if (!Array.isArray(c)) return null;
  const mean = (pts: unknown[]): Spot | null => {
    let x = 0,
      y = 0,
      n = 0;
    for (const p of pts) {
      const s = spot(p);
      if (s) {
        x += s[0];
        y += s[1];
        n++;
      }
    }
    return n ? [x / n, y / n] : null;
  };
  if (g.type === "MultiPoint" || g.type === "LineString") return mean(c);
  if (g.type === "MultiLineString") return mean(c.flatMap((l) => (Array.isArray(l) ? l.slice(0, 20_000) : [])));
  const rings: unknown[] = g.type === "Polygon" ? [c[0]] : g.type === "MultiPolygon" ? c.map((p) => (Array.isArray(p) ? p[0] : null)) : [];
  let best: Spot | null = null,
    most = -1;
  for (const ring of rings) {
    if (!Array.isArray(ring)) continue;
    const pts = ring.map(spot).filter((s): s is Spot => !!s),
      o = pts[0];
    if (!o) continue;
    let a = 0,
      x = 0,
      y = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!,
        q = pts[(i + 1) % pts.length]!,
        k = (p[0] - o[0]) * (q[1] - o[1]) - (q[0] - o[0]) * (p[1] - o[1]);
      a += k;
      x += (p[0] + q[0] - 2 * o[0]) * k;
      y += (p[1] + q[1] - 2 * o[1]) * k;
    }
    if (Math.abs(a) > most) {
      most = Math.abs(a);
      best = a ? [o[0] + x / (3 * a), o[1] + y / (3 * a)] : mean(pts);
    }
  }
  return best;
}
