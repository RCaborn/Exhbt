import { tickSize } from "@/components/graphs/draw/plane";
import { raised } from "@/components/graphs/draw/text";
import { plainName } from "../../num";
import { answers, cap, dots, finish, footAxis, groups, leftAxis, low, made, number, plainScale, r1, say, scale, set, wrap } from "../kit";
import { count, nounsOf, ran, runsOf, straight, type Kin, type P, type Run } from "./shared";
import { lineAt, longs, measured, overName, toldIn, type Long } from "./long";
import type { Graph, Material, Table, Vouched } from "../types";

/**
 * A curve for each setting of one thing, and beside them where each curve starts, or how high it gets, against that setting. The two pictures share their upright scale,
 * and a hairline runs from each curve to its own dot, so that "a straight line with light" is seen to come out of the curves themselves.
 */

type Read = "first" | "most";
type Start = { l: Long; z: number[]; read: Read; by: number; unit?: string; dp: number };
const readOf = (p: readonly P[], how: Read): P => (how === "first" ? p[0]! : p.reduce((a, b) => (b[1] > a[1] ? b : a)));
/** What a setting is where a heading has only its size, "0.5 g". */
const OF: Record<string, string> = {
  g: "Mass",
  mg: "Mass",
  kg: "Mass",
  "\u00b0C": "Temperature",
  V: "Voltage",
  mV: "Voltage",
  mM: "Concentration",
  M: "Concentration",
  "\u00b5M": "Concentration",
  "mol/L": "Concentration",
  "mg/mL": "Concentration",
  "%": "Strength",
  W: "Power",
  N: "Force",
  Hz: "Frequency",
  rpm: "Speed",
  cm: "Length",
  mm: "Length",
  m: "Length",
};
/** The same from a column for each setting, "0.5 g", "1 g", "2 g", where a line over them says what was read. */
function headed(l: Long, t: Table): Long | null {
  const over = overName(t),
    got = l.cols.map((c) => /^\s*(\d+(?:\.\d+)?)\s?([^\d\s(),]{1,8})\s*$/.exec(c.name)),
    u = got[0]?.[2];
  if (!over || !u || !OF[u] || got.some((h) => h?.[2] !== u)) return null;
  const c = l.cols[0]!;
  return {
    ...l,
    names: got.map((h) => h![1]!),
    y: { ...c, name: over.name, unit: over.unit, dp: Math.max(...l.cols.map((q) => q.dp)) },
    by: { ...c, name: OF[u]!, unit: u },
  };
}
function startOf(t: Table, m: Material): Start | null {
  if (t.from.kind === "doc-table") return null;
  for (const l0 of longs(t, m, 9)) {
    const l = l0.by ? l0 : headed(l0, t);
    if (!l) continue;
    if (!l.by || !l.y || l.names.length < 4 || l.rows.length < l.names.length * 8 || l.rows.length > 4000) continue;
    const z = l.names.map(Number);
    if (z.some((v) => !Number.isFinite(v)) || /\b(?:id|no|number|run|sample|trial|rep\w*|person|subject|participant)\b/i.test(plainName(l.by.name)))
      continue;
    const L = l.names.map((_, k) => lineAt(l, k));
    // Every curve runs over the same stretch, reading after reading.
    const lo = L.map((p) => p[0]![0]),
      hi = L.map((p) => p.at(-1)![0]),
      span = Math.max(...hi) - Math.min(...lo);
    if (Math.max(...lo) - Math.min(...lo) > span * 0.05 || L.some((p) => new Set(p.map((q) => q[0])).size < p.length * 0.9)) continue;
    const u = measured(l.y, m).unit;
    let best: Start | null = null,
      top = 0;
    for (const read of ["first", "most"] as const) {
      const v = L.map((p) => readOf(p, read)[1]),
        s = straight(z.map((x, i): P => [x, v[i]!])),
        told = toldIn(v, u, m);
      if (!s || s.r2 < 0.98 || told.hits < Math.max(3, l.names.length - 1)) continue;
      if (told.hits > top) {
        top = told.hits;
        best = { l, z, read, by: told.by, dp: told.dp, ...(told.unit ? { unit: told.unit } : {}) };
      }
    }
    if (best) return best;
  }
  return null;
}
const spotOf = (g: Graph, r: Run): Run["pts"][number] =>
  set<string>(g, "read", "first") === "first" ? r.pts[0]! : r.pts.reduce((a, b) => (b.y > a.y ? b : a));
