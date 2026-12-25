import { cap, doubts, finish, groups, low, made, number, plural, say, sayCol, set, titleOf } from "./kit";
import { plainName } from "../num";
import { borneOut, equations } from "./rates";
import { aloneIn, called, countedBy, countedIn, find, groundIn, restsIn, runsAre, textOf, toldCounts, type Found, type Kind } from "./orbit-read";
import {
  areaDp,
  bends,
  darkRuns,
  restIsIt,
  dpOf,
  kindOf,
  lead,
  lieOf,
  loopsOf,
  mainRun,
  parting,
  spotsOf,
  stretchOf,
  tracksOf,
  turnsOf,
  when,
  type Run,
} from "./orbit-lie";
import { draw, tile } from "./orbit-draw";
import type { Col } from "../table";
import type { PlotData } from "../recipe";
import type { Around, Fault, Form, Graph, Material, Offer, Vouched } from "./types";

const NONE = "No readings are left to draw",
  gone = (g: Graph): boolean => !lieOf(g).runs.length,
  pretty = (c: Col): string => low(plainName(c.name).replace(/[_.]+/g, " ").trim());
const SAYS: Record<Kind, (y: string, x: string) => string> = {
  runs: (y, x) => `${y} against ${x}, every run a path from its start to where it settles`,
  loop: (y, x) => `${y} against ${x}, one way up and another way back, a loop`,
  round: (y, x) => `${y} against ${x}, going round and round, with which one leads`,
  path: (y, x) => `${y} against ${x}, one path through the years, its turns named`,
  track: () => "the track over the ground, from its start to its end, true to scale",
};

/* ---------------- an area with a meaning ---------------- */

/** What an area under these two units is counted in: millimetres of newtons are thousandths of a joule. Null where they don't make a thing with a name. */
function areaOf(x?: string, y?: string): { by: number; unit: string } | null {
  const u = (s?: string) => (s ?? "").replace(/\u00b3/g, "3").replace(/\s|\^/g, ""),
    X = u(x),
    Y = u(y),
    pair = (a: Record<string, number>, b: Record<string, number>): number | null =>
      a[X] && b[Y] ? a[X]! * b[Y]! : a[Y] && b[X] ? a[Y]! * b[X]! : null;
  const joule =
    pair({ mm: 1e-3, cm: 1e-2, m: 1 }, { N: 1, kN: 1e3, mN: 1e-3 }) ??
    pair(
      { L: 1e-3, l: 1e-3, litres: 1e-3, mL: 1e-6, ml: 1e-6, cm3: 1e-6, m3: 1, dm3: 1e-3 },
      { Pa: 1, hPa: 100, kPa: 1e3, MPa: 1e6, bar: 1e5, atm: 101325, mmHg: 133.322 },
    ) ??
    pair({ V: 1, mV: 1e-3 }, { C: 1, mC: 1e-3, "\u00b5C": 1e-6, Ah: 3600, mAh: 3.6 });
  if (joule) return { by: joule, unit: "J" };
  const dense =
    pair({ strain: 1, "%": 0.01, "mm/mm": 1, "m/m": 1 }, { kPa: 1e3, MPa: 1e6, Pa: 1, GPa: 1e9 }) ??
    pair({ "A/m": 1, "kA/m": 1e3 }, { T: 1, mT: 1e-3 });
  return dense ? { by: dense, unit: "J/m\u00b3" } : null;
}
const SCALE: [number, string][] = [
  [1e6, "M"],
  [1e3, "k"],
  [1, ""],
  [1e-3, "m"],
  [1e-6, "\u00b5"],
];
/** What the area is, in the write-up's own words: it is worked out only where the write-up speaks of it. */
function areaIs(m: Material): string | null {
  const S = m.sentences.map((q) => q.text),
    near = S.filter((s) => /\barea\b|\binside (?:it|the loop)\b|\benclosed?\b|\bbetween (?:them|the (?:two )?(?:curves|lines|paths))\b/i.test(s));
  if (!near.length) return null;
  const t = near.join(" "),
    all = S.join(" ");
  if (/\blost\b|\bloss\b|\bdissipat\w+|\bhysteresis\b/i.test(t))
    return /\bheat\b/i.test(t) || /\blost as heat\b/i.test(all) ? "lost as heat" : "lost each time round";
  const w = /\bwork (?:done )?((?:on|by) (?:the |its )?[a-z]+)\b/i.exec(t);
  return w
    ? `of work done ${w[1]!.toLowerCase()}`
    : /\bwork\b/i.test(t)
      ? "of work each time round"
      : /\benergy\b/i.test(t)
        ? "of energy each time round"
        : null;
}
/** The two ways along the bottom, up it and back, as the write-up has them. Where it has no words of its own, the scale's own going up and coming down. */
function waysIn(m: Material, x: string): [string, string] {
  const t = m.sentences.map((q) => q.text).join("\n"),
    one = (re: RegExp): string | null => {
      const q = re.exec(t);
      return q ? cap(q[0].toLowerCase()) : null;
    },
    vol = /\bvolume\b/i.test(x);
  if (vol && /\b(?:compress\w*|squeez\w*)\b/i.test(t))
    return [/\bexpan\w*/i.test(t) ? "Expanding" : "Let out", /\bsqueez/i.test(t) ? "Squeezed" : "Compressed"];
  if (vol && /\bexhal|breath(?:e|ing) out/i.test(t)) return ["Breathing in", "Breathing out"];
  for (const [a, b] of [
    [/\bloading\b/i, /\bunloading\b/i],
    [/\bstretching\b/i, /\b(?:releasing|relaxing)\b/i],
    [/\bcharging\b/i, /\bdischarging\b/i],
    [/\bpulling\b/i, /\b(?:letting (?:it )?(?:back|go)|releasing)\b/i],
    [/\binflating\b/i, /\bdeflating\b/i],
    [/\bpushing\b/i, /\b(?:pulling|releasing)\b/i],
  ] as const) {
    const p = one(a),
      q = one(b);
    if (p && q) return [p, q];
  }
  if (/\b(?:heating|warming)\b/i.test(t) && /\bcooling\b/i.test(t) && /\btemp/i.test(x)) return ["Heating", "Cooling"];
  return [`${x} going up`, `${x} coming down`];
}

/* ---------------- taking the rows ---------------- */

const PAIR =
    /\b(?:species|populations?|animals?|prey|predators?|compet\w+|coexist\w*|surviv\w*|extinct\w*|die[sd]? out|wins?|yeasts?|bacteria|cells|strains?|shar(?:e|ing))\b/i,
  stem = (n: string) =>
    low(n)
      .split(/\s+/)[0]!
      .replace(/[^\p{L}\d-].*$/u, "")
      .replace(/s$/, "");
const partsOf = (f: Found): Record<string, string> => ({
  x: f.x.name,
  y: f.y.name,
  ...(f.t ? { t: f.t.name } : {}),
  ...(f.by ? { name: f.by.name } : {}),
  ...(f.leg ? { leg: f.leg.name } : {}),
});
/** "Current \u00b5A" is the current: what it is counted in goes with the scale. */
const WHOLE: [RegExp, string][] = [
  [/^vol\b\.?/i, "Volume"],
  [/^press\b\.?/i, "Pressure"],
  [/^temp\b\.?/i, "Temperature"],
  [/^ext\b\.?/i, "Extension"],
  [/^disp\b\.?/i, "Displacement"],
  [/^conc\b\.?/i, "Concentration"],
];
const shed = (n0: string): string => {
  const w = WHOLE.find(([re]) => re.test(n0));
  return bareOf(w ? n0.replace(w[0], w[1]) : n0);
};
const bareOf = (n: string): string => n.replace(/\s+(?:\u00b5?|m|k)?(?:A|V|W|N|Pa|T|C)$/u, "") || n;
function build(
  f: Found,
  m: Material,
  t: Material["tables"][number],
): { data: PlotData; names: Record<string, string>; S: NonNullable<Offer["set"]>; notes: string[] } {
  const S: NonNullable<Offer["set"]> = { kind: f.kind },
    notes: string[] = [],
    P = f.pts,
    all = [...P.map((p) => ({ ...p, to: null as string | null })), ...f.starts.map((q) => ({ x: q.x, y: q.y, t: null, run: "", leg: "", to: q.to }))],
    [nx, ny] = f.wide
      ? [cap(pretty(f.x).replace(/\s*(?:\d+|[a-h])$/i, "")), cap(pretty(f.y).replace(/\s*(?:\d+|[a-h])$/i, ""))]
      : called(m, f.x, f.y, t).map(shed),
    who = f.pts.some((p) => p.run),
    legs = f.pts.some((p) => p.leg),
    text = textOf(m);
  const [ux, uy] = f.wide ? ["", ""] : [countedBy(f.x), countedBy(f.y)],
    short = (u: string) => (/^[A-Za-z\u00b5\u03bc\u00b0/]{1,6}$/.test(u) ? u : ""),
    unit1 = f.kind === "track" && !f.x.unit ? groundIn(m) : "",
    noun = f.wide ? runsAre(m, new Set(P.map((p) => p.run)).size) : "",
    called1 = (r: string) => (noun ? r.replace(/^Run(?= )/, noun) : r);
  if (ux && !short(ux)) S.inX = ux;
  if (uy && !short(uy)) S.inY = uy;
  if (f.years) S.years = true;
  if (f.kind === "runs") {
    const alone = [aloneIn(m, nx), aloneIn(m, ny)];
    if (PAIR.test(text) || (alone[0] && alone[1])) S.alive = true;
    if (alone[0] && alone[1]) {
      S.aloneX = alone[0];
      S.aloneY = alone[1];
    }
    const told = toldCounts(m, [stem(nx), stem(ny)]),
      timed = f.t && f.t.type !== "date" && P.every((p) => p.t !== null);
    let eq = equations(m);
    eq =
      eq && timed
        ? borneOut(
            eq,
            P.map((p) => p.x),
            P.map((p) => p.y),
            P.map((p) => p.t!),
            who ? P.map((p) => p.run) : null,
          )
        : null;
    if (told) S.told = [...told.n, told.of];
    if (eq) {
      S.eq = eq;
      S.side = told && Number.isInteger(Math.sqrt(told.of)) && told.of <= 900 ? Math.sqrt(told.of) : 15;
      notes.push(
        `The arrows come from the equations in the write-up, which move as the ${who ? `${number(new Set(P.map((p) => p.run)).size, 0)} runs in the file do` : "run in the file does"}`,
      );
    }
    const unit = countedIn(m);
    if (unit && !f.x.unit && !f.y.unit) S.in = unit;
    const X = all.map((p) => p.x),
      Y = all.map((p) => p.y),
      span = (v: number[]): [number, number] => {
        const a = Math.min(...v),
          b = Math.max(...v),
          w = b - a;
        return [a >= 0 ? 0 : a - w * 0.1, b + w * 0.1];
      },
      rests = restsIn(m, span(X), span(Y));
    if (rests.length && !eq) S.rests = rests.flatMap((q) => [q.x, q.y]);
    if (f.starts.length) notes.push(`The dots are the ${number(f.starts.length, 0)} starts in ${f.startsIn}, each in the shade of how it ended`);
  }
  if (f.kind === "loop") {
    const is = areaIs(m),
      k = is ? areaOf(f.x.unit ?? ux, f.y.unit ?? uy) : null;
    if (is && k) {
      const X = P.map((p) => p.x),
        Y = P.map((p) => p.y),
        size = (Math.max(...X) - Math.min(...X)) * (Math.max(...Y) - Math.min(...Y)) * k.by * 0.4,
        [by, pre] = SCALE.find(([v]) => size >= v * 0.3) ?? SCALE.at(-1)!;
      S.areaBy = Number((k.by / by).toPrecision(9));
      S.areaUnit = `${pre}${k.unit}`;
      S.areaIs = is;
    }
    S.ways = waysIn(m, nx);
    const heard = text;
    S.spots = [
      ...(/\bpeaks?\b|\boxidi[sz]\w*|\breduc(?:ed|tion)\b|voltammo/i.test(heard) ? ["hi", "lo"] : []),
      ...(/\bremanen\w*|\bresidual|\b(?:at|to|back to|is) zero\b|\bstays? magneti|\bremember/i.test(heard) ? ["zeroDown"] : []),
    ];
  }
  if (f.kind === "track") {
    if (
      !f.wide &&
      f.pts.every((p) => p.run === f.pts[0]!.run) &&
      (/^(?:height|up)\b/i.test(plainName(f.y.name)) ||
        /\b(?:thr[oe]w\w*|ball|launch\w*|projectile|jump\w*|kick\w*|bounc\w*|arrow|rocket)\b/i.test(text))
    )
      S.side1 = true;
    S.went = /\b(?:walk|wander)\w*/i.test(text)
      ? "walked in all"
      : /\b(?:swam|swim\w*)\b/i.test(text)
        ? "swum in all"
        : /\b(?:flew|flight|flying|flown)\b/i.test(text)
          ? "flown in all"
          : "in all";
  }
  if (f.folded) notes.push(`${number(f.folded, 0)} more runs in the file are drawn only at their starts and ends`);
  if (f.thinned) notes.push(`One reading in every ${number(Math.ceil(f.thinned / P.length), 0)} is drawn, with every start and end kept`);
  const data = {
    rows: all.length,
    cols: [
      made(
        "x",
        all.map((p) => p.x),
        f.x.dp,
        f.x.unit || unit1 || short(ux) || undefined,
      ),
      made(
        "y",
        all.map((p) => p.y),
        f.y.dp,
        f.y.unit || unit1 || short(uy) || undefined,
      ),
      ...(f.t && f.years
        ? [
            made(
              "t",
              all.map((p) => p.t),
              0,
            ),
          ]
        : f.t && f.t.type !== "date"
          ? [
              made(
                "t",
                all.map((p) => p.t),
                f.t.dp,
                f.t.unit,
              ),
            ]
          : []),
      ...(who
        ? [
            groups(
              "name",
              all.map((p) => called1(p.run) || null),
            ),
          ]
        : []),
      ...(legs
        ? [
            groups(
              "leg",
              all.map((p) => p.leg || null),
            ),
          ]
        : []),
      ...(f.starts.length
        ? [
            groups(
              "to",
              all.map((p) => p.to),
            ),
          ]
        : []),
    ],
  };
  return {
    data,
    S,
    notes,
    names: {
      x: nx,
      y: ny,
      row: "reading",
      rows: "readings",
      ...(f.t ? { t: cap(sayCol(t, f.t.name)) } : {}),
      name: f.by ? cap(plainName(f.by.name)) : "Run",
      ...(legs ? { leg: "Way" } : {}),
      ...(f.starts.length ? { to: "How it ended" } : {}),
    },
  };
}