const settings = (g: Graph) => set<number[]>(g, "z", []);
const nameY = (g: Graph) => `${g.name("y")}${g.col("y")?.unit ? `, ${g.col("y")!.unit}` : ""}`;
const nameX = (g: Graph) => `${g.name("x")}${g.col("x")?.unit ? `, ${g.col("x")!.unit}` : ""}`;
const zUnit = (g: Graph) => set(g, "zUnit", "");
const dpY = (g: Graph) => set(g, "dp", 0);
const line = (g: Graph) => straight(runsOf(g).map((r): P => [settings(g)[r.k] ?? 0, spotOf(g, r).y]));
/** "at no voltage", "at its highest". */
const where = (g: Graph): string => {
  const x0 = runsOf(g)[0]?.pts[0]?.x ?? 0;
  return set<string>(g, "read", "first") === "most"
    ? "at its highest"
    : Math.abs(x0) < 1e-9
      ? `at no ${low(g.name("x"))}`
      : `at the first ${low(g.name("x"))}`;
};

export const starts: Kin = {
  offers(t, m) {
    const q = startOf(t, m);
    if (!q) return [];
    const x = low(measured(q.l.x, m).name),
      y = low(measured(q.l.y!, m).name),
      z = low(settingName(q.l, m).name);
    return [
      {
        form: "family",
        table: t.id,
        parts: { x: q.l.x.name, ...(q.l.cols.length > 1 ? {} : { y: q.l.y!.name, name: q.l.by!.name }) },
        set: { kind: "starts" },
        says: `${y} along ${x}, a curve for each ${z}, and where each ${q.read === "first" ? "starts" : "peaks"} against ${z}`,
      },
    ];
  },
  made(f, o, told, m) {
    const t = m.tables.find((q) => q.id === o.table)!,
      q = startOf(t, m);
    if (!q) return { miss: "no curves to read off" };
    const { l } = q,
      R = l.names.flatMap((_, k) => lineAt(l, k).map(([x, y]) => ({ k, x, y: y * q.by }))),
      z = settingName(l, m),
      x = measured(l.x, m),
      y = measured(l.y!, m),
      [one, many] = nounsOf({ ...told, rowIs: "curve", rowsAre: "curves" }, ""),
      names = l.names.map((n) => (z.unit ? `${n} ${z.unit}` : n)),
      own = Math.max(0, l.y!.dp - Math.round(Math.log10(q.by)));
    return finish(
      f,
      {
        t,
        data: {
          rows: R.length,
          cols: [
            groups(
              "name",
              R.map((r) => names[r.k]!),
              names,
            ),
            made(
              "x",
              R.map((r) => r.x),
              l.x.dp,
              x.unit,
            ),
            made(
              "y",
              R.map((r) => r.y),
              own,
              q.unit,
            ),
          ],
        },
        names: { name: z.name, x: x.name, y: y.name, row: one, rows: many },
        set: { kind: "starts", z: q.z, read: q.read, dp: q.dp, ...(z.unit ? { zUnit: z.unit } : {}) },
        y: ["y"],
      },
      { ...told, strong: [] },
      m.wrote ?? m.text,
    );
  },
  facts(g) {
    const out: Vouched[] = [],
      s = line(g),
      u = g.col("y")?.unit,
      R = runsOf(g),
      z = settings(g),
      put = (key: string, value: number, dp: number, says: string, unit?: string) => out.push({ key, value, dp, says, ...(unit ? { unit } : {}) });
    for (const r of [R[0], R.at(-1), ...R.slice(1, -1)])
      if (r) put(`start:${r.name}`, spotOf(g, r).y, dpY(g), `${r.name} ${low(g.name("y"))} ${where(g)}`, u);
    if (s) {
      put("each", s.b, 4, `slope ${low(g.name("y"))} for every ${zUnit(g) || low(g.name("name"))}`, u);
      put("r2", s.r2, 4, "r squared how straight the line is");
    }
    if (R.length > 1 && spotOf(g, R[0]!).y)
      put("times", spotOf(g, R.at(-1)!).y / spotOf(g, R[0]!).y, 1, `times as much ${low(g.name("y"))} highest against lowest`);
    if (z.length > 1 && z[0]) put("timesZ", z.at(-1)! / z[0]!, 1, `times as much ${low(g.name("name"))}`);
    put("n", R.length, 0, `${low(g.name("name"))} settings curves in all`);
    return out;
  },
  draw(f, s, g) {
    const R = runsOf(g),
      z = tickSize(s),
      Z = settings(g),
      ys = R.flatMap((r) => r.pts.map((p) => p.y)),
      xs = R.flatMap((r) => r.pts.map((p) => p.x)),
      nameRows = wrap(raised(nameY(g), true), s.phone ? 130 : 220, z, "r", s.m),
      top = nameRows.length * z * 1.24 + 16,
      foot = top + (s.phone ? 290 : 340),
      Y = plainScale(Math.min(0, ...ys), Math.max(...ys), foot, top, { n: 6 }),
      y = Y.at,
      left = Math.ceil(Math.max(...Y.ticks.map((t) => s.m(t.text, z, "r")))) + 12,
      right = s.w - (s.phone ? 6 : 14),
      small = s.phone ? (right - left) * 0.34 : 190,
      gap = s.phone ? 18 : 34,
      zx = plainScale(0, Math.max(...Z), left + 4, left + small, { n: s.phone ? 2 : 4 }),
      x = plainScale(Math.min(...xs), Math.max(...xs), left + small + gap, right, { n: s.phone ? 3 : 6 });
    leftAxis(s, y, Y.ticks, left, right, "", 0);
    s.write(
      "ground",
      nameRows.map((text) => ({ text, size: z, tone: "muted" as const })),
      0,
      0,
    );
    s.line("ground", `M${r1(left)} ${r1(y(0))}H${r1(left + small)}M${r1(left + small + gap)} ${r1(y(0))}H${r1(right)}`, "gx-axis");
    const rad = Math.max(1.8, Math.min(3, 34 / Math.sqrt(xs.length))) * (s.phone ? 0.85 : 1),
      spots: P[] = [];
    let ties = "";
    for (const r of R) {
      const p = r.pts.map((q): P => [x.at(q.x), y(q.y)]),
        q = spotOf(g, r),
        a: P = [zx.at(Z[r.k] ?? 0), y(q.y)];
      ran(s, "marks", "soft", p, 1.6);
      dots(s, "marks", "soft", p, rad);
      ties += `M${r1(a[0] + 7)} ${r1(a[1])}H${r1(x.at(q.x) - 6)}`;
      spots.push(a);
      dots(s, "finding", "strong", [[x.at(q.x), y(q.y)]], s.phone ? 3.6 : 4.4);
    }
    s.line("guides", ties, "gx-lead gx-gap");
    const fit = line(g);
    if (fit) {
      const z0 = Math.max(0, -fit.a / fit.b),
        z1 = Math.max(...Z);
      ran(
        s,
        "finding",
        "strong",
        [
          [zx.at(z0), y(fit.a + fit.b * z0)],
          [zx.at(z1), y(fit.a + fit.b * z1)],
        ],
        1.8,
      );
    }
    dots(s, "finding", "strong", spots, s.phone ? 4.2 : 5.4);
    // Curves that all rise from one corner are named where they end, over their own highest reading.
    const ends = set<string>(g, "read", "first") !== "first" && R.every((r) => x.at(spotOf(g, r).x) > (x.at(Math.min(...xs)) + right) / 2);
    let last = Infinity;
    // Each start has its number, and each curve the setting it was taken at.
    R.forEach((r, k) => {
      const [px, py] = spots[k]!,
        v = say(spotOf(g, r).y, dpY(g), k === R.length - 1 ? g.col("y")?.unit : undefined),
        w = s.m(v, s.tag, "b");
      // Two that come out nearly level: the lower one goes without its number, which the table holds.
      const level = Math.abs(last - py) < s.tag * 1.3;
      if (!level) last = py;
      if (!level && px - w - 10 > left - 2) s.write("finding", [{ text: v, weight: "b" }], px - 10, py - s.tag * 1.1, "end", { halo: true });
      else if (!level) s.write("finding", [{ text: v, weight: "b" }], px + 9, py + 3, "start", { halo: true });
      const name = zUnit(g) && (k === R.length - 1 || !s.phone) ? r.name : r.name.replace(` ${zUnit(g)}`, ""),
        at = r.pts[Math.floor(r.pts.length * 0.12)]!,
        nx = x.at(at.x),
        ny =
          Math.min(...r.pts.filter((q) => x.at(q.x) >= nx - 4 && x.at(q.x) <= nx + s.m(name, s.tag, "r") + 4).map((q) => y(q.y))) - s.tag * 1.24 - 5;
      if (!ends) s.write("groups", [{ text: name, row: true }], nx, ny, "start", { halo: true });
      else {
        // Over its end, or under it, where no other curve and no other level runs through the words.
        const wide = s.m(name, s.tag, "r"),
          high = s.tag * 1.24,
          at = [py - high - 7, py + 7].find((t) => {
            const inside = (qx: number, qy: number) => qx > right - wide - 5 && qy > t - 3 && qy < t + high + 3;
            return !R.some((q, n) => inside(right, spots[n]![1]) || q.pts.some((v) => inside(x.at(v.x), y(v.y))));
          });
        if (at !== undefined) s.write("groups", [{ text: name, row: true }], right, at, "end", { halo: true });
      }
    });
    const room = left + small + gap - s.m(x.ticks[0]?.text ?? "", z, "r") / 2 - 8,
      h1 = footAxis(
        s,
        zx.at,
        zx.ticks.filter((t) => zx.at(t.v) + s.m(t.text, z, "r") / 2 < room),
        foot,
        left,
        left + small,
        "",
      ),
      h2 = footAxis(s, x.at, x.ticks, foot, left + small + gap, right, "");
    const nz = wrap(`${g.name("name")}${zUnit(g) ? `, ${zUnit(g)}` : ""}`, small + 12, z, "r", s.m),
      nx = wrap(raised(nameX(g), true), right - left - small - gap, z, "r", s.m),
      yy = Math.max(h1, h2);
    s.write(
      "ground",
      nz.map((text) => ({ text, size: z, tone: "muted" as const })),
      left,
      yy,
    );
    s.write(
      "ground",
      nx.map((text) => ({ text, size: z, tone: "muted" as const })),
      right,
      yy,
      "end",
    );
    s.h = yy + Math.max(nz.length, nx.length) * z * 1.24;
    const hot = new Set(R.map((r) => spotOf(g, r).i));
    answers(
      s,
      f,
      g,
      R.flatMap((r) => r.pts.map((p) => ({ x: x.at(p.x), y: y(p.y), k: p.i, shade: hot.has(p.i) ? ("strong" as const) : ("soft" as const) }))),
      [...hot],
    );
  },
  tile(s, g) {
    const R = runsOf(g),
      H = s.tall ?? 180,
      pts = R.flatMap((r) => r.pts),
      x = scale(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), 12, s.w - 10),
      y = scale(Math.min(0, ...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)), H - 10, 12);
    s.h = H;
    for (const r of R)
      ran(
        s,
        "marks",
        "soft",
        r.pts.map((p): P => [x(p.x), y(p.y)]),
        2,
      );
    dots(
      s,
      "finding",
      "strong",
      R.map((r): P => [x(spotOf(g, r).x), y(spotOf(g, r).y)]),
      5,
    );
    return [x, y];
  },
  count(g, short) {
    const R = runsOf(g),
      z = low(g.name("name")),
      end = set<string>(g, "read", "first") === "first" ? "starts" : "peaks";
    return short
      ? `${count(R.length, "curve")}, one for each level of ${z}. On the left, where each ${end}.`
      : `${count(R.length, "curve")}, one for each level of ${z}, a dot for every reading. On the left, where each curve ${end}.`;
  },
  speak(g) {
    const R = runsOf(g),
      u = g.col("y")?.unit,
      s = line(g);
    return `${count(R.length, "curve")} of ${low(g.name("y"))} along ${low(g.name("x"))}. ${cap(low(g.name("y")))} ${where(g)}: ${R.map((r) => `${say(spotOf(g, r).y, dpY(g), u)} at ${r.name}`).join(", ")}.${s ? ` R squared for a straight line through them is ${number(s.r2, s.r2 > 0.995 ? 4 : 3)}.` : ""}`;
  },
  table(g) {
    const R = runsOf(g);
    return {
      heads: [g.name("name"), `${g.name("y")} ${where(g)}`, "Readings", `Highest ${low(g.name("x"))}`],
      rows: R.map((r) => [
        r.name,
        say(spotOf(g, r).y, dpY(g), g.col("y")?.unit),
        String(r.pts.length),
        say(r.pts.at(-1)!.x, g.col("x")?.dp ?? 0, g.col("x")?.unit),
      ]),
    };
  },
  press(g, k) {
    const r = runsOf(g).find((q) => q.pts.some((p) => p.i === k)),
      p = r?.pts.find((q) => q.i === k);
    if (!r || !p) return { title: "", rows: [] };
    return {
      title: r.name,
      rows: [
        { text: `${g.name("y")}: ${say(p.y, g.col("y")?.dp ?? 0, g.col("y")?.unit)}` },
        { text: `${g.name("x")}: ${say(p.x, g.col("x")?.dp ?? 0, g.col("x")?.unit)}` },
      ],
    };
  },
  own(g) {
    const R = runsOf(g),
      a = spotOf(g, R[0]!).y,
      b = spotOf(g, R.at(-1)!).y;
    return `${g.name("y")} ${where(g)} went from ${say(a, dpY(g))} to ${say(b, dpY(g), g.col("y")?.unit)}`;
  },
  means(g, a) {
    const s = line(g),
      R = runsOf(g),
      t = a.title ?? "";
    if (!s || R.length < 3) return [{ rule: "M7", what: "too few curves are left to read off" }];
    if (/\bstraight\b|\bproportion\w*|\blinear\w*/i.test(t) && !/\b(?:not|isn't|wasn't)\b/i.test(t) && s.r2 < 0.95)
      return [{ rule: "M11", what: "the starts don't lie on a straight line" }];
    if (/\b(?:rose|increased|grew|climbed)\b/i.test(t) && !/\b(?:fell|dropped|decreased|not|barely|hardly)\b/i.test(t) && s.b < 0)
      return [{ rule: "M11", what: "they fall as the setting rises" }];
    return [];
  },
};
/** What the setting is, in the write-up's words where the heading only says its unit: "setting_Wm2" is the light in its table, "Light (W/m2)". */
function settingName(l: Long, m: Material): { name: string; unit?: string } {
  const c = l.by!,
    vals = l.names.map(Number),
    // A column of the write-up's own table that holds these very settings says what they are.
    own = m.tables
      .filter((t) => t.from.kind === "doc-table")
      .flatMap((t) => t.cols.filter((q) => !q.made && q.num && q.num.length >= vals.length && vals.every((v) => q.num!.includes(v))))[0];
  if (own) return { name: cap(plainName(own.name).replace(/\s*\(.*\)$/, "")), ...(own.unit ? { unit: own.unit } : {}) };
  return measured(c, m);
}