/* ---------------- numbers and words ---------------- */

const N = (g: Graph, e: "x" | "y", v: number): string => say(v, dpOf(g, e), g.col(e)?.unit),
  nameOf = (g: Graph, e: "x" | "y"): string => low(g.name(e)),
  who = (r: Run): string => r.name || "the run",
  tell = (g: Graph, i: number): string => {
    const w = when(g, i),
      c = g.col("t");
    return w && c && !set(g, "years", false) && c.type !== "date" ? say(c.v![i]! / 10 ** (c.dp ?? 0), c.dp ?? 0, c.unit) : w;
  };
/** "Greys only" goes on from "ends with", and a pair of numbers from "ends at". */
const ending = (n: string): string => (/^\W*\d/.test(n) ? `at ${n}` : `with ${n}`),
  dir = (v: number): string => (v > 0 ? "rose" : v < 0 ? "fell" : "ended where it began");
const share = (g: Graph): number | null => {
  const q = loopsOf(g).find((l) => darkRuns(g).has(l.run.k));
  return q?.area && q.out ? (100 * q.area) / q.out : null;
};
const leads = (g: Graph): "x" | "y" => (turnsOf(g)?.anti ? "x" : "y"),
  bare = (g: Graph, e: "x" | "y"): string =>
    g
      .name(e)
      .replace(/[,(].*$/, "")
      .trim(),
  many = (n: string): boolean => /[^s]s$/.test(n.split(/[\s,]/)[0]!),
  does = (n: string, one: string, two: string): string => (many(n) ? two : one);

function facts(g: Graph): Vouched[] {
  const L = lieOf(g),
    out: Vouched[] = [],
    X = g.col("x"),
    Y = g.col("y"),
    at = (key: string, i: number, says: string) => {
      const x = g.val("x")[i],
        y = g.val("y")[i];
      if (typeof x === "number" && typeof y === "number")
        out.push(
          { key: `x:${key}`, value: x, dp: X?.dp ?? 0, unit: X?.unit, says: `${nameOf(g, "x")} ${says}` },
          { key: `y:${key}`, value: y, dp: Y?.dp ?? 0, unit: Y?.unit, says: `${nameOf(g, "y")} ${says}` },
        );
    };
  if (!L.runs.length) return out;
  if (L.kind === "runs") {
    const first = lead(g),
      order = L.ends.map((e, k) => ({ e, k })).sort((a, b) => Number(b.k === first) - Number(a.k === first));
    if (L.of) {
      for (const { e, k } of order)
        out.push({ key: `starts:${k}`, value: e.starts!, dp: 0, of: L.of, whole: "starts", says: `starts end ${ending(e.said)}` });
      if (parting(L) && L.stay)
        out.push({ key: "stay", value: L.stay, dp: 0, of: L.of, whole: "starts", says: "start keeps kept both together stays never" });
      out.push({ key: "starts", value: L.of, dp: 0, says: "starts starting points in all" });
    }
    for (const { e, k } of order)
      out.push(
        { key: `runs:${k}`, value: e.runs, dp: 0, of: L.runs.length, whole: "runs", says: `runs paths that end ${ending(e.said)}` },
        { key: `endX:${k}`, value: e.x, dp: X?.dp ?? 1, unit: X?.unit, says: `${nameOf(g, "x")} at the end ${ending(e.said)}` },
        { key: `endY:${k}`, value: e.y, dp: Y?.dp ?? 1, unit: Y?.unit, says: `${nameOf(g, "y")} at the end ${ending(e.said)}` },
      );
    const mid = parting(L);
    if (mid)
      out.push(
        { key: "midX", value: mid.x, dp: X?.dp ?? 1, unit: X?.unit, says: `${nameOf(g, "x")} at the balance` },
        { key: "midY", value: mid.y, dp: Y?.dp ?? 1, unit: Y?.unit, says: `${nameOf(g, "y")} at the balance` },
      );
    if (L.rests.length) out.push({ key: "rests", value: L.rests.length, dp: 0, says: "resting points equilibria" });
    out.push({ key: "runs", value: L.runs.length, dp: 0, says: "runs paths in all" });
  }
  if (L.kind === "loop")
    for (const q of loopsOf(g)) {
      const n = who(q.run);
      if (q.area)
        out.push({
          key: `area:${q.run.k}`,
          value: q.area,
          dp: areaDp(q.area),
          unit: set(g, "areaUnit", ""),
          says: `area inside the loop work energy ${set(g, "areaIs", "")} ${n}`,
        });
      if (q.area && q.out)
        out.push({
          key: `share:${q.run.k}`,
          value: (100 * q.area) / q.out,
          dp: 0,
          unit: "%",
          says: `of the energy work put in ${set(g, "areaIs", "")} lost ${n}`,
        });
      if (q.gap)
        out.push({
          key: `gap:${q.run.k}`,
          value: q.gap.hi - q.gap.lo,
          dp: Y?.dp ?? 1,
          unit: Y?.unit,
          says: `widest gap between the two ways apart ${n}`,
        });
    }
  if (L.kind === "loop") {
    const S = spotsOf(g);
    for (const q of S) at(q.key, q.i, q.says);
    const [a, b] = [S.find((q) => q.key === "hi"), S.find((q) => q.key === "lo")];
    if (a && b) {
      const u = X?.unit === "V" ? { k: 1000, unit: "mV" } : { k: 1, unit: X?.unit };
      out.push({ key: "apart", value: Math.abs(a.x - b.x) * u.k, dp: 0, unit: u.unit, says: "between the two peaks apart" });
    }
    for (const q of S.filter((v) => v.key.startsWith("zero")))
      out.push({ key: `at:${q.key}`, value: q.y, dp: Y?.dp ?? 1, unit: Y?.unit, says: `${nameOf(g, "y")} ${q.says}` });
  }
  if (L.kind === "round") {
    const T = turnsOf(g);
    if (T) {
      out.push({ key: "turns", value: T.n, dp: 0, says: "times round turns loops cycles" });
      if (T.each)
        out.push({
          key: "each",
          value: T.each,
          dp: 1,
          unit: g.col("t")?.unit,
          says: `${low(plural(g.name("t") || "reading", 2))} each time round a turn cycle`,
        });
    }
  }
  if (L.kind === "path") {
    const r = mainRun(g)!,
      S = stretchOf(g),
      W = r.rows.map((i) => when(g, i));
    if (S) {
      at("from", r.rows[S.a]!, `in ${W[S.a]}`);
      at("to", r.rows[S.b]!, `in ${W[S.b]}`);
      for (const e of ["x", "y"] as const) {
        const V = e === "x" ? r.X : r.Y,
          c = g.col(e);
        out.push({
          key: `change:${e}`,
          value: Math.abs(V[S.b]! - V[S.a]!),
          dp: c?.dp ?? 1,
          unit: c?.unit,
          says: `${nameOf(g, e)} change more less rose fell by`,
        });
      }
    }
    at("first", r.rows[0]!, `at first in ${W[0]}`);
    at("last", r.rows.at(-1)!, `at last in ${W.at(-1)}`);
    if (r.rows.length <= 60) r.rows.forEach((i, k) => at(`r${i}`, i, `in ${W[k]}`));
    if (set(g, "years", false))
      out.push({
        key: "years",
        value: r.rows.length,
        dp: 0,
        says: `years readings in all ${W.flatMap((w) => ["in", "from", "to", "after", "until", "since", "by", "before", "and", "between"].map((p) => `${p} ${w}`)).join(" ")}`,
      });
  }
  if (L.kind === "track")
    for (const t of tracksOf(g)) {
      const n = who(t.run),
        u = X?.unit;
      out.push(
        { key: `long:${t.run.k}`, value: t.long, dp: 1, unit: u, says: `walked length of the track route in all ${n}` },
        { key: `straight:${t.run.k}`, value: t.straight, dp: 1, unit: u, says: `straight from start to end ${n}` },
        { key: `far:${t.run.k}`, value: t.far, dp: 1, unit: u, says: `farthest from the start away ${n}` },
      );
      if (t.straight > 0) out.push({ key: `ratio:${t.run.k}`, value: t.long / t.straight, dp: 1, says: `times the straight line as long as ${n}` });
      if (t.time) out.push({ key: `time:${t.run.k}`, value: t.time, dp: 0, unit: g.col("t")?.unit, says: `${low(g.name("t"))} time taken ${n}` });
    }
  if (L.kind !== "path")
    for (const e of ["x", "y"] as const) {
      const V = L.runs.flatMap((r) => (e === "x" ? r.X : r.Y)),
        c = g.col(e);
      out.push(
        { key: `most:${e}`, value: Math.max(...V), dp: c?.dp ?? 1, unit: c?.unit, says: `highest most ${nameOf(g, e)}` },
        { key: `least:${e}`, value: Math.min(...V), dp: c?.dp ?? 1, unit: c?.unit, says: `lowest least ${nameOf(g, e)}` },
      );
    }
  L.runs.slice(0, 12).forEach((r) => {
    at(`start${r.k}`, r.rows[0]!, `at the start of ${who(r)}`);
    if (L.kind === "path" && L.runs.length > 1) at(`end${r.k}`, r.rows.at(-1)!, `at the end of ${who(r)}`);
  });
  out.push({ key: "rows", value: L.runs.reduce((a, r) => a + r.rows.length, 0), dp: 0, says: "readings in all" });
  return out;
}

function count(g: Graph, brief: boolean): string {
  if (gone(g)) return `${NONE}.`;
  const L = lieOf(g),
    n = L.runs.length,
    x = nameOf(g, "x"),
    y = nameOf(g, "y"),
    first = L.ends[lead(g)];
  if (L.kind === "runs") {
    const to = first ? ending(first.said) : "";
    if (!L.ends.length) return `${number(n)} ${plural("run", n)}, each starting at its open dot.`;
    return L.ends.length < 2
      ? n > 1
        ? `${number(n)} runs, each from its open dot to where it rests.`
        : `One run, from its open dot to where it rests.`
      : L.grid.length
        ? brief
          ? `Each arrow shows where that mix heads next.`
          : `${number(n)} runs, each from its open dot to a full one. The arrows show which way things move from anywhere else, shaded by where they end.`
        : L.starts.length
          ? brief
            ? `A dot for each start, shaded by where it ends.`
            : `Each small dot is a start, shaded by where it ends. ${number(n)} are followed from an open dot to a full one.`
          : `${number(n)} runs, open dot to full. Bold ones end ${to}.`;
  }
  if (L.kind === "loop") {
    const q = loopsOf(g).find((l) => darkRuns(g).has(l.run.k)),
      is = set(g, "areaIs", ""),
      what = `${/^of work/.test(is) ? "work" : "energy"} ${is.replace(/^of (?:work|energy) ?/, "")}`.trim(),
      way = `${cap(y)} as ${x} ${q?.legs.at(-2)?.up === false ? "comes down and goes back up" : "goes up and comes back"}${n > 1 ? `, ${number(n)} times` : ""}.`;
    if (brief && !q?.area) return `${cap(y)} as ${x} ${q?.legs.at(-2)?.up === false ? "goes down, then up" : "goes up, then back"}.`;
    return q?.area ? (brief ? `The lined space is the ${what}.` : `${way} The lined space between is the ${what}.`) : way;
  }
  if (L.kind === "round") {
    const t = g.name("t");
    return brief
      ? `Each dot is one ${low(t)}. The bold loop is the first time round.`
      : `Each dot is one ${low(t)}, further right for more ${low(bare(g, "x"))} and higher for more ${low(bare(g, "y"))}. The bold loop is the first time round.`;
  }
  if (L.kind === "path") {
    const w = set(g, "years", false) ? "year" : low(g.name("t"));
    const gap =
      L.kind === "path" && set(g, "years", false)
        ? Math.round(((mainRun(g)!.T.at(-1) ?? 0) - (mainRun(g)!.T[0] ?? 0)) / Math.max(1, mainRun(g)!.X.length - 1))
        : 1;
    if (gap > 1) return `A dot every ${number(gap)} years, from the open one to the full one.`;
    return brief ? `Each dot is one ${w}.` : `Each dot is one ${w}, further right for more ${x} and higher for more ${y}.`;
  }
  if (set(g, "side1", false)) return `Seen from the side, from the open dot to the full one.`;
  return n > 1
    ? brief
      ? "Each path runs from an open dot to a full one."
      : "Each path runs from an open dot to a full one, seen from above and true to scale."
    : brief
      ? "Seen from above, from the open dot to the full one."
      : `The track from above, true to scale, from the open dot to the full one${g.col("t") ? `. Each dot is one reading` : ""}.`;
}
function speak(g: Graph): string {
  if (gone(g)) return `${NONE}.`;
  const L = lieOf(g),
    top = `${g.name("y")} against ${nameOf(g, "x")}`;
  if (L.kind === "runs" && !L.ends.length)
    return `${top}, ${number(L.runs.length)} ${plural("run", L.runs.length)} followed. None comes to rest. ${g.name("x")} runs from ${N(g, "x", Math.min(...L.runs.flatMap((r) => r.X)))} to ${N(g, "x", Math.max(...L.runs.flatMap((r) => r.X)))}, and ${nameOf(g, "y")} from ${N(g, "y", Math.min(...L.runs.flatMap((r) => r.Y)))} to ${N(g, "y", Math.max(...L.runs.flatMap((r) => r.Y)))}.`;
  if (L.kind === "runs") {
    const mid = parting(L);
    return `${top}, ${number(L.runs.length)} ${plural("run", L.runs.length)} followed. ${L.ends.map((e) => `${e.name && L.ends.length > 1 ? cap(ending(e.said)).replace(/^With/, "Ending with") : "Coming to rest"} at ${N(g, "x", e.x)} and ${N(g, "y", e.y)}: ${number(e.runs)} of ${number(L.runs.length)} runs${e.starts !== undefined ? ` and ${number(e.starts)} of ${number(L.of!)} starts` : ""}`).join(". ")}.${mid ? ` The runs part at ${N(g, "x", mid.x)} and ${N(g, "y", mid.y)}${L.stay && L.stay <= L.of! * 0.02 ? `, where ${number(L.stay)} start of ${number(L.of!)} stays` : ""}.` : ""}`;
  }
  if (L.kind === "loop")
    return `${top}. ${loopsOf(g)
      .map((q) => {
        const n = q.run.name ? `${q.run.name}: ` : "",
          s = q.area && q.out ? (100 * q.area) / q.out : null;
        return `${n}${q.gap ? `the two ways stand furthest apart at ${N(g, "x", q.gap.x)}, ${N(g, "y", q.gap.lo)} against ${N(g, "y", q.gap.hi)}` : "one way only"}${q.area ? `. The area inside is ${say(q.area, areaDp(q.area), set(g, "areaUnit", ""))}${s ? `, ${number(s, 0)}% of what went in` : ""}` : ""}`;
      })
      .map(cap)
      .join(". ")}.${spotsOf(g)
      .filter((s) => set<string[]>(g, "spots", []).includes(s.key))
      .map(
        (s) =>
          ` ${s.key === "hi" ? "Highest" : s.key === "lo" ? "Lowest" : "Passing zero"} at ${say(s.x, g.col("x")?.dp ?? 1, g.col("x")?.unit)}, ${N(g, "y", s.y)}.`,
      )
      .join("")}`;
  if (L.kind === "round") {
    const T = turnsOf(g)!,
      a = leads(g),
      b = a === "x" ? ("y" as const) : ("x" as const);
    return `${top}, round ${number(T.n)} ${plural("time", T.n)}${T.each ? `, about ${say(T.each, T.each >= 10 ? 0 : 1, g.col("t")?.unit)} ${g.col("t")?.unit ? "" : `${low(plural(g.name("t"), 2))} `}each time` : ""}. ${bare(g, a)} ${does(bare(g, a), "rises", "rise")} first and ${low(bare(g, b))} ${does(bare(g, b), "follows", "follow")}.`;
  }
  if (L.kind === "path") {
    const r = mainRun(g)!,
      i = r.rows[0]!,
      j = r.rows.at(-1)!,
      S = stretchOf(g),
      p = (k: number) => `${N(g, "x", r.X[k]!)} and ${N(g, "y", r.Y[k]!)} in ${when(g, r.rows[k]!)}`;
    const rest = L.runs
      .filter((q) => q !== r)
      .map((q) => ` ${q.name} goes from ${N(g, "x", q.X[0]!)} and ${N(g, "y", q.Y[0]!)} to ${N(g, "x", q.X.at(-1)!)} and ${N(g, "y", q.Y.at(-1)!)}.`)
      .join("");
    return `${top}, year by year from ${when(g, i)} to ${when(g, j)}. ${r.name || "It"} goes from ${p(0)} to ${p(r.X.length - 1)}${S && (S.a > 0 || S.b < r.X.length - 1) ? `, by way of ${p(S.a > 0 ? S.a : S.b)}${S.a > 0 && S.b < r.X.length - 1 ? ` and ${p(S.b)}` : ""}` : ""}.${rest}`.replace(
      "year by year",
      set(g, "years", false) ? "year by year" : "in order",
    );
  }
  if (set(g, "side1", false)) {
    const r = L.runs[0]!,
      c = g.col("y");
    return `A track seen from the side. It starts at ${say(r.Y[0]!, c?.dp ?? 1, c?.unit)}, reaches ${say(Math.max(...r.Y), c?.dp ?? 1, c?.unit)} at the top and covers ${say(Math.max(...r.X) - Math.min(...r.X), 1, c?.unit)} along the ground.`;
  }
  return `A track seen from above. ${tracksOf(g)
    .map(
      (t) =>
        `${cap(who(t.run))} covers ${say(t.long, t.long >= 20 ? 0 : 1, g.col("x")?.unit)} and ends ${say(t.straight, 1, g.col("x")?.unit)} from where it began`,
    )
    .join(". ")}.`;
}
function table(g: Graph): { heads: string[]; rows: string[][] } {
  const L = lieOf(g),
    x = g.name("x"),
    y = g.name("y");
  if (!L.runs.length) return { heads: [x], rows: [] };
  if (L.kind === "path") {
    const all = L.runs.reduce((a, r) => a + r.rows.length, 0),
      step = Math.ceil(all / 60),
      S = stretchOf(g),
      hot = mainRun(g),
      name = L.runs.length > 1;
    return {
      heads: [...(name ? [g.name("name")] : []), g.name("t"), x, y],
      rows: L.runs.flatMap((r) => {
        const keep = new Set([
          0,
          r.rows.length - 1,
          ...(r === hot ? [...bends(r, L.bx[1] - L.bx[0], L.by[1] - L.by[0]), ...(S ? [S.a, S.b] : [])] : []),
        ]);
        return r.rows.flatMap((i, k) =>
          k % step && !keep.has(k) ? [] : [[...(name ? [r.name] : []), tell(g, i), N(g, "x", r.X[k]!), N(g, "y", r.Y[k]!)]],
        );
      }),
    };
  }
  if (L.kind === "runs" || L.runs.length > 1)
    return {
      heads: [
        g.name("name"),
        `${x} at the start`,
        `${y} at the start`,
        `${x} at the end`,
        `${y} at the end`,
        ...(L.kind === "track" ? ["Length"] : []),
      ],
      rows: L.runs.map((r, k) => [
        r.name || "The run",
        N(g, "x", r.X[0]!),
        N(g, "y", r.Y[0]!),
        N(g, "x", r.X.at(-1)!),
        N(g, "y", r.Y.at(-1)!),
        ...(L.kind === "track" ? [say(tracksOf(g)[k]!.long, tracksOf(g)[k]!.long >= 20 ? 0 : 1, g.col("x")?.unit)] : []),
      ]),
    };
  const r = L.runs[0]!,
    step = Math.ceil(r.rows.length / 60),
    t = g.col("t"),
    leg = g.col("leg");
  return {
    heads: [t ? g.name("t") : "Reading", x, y, ...(leg ? ["Way"] : [])],
    rows: r.rows.flatMap((i, k) =>
      k % step && k !== r.rows.length - 1
        ? []
        : [[t ? tell(g, i) : `Reading ${k + 1}`, N(g, "x", r.X[k]!), N(g, "y", r.Y[k]!), ...(leg ? [leg.levels![leg.v![i]!] ?? ""] : [])]],
    ),
  };
}
/** A title of code's own: what the picture shows whatever the rows are. */
function own(g: Graph): string {
  if (gone(g)) return NONE;
  const L = lieOf(g),
    x = nameOf(g, "x"),
    y = nameOf(g, "y"),
    one = L.ends[lead(g)];
  if (L.kind === "runs") {
    if (!one) return `${g.name("y")} against ${x}, run by run`;
    if (L.ends.length < 2)
      return L.runs.length > 1
        ? `All ${number(L.runs.length)} runs come to rest in the same place`
        : `The run comes to rest at ${N(g, "x", one.x)} and ${N(g, "y", one.y)}`;
    return L.of
      ? `${number(one.starts!)} of ${number(L.of)} starts end ${ending(one.said)}`
      : `${number(one.runs)} of ${number(L.runs.length)} runs end ${ending(one.said)}`;
  }
  if (L.kind === "loop") {
    const q = loopsOf(g).find((l) => darkRuns(g).has(l.run.k)),
      s = share(g);
    if (s && /lost/.test(set(g, "areaIs", "")))
      return `${number(s, 0)}% of the energy put in is ${set(g, "areaIs", "lost").replace(/ each time round/, "")}`;
    return q?.area
      ? `The loop takes ${say(q.area, areaDp(q.area), set(g, "areaUnit", ""))} ${set(g, "areaIs", "")}`
      : `${g.name("y")} takes one way up and another way back`;
  }
  if (L.kind === "round") {
    const a = leads(g),
      b = a === "x" ? ("y" as const) : ("x" as const);
    return `${bare(g, a)} ${does(bare(g, a), "rises", "rise")} first, and ${low(bare(g, b))} ${does(bare(g, b), "follows", "follow")}`;
  }
  if (L.kind === "path") {
    const r = mainRun(g)!,
      a = r.X.at(-1)! - r.X[0]!,
      b = r.Y.at(-1)! - r.Y[0]!,
      from = `From ${when(g, r.rows[0]!)} to ${when(g, r.rows.at(-1)!)}${L.runs.length > 1 ? ` in ${r.name}` : ""}`;
    return Math.sign(a) === Math.sign(b) && a ? `${from} ${x} and ${y} both ${dir(a)}` : `${from} ${x} ${dir(a)} and ${y} ${dir(b)}`;
  }
  const T = tracksOf(g),
    u = g.col("x")?.unit;
  if (set(g, "side1", false)) return `It climbs to ${say(Math.max(...L.runs[0]!.Y), g.col("y")?.dp ?? 1, u)} before it comes down`;
  if (T.length === 1) return `The track covers ${say(T[0]!.long, T[0]!.long >= 20 ? 0 : 1, u)} and ends ${say(T[0]!.straight, 1, u)} from its start`;
  const q = [...T].sort((a, b) => b.long - a.long)[0]!;
  return `${cap(who(q.run))} takes the longest way, ${say(q.long, q.long >= 20 ? 0 : 1, u)}`;
}
/** What code can be sure is wrong: ends that don't agree with "every run", a turn that goes the other way, two that didn't rise together. */
function means(g: Graph, a: Around): Fault[] {
  if (gone(g) || lieOf(g).runs.every((r) => r.rows.length < 3)) return [{ rule: "M7", what: "no run is long enough to follow" }];
  const L = lieOf(g),
    t = a.title ?? titleOf(g),
    out: Fault[] = [],
    x = bare(g, "x"),
    y = bare(g, "y"),
    sx = stem(x),
    sy = stem(y),
    bad = (what: string) => out.push({ rule: "M7", what }),
    at = (w: string, s = t): number =>
      w.length < 3 ? -1 : s.toLowerCase().search(new RegExp(`(?<![\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "iu"));
  if (L.kind === "runs" && !doubts(t)) {
    const n = L.ends.length;
    if (
      n > 1 &&
      /\b(?:the same (?:place|point|end|rest|state|balance)|(?:all|every) (?:runs?|starts?|paths?) (?:end|settle|come|finish)s? (?:at|in|to) (?:one|the same|a single))\b/i.test(
        t,
      )
    )
      bad(`the runs end in ${number(n)} places, and the title says one`);
    if (
      n === 1 &&
      L.runs.length > 1 &&
      /\bstarts?\b.*\b(?:decid|depend|settles? (?:it|which|who)|pick|choos)|\b(?:decid|depend)\w*\b.*\bstart/i.test(t)
    )
      bad("every run ends in the same place, and the title says the start decides");
  }
  if (L.kind === "round" || (L.kind === "runs" && L.ends.length === 1) || L.kind === "loop") {
    const said = /\b(?:anti-?|counter-?)clockwise\b/i.test(t) ? 1 : /\bclockwise\b/i.test(t) ? -1 : 0,
      T = said ? turnsOf(g) : null;
    if (T && (T.anti ? 1 : -1) !== said) bad(`it goes round ${T.anti ? "anticlockwise" : "clockwise"}, and the title says the other way`);
  }
  if (L.kind === "round" && at(sx) >= 0 && at(sy) >= 0) {
    const p = leads(g),
      first = /\b(?:first|leads?|ahead)\b/i.exec(t),
      then = /\b(?:follow|trail|lag)s?\b|\bbehind\b|\bafter\b/i.exec(t),
      near = (end: number): "x" | "y" =>
        at(sx, t.slice(0, end)) < 0
          ? "y"
          : at(sy, t.slice(0, end)) < 0
            ? "x"
            : t.slice(0, end).toLowerCase().lastIndexOf(sx) > t.slice(0, end).toLowerCase().lastIndexOf(sy)
              ? "x"
              : "y";
    if (first ? near(first.index) !== p : then && /follow|trail|lag/i.test(then[0]) && near(then.index) === p)
      bad(`${low(p === "x" ? x : y)} ${does(p === "x" ? x : y, "goes", "go")} first here, and the title has it the other way round`);
  }
  if (L.kind === "path") {
    const S = stretchOf(g),
      r = mainRun(g)!,
      i = S?.a ?? 0,
      j = S?.b ?? r.X.length - 1,
      a1 = r.X[j]! - r.X[i]!,
      b1 = r.Y[j]! - r.Y[i]!,
      m =
        /\b(rose|climbed|grew|went up|fell|dropped|went down)\s+(?:up\s+)?together\b|\bboth (rose|climbed|grew|went up|fell|dropped|went down)\b/i.exec(
          t,
        );
    if (m && at(sx) >= 0 && at(sy) >= 0) {
      const up = /rose|climbed|grew|up/i.test(m[1] ?? m[2]!) ? 1 : -1;
      if (Math.sign(a1) !== up || Math.sign(b1) !== up) bad(`${low(x)} ${dir(a1)} and ${low(y)} ${dir(b1)} over those years`);
    }
  }
  return out;
}

/** Two measures that move together, one drawn against the other as a path: which way it goes round, where it settles, and where runs part. */
export const orbit: Form = {
  id: "orbit",
  offers(t, m) {
    const f = find(t, m);
    return f
      ? [
          {
            form: "orbit",
            table: t.id,
            parts: partsOf(f),
            set: { kind: f.kind, ...(f.wide ? { wide: true } : {}) },
            says: SAYS[f.kind](f.wide ? "y" : pretty(f.y), f.wide ? "x" : pretty(f.x)),
          },
        ]
      : [];
  },
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table),
      f = t && find(t, m);
    if (!t || !f) return { miss: "no such path in that table" };
    const q = build(f, m, t);
    return finish(
      orbit,
      {
        t,
        data: q.data,
        names: q.names,
        set: q.S,
        notes: q.notes,
        y: ["x", "y"],
        ...(q.data.cols.some((c) => c.name === "name") ? { by: "name" } : {}),
      },
      told,
      textOf(m),
    );
  },
  facts,
  draw: (s, g) => draw(orbit, s, g),
  tile: (s, g) => tile(orbit, s, g),
  count,
  speak,
  table,
  own,
  means,
  press(g, k) {
    const L = lieOf(g),
      q = L.starts.find((v) => v.i === k);
    if (q)
      return {
        title: `A start that ends ${ending(q.to)}`,
        rows: [
          { shade: q.end === lead(g) && !restIsIt(g) ? "strong" : "soft", text: `${g.name("x")} ${N(g, "x", q.x)}` },
          { text: `${g.name("y")} ${N(g, "y", q.y)}` },
        ],
      };
    const r = L.runs.find((v) => v.rows.includes(k));
    if (!r) return { title: NONE, rows: [] };
    const i = r.rows.indexOf(k),
      t = tell(g, k),
      leg = g.col("leg"),
      w = leg?.v?.[k],
      end = L.kind === "runs" ? L.ends[r.end] : undefined,
      tn = set(g, "years", false) || g.col("t")?.type === "date" ? t : t ? `${low(g.name("t"))} ${t}` : "",
      name = [r.name, tn, typeof w === "number" ? low(leg!.levels![w]!) : ""].filter(Boolean).join(", ");
    return {
      title: cap(name || `Reading ${i + 1}`),
      rows: [
        { shade: darkRuns(g).has(r.k) ? "strong" : "soft", text: `${g.name("x")} ${say(r.X[i]!, g.col("x")?.dp ?? 0, g.col("x")?.unit)}` },
        { text: `${g.name("y")} ${say(r.Y[i]!, g.col("y")?.dp ?? 0, g.col("y")?.unit)}` },
        ...(end && L.ends.length > 1 ? [{ text: `Ends ${ending(end.said)}` }] : []),
      ],
    };
  },
};
