import { answers, cap, date, dateTicks, finish, footAxis, leftAxis, low, made, number, plainDp, r1, say, scale, set, squash, ticks, titleOf, under, EDGE, LEAD } from "./kit";
import { fieldsIn, limitOf, type Found, type Side } from "./field-read";
import { lineAt, type Chain } from "./lines-of";
import { headingUnit, normaliseUnit, plainName } from "../num";
import { leftRoom, tickSize } from "../draw/plane";
import { scaleName } from "../draw/text";
import type { Scale, Tick } from "../draw/scale";
import type { Line } from "../draw/scene";
import type { Fault, Form, Graph, Mark, Material, Offer, Scene, Shade, Sheet, Table, Told, Made, Vouched } from "./types";

/**
 * A value read at places on a floor, a plate or a slope, or along two scales at once: temperature by depth and month, loudness by pitch and time, a yield by two
 * settings. A dot for each reading, in one of five sizes, true to scale where both sides are lengths; the line where the readings pass the value the write-up sets
 * them against, and what share lies on each side of it. With no such value the highest or the lowest is ringed and named. A list of arrows is drawn as arrows.
 *
 * On the recipe: `x` and `y` are the sides and `v` the reading (`u`, `w` how far an arrow goes each way). `set.limit` is the value the line stands for, `set.place`
 * that it is to scale, `set.down` that nought is at the top, `set.xFrom` and `set.yFrom` what stands at nought, `set.xKind` and `set.xNames` what the steps are.
 */
const STEPS = 5, NAMED = 40;
type End = "x" | "y";
type Lay = {
  X: number[]; Y: number[]; /** The row of the data at each crossing, -1 where there is none. */ id: number[][]; V: (number | null)[][]; /** Rows with a reading. */ on: number[]; gaps: number[]; mid: Record<End, number>; ends: Record<End, [number, number]>; log: Record<End, boolean>; grid: boolean;
};
const LAID = new WeakMap<Graph, Lay>();
const kind = (g: Graph, e: End) => set(g, `${e}Kind`, "n") as Side["kind"], from = (g: Graph, e: End): string => set(g, `${e}From`, ""), limit = (g: Graph): number | null => (typeof g.r.set?.limit === "number" ? g.r.set.limit : null), unitOf = (g: Graph) => g.col("v")?.unit, arrows = (g: Graph) => !!g.col("u"), place = (g: Graph) => set(g, "place", false), ones = (g: Graph): string => set(g, "ones", "readings"), thing = (g: Graph): string => set(g, "thing", "");
const middle = (d: number[]): number => { const s = [...d].sort((a, b) => a - b); return s[s.length >> 1] ?? 1; }, steps = (L: readonly number[]): number[] => L.slice(1).map((v, i) => v - L[i]!);

function layOf(g: Graph): Lay {
  const had = LAID.get(g); if (had) return had; const x = g.val("x"), y = g.val("y"), v = g.val("v"), rows = Array.from({ length: g.n }, (_, i) => i).filter((i) => x[i] !== null && y[i] !== null), level = (q: (number | null)[]) => [...new Set(rows.map((i) => q[i]!))].sort((a, b) => a - b), X = level(x), Y = level(y), grid = set<string>(g, "way", "square") !== "loose" && !arrows(g), xi = new Map(X.map((q, i) => [q, i])), yi = new Map(Y.map((q, i) => [q, i])), id = grid ? Y.map(() => X.map(() => -1)) : [], V = grid ? Y.map(() => X.map((): number | null => null)) : [];
  if (grid) for (const i of rows) { id[yi.get(y[i]!)!]![xi.get(x[i]!)!] = i; V[yi.get(y[i]!)!]![xi.get(x[i]!)!] = v[i]!; }
  const log = { x: false, y: false }, mid = { x: 1, y: 1 }, ends = { x: [0, 1] as [number, number], y: [0, 1] as [number, number] };
  for (const [e, L] of [["x", X], ["y", Y]] as const) {
    if (!L.length) continue; const d = steps(L), a = L[0]!, b = L.at(-1)!, p = grid ? middle(d) : (b - a) / Math.max(1, Math.sqrt(rows.length)); log[e] = !place(g) && kind(g, e) === "n" && L.length > 3 && a > 0 && b / a >= 20 && steps(L.map(Math.log)).every((q, _, all) => q < 2.5 * middle(all) && q > middle(all) / 2.5); mid[e] = d.length ? p : 1;
    // Readings taken in the middle of equal squares fill the floor out to its walls.
    const edge = (k: number) => (Math.abs(k) < p * 0.02 ? 0 : k); ends[e] = log[e] ? [a / Math.sqrt(L[1]! / a), b * Math.sqrt(b / L.at(-2)!)] : grid ? [edge(a - (d[0] ?? 1) / 2), b + (d.at(-1) ?? 1) / 2] : [a >= 0 && a < (b - a) * 0.15 && from(g, e) ? 0 : a - (b - a) * 0.03, b + (b - a) * 0.03];
  }
  const l: Lay = { X, Y, id, V, on: rows.filter((i) => v[i] !== null), gaps: rows.filter((i) => v[i] === null), mid, ends, log, grid }; LAID.set(g, l); return l;
}

/* ---------------- the five sizes ---------------- */

const NICE = [1, 2, 5], nearest = (v: number) => { const p = 10 ** Math.floor(Math.log10(v) + 1e-9), k = v / p; return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p; };
/** Four round numbers at most that cut the readings in five, the line's own value always one of them. */
function cutsOf(g: Graph): number[] {
  const l = layOf(g), v = g.val("v"), all = l.on.map((i) => v[i]!).sort((a, b) => a - b); if (all.length < 2) return []; const lo = all[0]!, hi = all.at(-1)!, L = limit(g), inside = (x: number) => x > lo && x < hi; if (hi <= lo) return []; const has = L !== null && inside(L);
  if (lo > 0 && hi / lo > 8 && all[all.length >> 1]! < lo + (hi - lo) * 0.35) {
    let c: number[] = []; for (let p = Math.floor(Math.log10(lo)); p <= Math.log10(hi); p++) for (const k of NICE) c.push(k * 10 ** p); c = c.filter(inside); if (has) c = [...c.filter((x) => Math.abs(Math.log(x / L!)) > 0.35), L!].sort((a, b) => a - b);
    while (c.length > STEPS - 1) { const d = c.map((x, i) => (x === L ? Infinity : Math.min(i ? Math.log(x / c[i - 1]!) : Infinity, i + 1 < c.length ? Math.log(c[i + 1]! / x) : Infinity, i ? Infinity : Math.log(x / lo) + 0.4, i + 1 < c.length ? Infinity : Math.log(hi / x) + 0.4))); c.splice(d.indexOf(Math.min(...d)), 1); } if (c.length > 1) return c;
  }
  const at0 = has ? L! : 0; for (let s = nearest((hi - lo) / 12); s < (hi - lo) * 10; s = nearest(s * 2.2)) { const c: number[] = [], a = Math.ceil((lo - at0) / s), b = Math.floor((hi - at0) / s); if (b - a > 6) continue; for (let k = a; k <= b; k++) { const x = Number((at0 + k * s).toPrecision(10)); if (inside(x) && x - lo > (hi - lo) * 0.02 && hi - x > (hi - lo) * 0.02 || k === 0 && has) c.push(x); } if (c.length < STEPS) return c; } return has ? [L!] : [(lo + hi) / 2];
}
const classOf = (c: readonly number[], v: number): number => { let k = 0; while (k < c.length && v >= c[k]!) k++; return k + (STEPS - 1 - c.length) * (k === 0 ? 0 : 1); };
const dpOf = (g: Graph): number => { const l = layOf(g), v = g.val("v"); return plainDp(l.on.map((i) => v[i]!), g.col("v")?.dp ?? 0); };
const shown = (g: Graph, v: number, dp = dpOf(g)): string => say(v, dp, unitOf(g)), own = (g: Graph, v: number): string => shown(g, v, g.col("v")?.dp ?? 0), edgeSaid = (g: Graph): string => say(limit(g)!, set(g, "limitDp", 0), unitOf(g));
const least = (v: number): number => { let d = 0; while (d < 4 && Math.abs(v * 10 ** d - Math.round(v * 10 ** d)) > 1e-6) d++; return d; };

/* ---------------- where it is, in words ---------------- */

const nameOf = (g: Graph, e: End): string => (g.name(e) === e ? "" : scaleName(g.name(e))), clock = (m: number): string => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;
/** One step of a side, bare: "4.75 m", "Aug", "14:30", "B". */
function stepSaid(g: Graph, e: End, v: number): string { const k = kind(g, e), names = set<string[]>(g, `${e}Names`, []), l = layOf(g); if (k === "month") return MONTHS[((v % 12) + 12) % 12]!; if (names.length) return names[(e === "x" ? l.X : l.Y).indexOf(v)] ?? ""; return k === "date" ? date(v, "day") : k === "clock" ? clock(v) : say(v, g.col(e)?.dp ?? 0, g.col(e)?.unit); }
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The same in a sentence: "4.75 m from the window wall", "depth 5 m", "in August". */
function atSaid(g: Graph, e: End, v: number): string {
  const s = stepSaid(g, e, v), k = kind(g, e), f = from(g, e), n = low(nameOf(g, e)); if (k === "month") return `in ${LONG[((v % 12) + 12) % 12]}`; if (k === "date" || k === "clock") return `${k === "date" ? "on" : "at"} ${s}`; if (k === "letter") return `row ${s}`; if (f) return `${s} from the ${f}`; if (/^depth\b/.test(n)) return `${s} deep`; if (/^(?:height|altitude|elevation)\b/.test(n)) return `${s} up`; return n && !/^[xy]$/.test(n) && n.split(" ").length < 4 ? `${n} ${s}` : g.col(e)?.unit ? s : `${n || (e === "x" ? "column" : "row")} ${s}`;
}
const wells = (g: Graph) => set(g, "wells", false), spot = (g: Graph, i: number): string => { const x = g.val("x")[i]!, y = g.val("y")[i]!; return wells(g) ? `${stepSaid(g, "y", y)}${stepSaid(g, "x", x)}` : `${atSaid(g, "x", x)}, ${atSaid(g, "y", y)}`; };
const what = (g: Graph): string => { const n = low(scaleName(g.name("v")).replace(/\s*\([^)]*\)|,.*$/g, "")); return n === "v" ? "" : n; };

/* ---------------- what was found ---------------- */

const DOWN = /\b(?:lowest|least|coldest|coolest|darkest|dimmest|quietest|weakest|smallest|slowest|thinnest|shallowest|minimum|driest|worst|fewest)\b/i, UP = /\b(?:highest|most|hottest|warmest|brightest|loudest|strongest|largest|biggest|fastest|thickest|deepest|maximum|peak\w*|wettest|best|greatest|top)\b/i, UNDER = /\b(?:under|below|less than|too (?:dark|cold|dim|quiet|dry|weak|low|thin)|never reach\w*|short of|doesn't reach|don't reach|starv\w*|dead zone|no oxygen)\b/i;
type Sides = { L: number; over: number[]; under: number[]; n: number; /** The dark side: the one the title is about, which is the higher one unless the title speaks of a few that fall short. */ low: boolean };
function sidesOf(g: Graph): Sides | null { const L = limit(g), l = layOf(g), v = g.val("v"); if (L === null || !l.on.length) return null; const over = l.on.filter((i) => v[i]! >= L), below = l.on.filter((i) => v[i]! < L); return { L, over, under: below, n: l.on.length, low: UNDER.test(titleOf(g)) && below.length > 0 && below.length < l.on.length * 0.4 }; }
/** The reading the picture rings: the highest, or the lowest where the title speaks of it. */
function peakOf(g: Graph): number | null { const l = layOf(g), v = g.val("v"), t = titleOf(g), down = DOWN.test(t) && !UP.test(t), all = [...l.on].sort((a, b) => (down ? v[a]! - v[b]! : v[b]! - v[a]!)); return all[0] ?? null; }
/** The average along each step of a side, in order. */
const along = (g: Graph, e: End): { at: number; mean: number; lo: number; hi: number; rows: number[] }[] => { const l = layOf(g), q = g.val(e), v = g.val("v"); if (!l.grid) return []; return (e === "x" ? l.X : l.Y).flatMap((at, k) => { const rows = (e === "x" ? l.id.map((r) => r[k]!) : l.id[k]!).filter((i) => i >= 0 && v[i] !== null && q[i] !== null), a = rows.map((i) => v[i]!); return a.length ? [{ at, mean: a.reduce((s, x) => s + x, 0) / a.length, lo: Math.min(...a), hi: Math.max(...a), rows }] : []; }); };
/** Where the average along a side passes the line, once and for good: the first step on its far side. */
function crossOf(g: Graph): { e: End; at: number; falls: boolean } | null {
  const L = limit(g); if (L === null || !place(g) && !/depth|height|altitude|distance/i.test(`${nameOf(g, "y")} ${nameOf(g, "x")}`)) return null;
  for (const e of ["y", "x"] as const) { const a = along(g, e); if (a.length < 5 || kind(g, e) !== "n") continue; const up = a.map((q) => q.mean >= L), turns = up.slice(1).flatMap((u, i) => (u !== up[i] ? [i + 1] : [])); if (turns.length === 1 && Math.min(turns[0]!, a.length - turns[0]!) > 1) return { e, at: a[turns[0]!]!.at, falls: up[0]! }; } return null;
}
/** The dark ones. */
function hotOf(g: Graph): Set<number> { const s = sidesOf(g); if (s) return new Set(s.low ? s.under : s.over); const c = cutsOf(g), v = g.val("v"), l = layOf(g), p = peakOf(g); if (p === null) return new Set(); const k = classOf(c, v[p]!); return new Set(l.on.filter((i) => classOf(c, v[i]!) === k)); }
const lineOf = (g: Graph): Chain[] => { const l = layOf(g), L = limit(g); return L === null || !l.grid || l.X.length < 5 || l.Y.length < 5 ? [] : lineAt(l.X, l.Y, l.V, L); };

/* ---------------- from the files ---------------- */

const text = (m: Material): string => m.wrote ?? m.text;
const FLOOR = /\b(?:the|this|our|whole|a) (floor|room|studio|plate|wall|roof|slope|field|plot|garden|hall|car park|classroom|lab|warehouse|site|panel|sheet|bed|yard|pitch|pond)\b/gi;
function wholeOf(f: Found, m: Material): string { if (f.wells) return "wells"; if (!f.place || f.way === "loose") return ""; const t = new Map<string, number>(); for (const q of `${text(m)}`.matchAll(FLOOR)) t.set(q[1]!.toLowerCase(), (t.get(q[1]!.toLowerCase()) ?? 0) + 1); if (t.has("floor") || t.has("room") || t.has("studio") || t.has("classroom") || t.has("hall")) return "floor"; return [...t].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""; }
const values = (f: Found): number[] => f.cells.flatMap((c) => (c[2] === null ? [] : [c[2]])), brief = (s: string, n: number): string => { const w = low(s).split(/\s+/); return (w.length > n ? w.slice(0, n) : w).join(" ").replace(/\s(?:of|the|a|in|at|on|and|for|to)$/, ""); };
function offers(t: Table, m: Material): Offer[] {
  return fieldsIn(t, m).slice(0, 1).map((f) => {
    const v = values(f), L = f.way === "arrows" ? null : limitOf(f, Math.min(...v), Math.max(...v), "", m), n = brief(f.v.name, 3) || "the reading", whole = wholeOf(f, m), sides = `${brief(f.x.name, 2) || "one side"} and ${brief(f.y.name, 2) || "the other"}`, tail = L ? `, the ${say(L.v, L.dp, f.v.unit)} line drawn` : "";
    return { form: "field" as const, table: t.id, parts: f.parts, set: { way: f.way }, says: f.way === "arrows" ? `which way it moves at each place, longer arrows for faster` : f.wells ? `${n} in every well of the plate${tail}` : f.place ? `${n} at every place on the ${whole || "plan"}, to scale${tail}` : `${n} by ${sides}, a dot for each${tail}` };
  });
}
/** At most so many dots. A longer grid keeps the highest of each few that stand side by side, and says so. */
const MOST = 4600;
function folded(f: Found): { cells: Found["cells"]; by: number } {
  if (f.cells.length <= MOST || f.way !== "square" && f.way !== "list") return { cells: f.cells.slice(0, 6000), by: 1 }; const X = [...new Set(f.cells.map((c) => c[0]))].sort((a, b) => a - b), Y = [...new Set(f.cells.map((c) => c[1]))].sort((a, b) => a - b); let kx = 1, ky = 1; while (Math.ceil(X.length / kx) * Math.ceil(Y.length / ky) > MOST) if (X.length / kx > 1.6 * (Y.length / ky)) kx++; else ky++;
  const xi = new Map(X.map((q, i) => [q, Math.floor(i / kx)])), yi = new Map(Y.map((q, i) => [q, Math.floor(i / ky)])), box = new Map<string, Found["cells"][number]>(); for (const c of f.cells) { const a = xi.get(c[0])! * kx, b = yi.get(c[1])! * ky, id = `${a}|${b}`, had = box.get(id); if (!had || (c[2] ?? -Infinity) > (had[2] ?? -Infinity)) box.set(id, [X[Math.min(X.length - 1, a + (kx >> 1))]!, Y[Math.min(Y.length - 1, b + (ky >> 1))]!, c[2]]); } return { cells: [...box.values()], by: kx * ky };
}
const BAND = /\b(back|front|first|last|top|bottom|upper|lower|nearest|furthest|farthest)\s+(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s?(metres?|centimetres?|millimetres?|m|cm|mm|km)\b/i, COUNT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
function fromFile(o: Offer, told: Told, m: Material): Made {
  const t = m.tables.find((q) => q.id === o.table), f = t && fieldsIn(t, m)[0]; if (!t || !f) return { miss: "no such grid", ask: "Which file has the reading at each place?" }; const { cells, by } = folded(f), v = cells.flatMap((c) => (c[2] === null ? [] : [c[2]])), arrow = f.way === "arrows";
  const [said = "", ...more] = (told.measure ?? "").split(/,\s*/), tail = headingUnit(said), unit = f.v.unit ?? tail.unit ?? more.map((q) => q.trim()).filter((q) => q.length < 8).map((q) => headingUnit(`x (${q})`).unit).find(Boolean), name = f.v.name || cap(squash(plainName(tail.short))) || "Reading", L = arrow ? null : limitOf({ ...f, v: { ...f.v, name, ...(unit ? { unit } : {}) } }, Math.min(...v), Math.max(...v), told.title, m);
  const band = BAND.exec(text(m)), wide = band && (Number(band[2]) || COUNT.indexOf(band[2]!.toLowerCase())), inY = wide && normaliseUnit(band![3]!.replace(/^metres?$/i, "m").replace(/^centimetres?$/i, "cm").replace(/^millimetres?$/i, "mm")) === f.y.unit, far = /^(?:back|last|bottom|lower|furthest|farthest)$/i.test(band?.[1] ?? "");
  const gone = cells.filter((c) => c[2] === null).length, whole = arrow ? "" : wholeOf(f, m), one = f.wells ? "wells" : /\b(?:finite element|simulat\w+|FEA|FEM|mesh|modell?ed|solver)\b/i.test(text(m)) ? "points" : "readings", notes = [...(by > 1 ? [`Each dot is the highest of the ${by} readings that stand side by side there, ${number(f.cells.length, 0)} in all.`] : []), ...(gone ? [`${number(gone, 0)} ${gone > 1 ? "places have" : "place has"} no reading in the file and ${gone > 1 ? "are" : "is"} left empty.`] : [])];
  const side = (s: Side, e: End) => ({ [`${e}Kind`]: s.kind, ...(s.from ? { [`${e}From`]: low(s.from) } : {}), ...(s.names && s.kind !== "month" ? { [`${e}Names`]: s.names } : {}) }), col = (k: 0 | 1, s: Side, e: End) => made(e, cells.map((c) => c[k]), s.dp, s.unit);
  // Out of the file's rows, a square goes row by row, as a person would read it.
  const data = { rows: cells.length, cols: [col(0, f.x, "x"), col(1, f.y, "y"), made("v", cells.map((c) => c[2]), Math.min(f.v.dp, 6), unit), ...(arrow ? [made("u", cells.map((c) => c[3] ?? 0), 4), made("w", cells.map((c) => c[4] ?? 0), 4)] : [])] };
  return finish(field, { t, data, y: ["v"], names: { x: cap(f.x.name), y: cap(f.y.name), v: name, row: "reading", rows: one, ...(arrow ? { u: f.parts.u ?? "Along", w: f.parts.w ?? "Up" } : {}) }, set: { way: f.way, ...(f.place ? { place: true } : {}), ...(f.down ? { down: true } : {}), ...(f.wells ? { wells: true } : {}), ...side(f.x, "x"), ...side(f.y, "y"), ones: one, ...(whole ? { thing: whole } : {}), ...(L ? { limit: L.v, limitDp: L.dp } : {}), ...(by > 1 ? { by } : {}), ...(inY ? { band: [far ? 1 : 0, wide!], bandSaid: band![0].toLowerCase() } : {}) }, notes }, told, text(m));
}

/* ---------------- numbers it can vouch for ---------------- */

const WHERE = (g: Graph) => (thing(g) ? `the ${thing(g)}` : ones(g));
function facts(g: Graph): Vouched[] {
  const l = layOf(g), v = g.val("v"), u = unitOf(g), dp = g.col("v")?.dp ?? 0, n = what(g), s = sidesOf(g), c = crossOf(g), all = l.on.map((i) => v[i]!), out: Vouched[] = []; if (!all.length) return [{ key: "n", value: 0, dp: 0, says: ones(g) }];
  const top = l.on.reduce((a, i) => (v[i]! > v[a]! ? i : a)), foot = l.on.reduce((a, i) => (v[i]! < v[a]! ? i : a)), mean = all.reduce((a, b) => a + b, 0) / all.length, pos = (i: number) => `${spot(g, i)}`, dpe = (e: End) => g.col(e)?.dp ?? 0;
  if (s) out.push({ key: "over", value: (100 * s.over.length) / s.n, dp: 0, unit: "%", says: `of ${WHERE(g)} gets reached reaches has at least over above ${edgeSaid(g)} or more enough` }, { key: "under", value: (100 * s.under.length) / s.n, dp: 0, unit: "%", says: `of ${WHERE(g)} stays under below less than short of never reaches ${edgeSaid(g)} too little` }, { key: "nover", value: s.over.length, dp: 0, of: s.n, whole: "n", says: `${ones(g)} reached at least over above ${edgeSaid(g)} or more` }, { key: "nunder", value: s.under.length, dp: 0, of: s.n, whole: "n", says: `${ones(g)} under below less than ${edgeSaid(g)}` }, { key: "limit", value: s.L, dp: set(g, "limitDp", 0), unit: u, says: `the line limit guideline mark needed at least under over reach ${n}` });
  if (c) out.push({ key: `cross:${c.e}`, value: c.at, dp: dpe(c.e), unit: g.col(c.e)?.unit, says: `past beyond within deeper than ${atSaid(g, c.e, c.at)} the average falls under drops` });
  const a = along(g, "y"), b = along(g, "x"); if (s && a.length > 3 && kind(g, "y") === "n") { const bare = [...a].reverse().findIndex((q) => q.hi >= s.L), dry = bare > 0 ? a[a.length - bare]! : undefined, wet = a.findIndex((q) => q.lo < s.L); if (dry) out.push({ key: "none:y", value: dry.at, dp: dpe("y"), unit: g.col("y")?.unit, says: `from beyond past ${atSaid(g, "y", dry.at)} nothing no reading reaches` }); if (wet > 0) out.push({ key: "all:y", value: a[wet - 1]!.at, dp: dpe("y"), unit: g.col("y")?.unit, says: `within up to every reading all of ${atSaid(g, "y", a[wet - 1]!.at)}` }); }
  out.push({ key: "max", value: v[top]!, dp, unit: u, says: `highest most best top peak brightest hottest strongest up to ${n} ${pos(top)}` }, { key: "min", value: v[foot]!, dp, unit: u, says: `lowest least darkest coldest weakest as little as ${n} ${pos(foot)}` }, { key: "mean", value: mean, dp, unit: u, says: `average mean ${n} overall whole ${WHERE(g)}` });
  for (const [k, i] of [["max", top], ["min", foot]] as const) for (const e of ["x", "y"] as const) if (["n", "clock"].includes(kind(g, e))) out.push({ key: `${k}:${e}`, value: g.val(e)[i]!, dp: dpe(e), unit: g.col(e)?.unit, says: `${k === "max" ? "highest best peak most" : "lowest least"} ${atSaid(g, e, g.val(e)[i]!)}` });
  const band = set<number[]>(g, "band", []); if (band.length === 2 && l.grid) { const [lo, hi] = l.ends.y, in1 = l.on.filter((i) => (band[0] ? g.val("y")[i]! > hi - band[1]! : g.val("y")[i]! < lo + band[1]!)), q = in1.map((i) => v[i]!); if (q.length) out.push({ key: "band", value: q.reduce((p, x) => p + x, 0) / q.length, dp, unit: u, says: `average ${set(g, "bandSaid", "")} averaged ${n}` }, { key: "bandw", value: band[1]!, dp: 0, unit: g.col("y")?.unit, says: set(g, "bandSaid", "") }); }
  for (const [e, L] of [["y", a], ["x", b]] as const) if (L.length <= 40) for (const q of L) { const at = `${atSaid(g, e, q.at)} ${stepSaid(g, e, q.at)}`; out.push({ key: `mean:${e}:${q.at}`, value: q.mean, dp, unit: u, says: `average averaged ${n} ${at}` }, { key: `max:${e}:${q.at}`, value: q.hi, dp, unit: u, says: `highest at most up to reached ${n} ${at}` }, { key: `min:${e}:${q.at}`, value: q.lo, dp, unit: u, says: `lowest at least down to ${n} ${at}` }); }
  if (l.on.length <= 130) for (const i of l.on) out.push({ key: `at:${g.val("x")[i]}:${g.val("y")[i]}`, value: v[i]!, dp, unit: u, says: `${n} ${pos(i)}` }); out.push({ key: "n", value: l.on.length, dp: 0, says: `${ones(g)} places points in all` });
  for (const e of ["x", "y"] as const) if (place(g) && l.grid && g.col(e)?.unit) out.push({ key: `size:${e}`, value: l.ends[e][1] - l.ends[e][0], dp: dpe(e), unit: g.col(e)?.unit, says: `wide long deep across ${WHERE(g)}` });
  return out.filter((f, i) => Number.isFinite(f.value) && out.findIndex((q) => q.key === f.key) === i);
}

/* ---------------- drawing ---------------- */

type Px = { x: Scale; y: Scale; l: number; t: number; r: number; b: number; pitch: number };
const mainKey = (g: Graph): string | undefined => g.r.facts.find((f) => f.key && f.key !== "limit" && g.r.title.includes(`{${f.id}}`))?.key;
const sizesOf = (p: number, few: boolean): number[] => [0.09, 0.16, 0.25, 0.35, 0.46].map((k) => Math.max(few ? 1.6 : 0.35, Math.min(k * p, [2.2, 4, 6.4, 9.2, 12.5][Math.round(k * 10 - 1 > 3 ? 4 : k < 0.12 ? 0 : k < 0.2 ? 1 : k < 0.3 ? 2 : k < 0.4 ? 3 : 4)]!)));
function pxOf(s: Scene, g: Graph, box: { l: number; r: number; t: number; h: number }): Px {
  const l = layOf(g), [x0, x1] = l.ends.x, [y0, y1] = l.ends.y, w = box.r - box.l; let W = w, H = box.h; if (place(g)) { const k = Math.min(w / (x1 - x0), box.h / (y1 - y0)); W = k * (x1 - x0); H = k * (y1 - y0); } const L = box.l, t = box.t, b = t + H, r = L + W, x = scale(x0, x1, L, r, l.log.x), y = set(g, "down", false) ? scale(y0, y1, t, b, l.log.y) : scale(y0, y1, b, t, l.log.y);
  const gap = (S: readonly number[], q: Scale): number => { const d = S.slice(1).map((v, i) => Math.abs(q(v) - q(S[i]!))).sort((a, c) => a - c); return d.length ? Math.min(d[0]! * 1.7, d[d.length >> 1]!) : 40; }; return { x, y, l: L, t, r, b, pitch: l.grid ? Math.min(gap(l.X, x), gap(l.Y, y)) : Math.sqrt((W * H) / Math.max(1, l.on.length)) * 0.8 };
}
const PATH = (p: Px, c: Chain): string => c.pts.map(([a, b], i) => `${i ? "L" : "M"}${r1(p.x(a))} ${r1(p.y(b))}`).join("") + (c.closed ? "Z" : "");
/** The dots by their sizes, the light ones first. */
function paint(s: Scene, g: Graph, p: Px, bold = 1): void {
  const l = layOf(g), v = g.val("v"), X = g.val("x"), Y = g.val("y"), cuts = cutsOf(g), hot = hotOf(g), R = sizesOf(p.pitch, l.on.length < 900 && !s.tall), put = (on: boolean) => { for (let k = 0; k < STEPS; k++) { const q = l.on.filter((i) => hot.has(i) === on && classOf(cuts, v[i]!) === k); s.marks(on ? "finding" : "marks", on ? "strong" : "soft", q.map((i): [number, number] => [p.x(X[i]!), p.y(Y[i]!)]), Math.min(p.pitch * 0.49, R[k]! * bold)); } }; put(false); put(true);
}
/** One arrow for each reading, its middle on the place, as long as it is fast. */
function pointed(s: Scene, g: Graph, p: Px): void {
  const l = layOf(g), v = g.val("v"), X = g.val("x"), Y = g.val("y"), u = g.val("u"), w = g.val("w"), top = Math.max(...l.on.map((i) => v[i]!), 1e-12), hot = hotOf(g), full = Math.min(p.pitch * 0.98, 46), flip = set(g, "down", false) ? 1 : -1, d = { strong: "", soft: "" }; for (const i of l.on) { const len = (full * v[i]!) / top, a = Math.atan2(flip * (w[i] ?? 0), u[i] ?? 0), cx = p.x(X[i]!), cy = p.y(Y[i]!), c = Math.cos(a), q = Math.sin(a), x1 = cx + (c * len) / 2, y1 = cy + (q * len) / 2, h = Math.max(2, Math.min(6, len * 0.32)), wing = (t: number) => `${r1(x1 - h * Math.cos(a + t))} ${r1(y1 - h * Math.sin(a + t))}`; d[hot.has(i) ? "strong" : "soft"] += len < 1.6 ? `M${r1(cx)} ${r1(cy)}h.6` : `M${r1(cx - (c * len) / 2)} ${r1(cy - (q * len) / 2)}L${r1(x1)} ${r1(y1)}M${wing(0.5)}L${r1(x1)} ${r1(y1)}L${wing(-0.5)}`; }
  for (const k of ["soft", "strong"] as const) if (d[k]) s.line(k === "soft" ? "marks" : "finding", d[k], `gx-run gx-s-${k}`);
}
/** The room's own edges, with the side that has a name drawn as a wall with glass in it: two lines close together. */
function walls(s: Scene, g: Graph, p: Px): void {
  s.line("ground", `M${r1(p.l)} ${r1(p.t)}H${r1(p.r)}V${r1(p.b)}H${r1(p.l)}Z`, "gx-frame"); const f = from(g, "y"); if (!place(g) || !f) return; const y = set(g, "down", false) ? p.t : p.b, out = set(g, "down", false) ? -1 : 1; s.line("ground", `M${r1(p.l)} ${r1(y)}H${r1(p.r)}`, "gx-run gx-s-ink"); if (/window|glass|glaz/i.test(f)) s.line("ground", `M${r1(p.l)} ${r1(y + 4 * out)}H${r1(p.r)}`, "gx-frame");
}
function axisTicks(g: Graph, e: End, px: number, up = false): Tick[] {
  const l = layOf(g), k = kind(g, e), L = e === "x" ? l.X : l.Y, [a, b] = l.ends[e], u = g.col(e)?.unit; if (k === "month" || k === "letter" || set<string[]>(g, `${e}Names`, []).length || l.log[e] || L.length <= (up ? 7 : 6) && l.grid) { const T = L.map((v) => ({ v, text: k === "n" ? number(v, least(v)) : stepSaid(g, e, v) })); if (k === "n" && u && T.length) T.at(-1)!.text = say(L.at(-1)!, least(L.at(-1)!), u); return T; }
  if (k === "date") return dateTicks(a, b, px > 420 ? 7 : 4, b - a > 700 ? "year" : b - a > 75 ? "month" : "day"); if (k === "clock") { const s = [30, 60, 120, 180, 240, 360].find((q) => (b - a) / q <= (px > 420 ? 9 : 5)) ?? 360, out: Tick[] = []; for (let v = Math.ceil(a / s) * s; v <= b; v += s) out.push({ v, text: clock(v) }); return out; }
  const T = ticks(a, b, up ? Math.max(2, Math.min(6, Math.round(px / 62))) : px > 420 ? 7 : 5).filter((t) => t.v >= a - 1e-9 && t.v <= b + 1e-9), last = T.length - 1; return T.map((t, i) => ({ v: t.v, text: u && (i === (up && !set(g, "down", false) ? last : last) || /^[%\u00b0]/.test(u)) ? say(Number(t.text.replace(/,/g, "").replace("\u2212", "-")), (t.text.split(".")[1] ?? "").length, u) : t.text }));
}
/** The words that stand beside the picture: what share is on each side of the line, or the best of it. */
type Say = { y: number; lines: Line[]; main: boolean; lead?: number };
function sayings(s: Scene, g: Graph, p: Px): Say[] {
  const big = s.phone ? 21 : 25, z = s.tag, out: Say[] = [], S = sidesOf(g), c = crossOf(g), key = mainKey(g), Y = g.val("y"), mid = (q: number[]) => q.reduce((a, i) => a + p.y(Y[i]!), 0) / Math.max(1, q.length), top = (t: string, main: boolean, dot?: "soft" | "strong"): Line => ({ text: t, size: main ? big : z + 1, weight: main ? "f" : "b", ...(dot && !main ? { dot } : {}) });
  if (arrows(g)) { const k = peakOf(g); return k === null ? [] : [{ y: p.y(Y[k]!), main: true, lead: p.y(Y[k]!), lines: [top(shown(g, g.val("v")[k]!), true), { text: DOWN.test(titleOf(g)) && !UP.test(titleOf(g)) ? "the slowest" : "the fastest", tone: "muted" }] }]; }
  if (S) {
    const pct = (q: number[]) => (S.n >= 10 ? `${number((100 * q.length) / S.n, 0)}%` : `${q.length} of ${S.n}`), side = key === "under" || key === "nunder" ? "under" : key === "over" || key === "nover" || !key || !/^(?:cross|max|min|mean|band|none|all)/.test(key) ? (S.low ? "under" : "over") : "", T = edgeSaid(g), of = `of ${WHERE(g)}`;
    const over: Say = { y: mid(S.over), main: side === "over", lines: [top(pct(S.over), side === "over", S.low ? "soft" : "strong"), { text: `${side === "over" ? `${of} ` : ""}${T} or more` }] }, below: Say = { y: mid(S.under), main: side === "under", lines: [top(pct(S.under), side === "under", S.low ? "strong" : "soft"), { text: `${side === "under" ? `${of} ` : ""}under ${T}` }] }; if (S.over.length) out.push(over); if (S.under.length) out.push(below);
    if (c && c.e === "y" && !(g.brief && key !== "cross:y")) { const main = key === "cross:y"; out.push({ y: p.y(c.at), lead: p.y(c.at), main, lines: [top(stepSaid(g, "y", c.at), main), { text: `average ${c.falls ? "falls under" : "reaches"} ${T}` }] }); }
  }
  if (!S || key && /^(?:max|min)(?::[xy])?$/.test(key)) { const k = key?.startsWith("min") ? layOf(g).on.reduce((a, i) => (g.val("v")[i]! < g.val("v")[a]! ? i : a)) : key?.startsWith("max") && key.split(":").length < 3 ? layOf(g).on.reduce((a, i) => (g.val("v")[i]! > g.val("v")[a]! ? i : a)) : peakOf(g); if (k !== null) out.push({ y: p.y(Y[k]!), lead: p.y(Y[k]!), main: !out.some((q) => q.main), lines: [top(shown(g, g.val("v")[k]!), !out.some((q) => q.main)), { text: spot(g, k) }] }); }
  return out;
}
const ringed = (g: Graph): number | null => { const key = mainKey(g); return arrows(g) || limit(g) !== null && !(key && /^(?:max|min)(?::[xy])?$/.test(key)) ? null : peakOf(g); };
function draw(s: Scene, g: Graph): void {
  const l = layOf(g), z = tickSize(s), T = s.tag; if (!l.on.length) { s.h = 60; s.write("ground", [{ text: "No readings", tone: "muted" }], 0, 20); return; }
  const yName = from(g, "y") && place(g) ? "" : nameOf(g, "y"), xName = from(g, "x") ? `From the ${from(g, "x")}` : nameOf(g, "x"), wall = from(g, "y") && place(g) ? cap(from(g, "y")) : "", probe = axisTicks(g, "y", 300, true), left = leftRoom(s, probe) + 2, side = s.phone ? 0 : 158, L = limit(g), tab = L !== null && l.grid ? s.m(edgeSaid(g), T, "b") + 10 : 6, words0 = sayings(s, g, { x: scale(0, 1, 0, 1), y: scale(0, 1, 0, 1), l: 0, t: 0, r: 0, b: 0, pitch: 1 });
  // A phone has the words over the picture, two abreast.
  let top = 4; const heads = s.phone ? words0.filter((q) => !q.lead || !L) : [], foot = s.phone ? words0.filter((q) => !heads.includes(q)) : [], put = (list: Say[], y: number): number => { if (!list.length) return y; const w = list.length > 1 ? (s.w - EDGE) / 2 : s.w - EDGE; let h = 0; list.slice(0, 2).forEach((q, k) => { const lines = q.lines.flatMap((n) => fold(s, n, w - 8)); const b = s.write("finding", lines, k * w, y, "start"); h = Math.max(h, b.h); }); return y + h; };
  if (heads.length) top = put(heads, 0) + 16; const nameTop = top; if (yName) top += z * LEAD + 10; if (wall) top += T * LEAD + (/window|glass|glaz/i.test(wall) ? 10 : 5); if (!yName && !wall) top += 6;
  const [x0, x1] = l.ends.x, [y0, y1] = l.ends.y, W = s.w - EDGE - left - side - (s.phone ? tab : tab - 6), ratio = (y1 - y0) / (x1 - x0), rows = l.Y.length, cols = l.X.length, tall = place(g) ? Math.min(s.phone ? 460 : 520, W * ratio) : l.grid ? Math.max(s.phone ? 200 : 230, Math.min(s.phone ? 330 : 420, rows * Math.min(46, W / Math.max(1, cols)))) : W * 0.7, p = pxOf(s, g, { l: left, r: left + W, t: top, h: tall });
  if (wall) s.write("ground", [{ text: wall }], (p.l + p.r) / 2, set(g, "down", false) ? p.t - T * LEAD - (/window|glass|glaz/i.test(wall) ? 8 : 4) : p.b + 4, "middle"); walls(s, g, p);
  leftAxis(s, p.y, axisTicks(g, "y", p.b - p.t, true), p.l - 1, p.r, yName, nameTop); s.room.hold({ x: p.l, y: p.t, w: p.r - p.l, h: p.b - p.t }, "mark");
  if (arrows(g)) pointed(s, g, p); else paint(s, g, p); if (l.gaps.length && place(g)) { const a = Math.min(3.5, p.pitch * 0.16), X = g.val("x"), Y = g.val("y"); s.line("marks", l.gaps.map((i) => { const x = p.x(X[i]!), y = p.y(Y[i]!); return `M${r1(x - a)} ${r1(y - a)}l${r1(2 * a)} ${r1(2 * a)}M${r1(x + a)} ${r1(y - a)}l${r1(-2 * a)} ${r1(2 * a)}`; }).join(""), "gx-axis"); }
  const C = lineOf(g); let tabY: number | null = null; if (C.length) { const d = C.map((c) => PATH(p, c)).join(""); s.line("guides", d, "gx-guide-back"); s.line("guides", d, "gx-run gx-s-ink"); const end = C.flatMap((c) => (c.closed ? [] : [c.pts[0]!, c.pts.at(-1)!])).filter((q) => Math.abs(q[0] - l.X.at(-1)!) < 1e-9).map((q) => p.y(q[1])); if (end.length) { tabY = end.sort((a, b) => b - a)[0]!; s.line("guides", `M${r1(p.x(l.X.at(-1)!))} ${r1(tabY)}H${r1(p.r + 4)}`, "gx-run gx-s-ink"); s.write("guides", [{ text: edgeSaid(g), weight: "b" }], p.r + 8, tabY - T * 0.62); } }
  const k = ringed(g); if (k !== null) s.ring("finding", p.x(g.val("x")[k]!), p.y(g.val("y")[k]!), Math.max(5, Math.min(p.pitch * 0.62, 17)));
  // Laptop: the words stand at the right, each as near its own part of the picture as the others let it.
  if (!s.phone) { const X = p.r + tab + 10, room = s.w - EDGE - X, list = sayings(s, g, p).map((q) => ({ ...q, lines: q.lines.flatMap((n) => fold(s, n, room)) })).map((q) => ({ ...q, h: s.size(q.lines).h })).sort((a, b) => a.y - b.y), gap = 14; let y = p.t - 2; const at = list.map((q) => { const t = Math.max(y, q.y - (q.lead ? (q.lines[0]!.size ?? T) * 0.62 : q.h / 2)); y = t + q.h + gap; return t; }); let max = Math.max(p.b, p.t + 40); for (let i = list.length - 1; i >= 0; i--) { at[i] = Math.min(at[i]!, Math.max(max - list[i]!.h, p.t - 2)); max = at[i]! - gap; } list.forEach((q, i) => { s.write("finding", q.lines, X, at[i]!, "start"); if (q.lead) s.line("guides", `M${r1(p.r + 3)} ${r1(q.lead)}H${r1(p.r + (tabY !== null && Math.abs(tabY - q.lead) < T ? 4 : tab))}L${r1(X - 4)} ${r1(at[i]! + (q.lines[0]!.size ?? T) * 0.62)}`, "gx-lead"); }); }
  let y = footAxis(s, p.x, axisTicks(g, "x", p.r - p.l), p.b, p.l, p.r, xName); if (foot.length) y = put(foot, y + 10); if (!arrows(g)) y = key(s, g, p, y + 14); s.h = y + 2;
  const hot = hotOf(g), marks: Mark[] = l.on.map((i) => ({ x: p.x(g.val("x")[i]!), y: p.y(g.val("y")[i]!), k: i, shade: hot.has(i) ? "strong" : "soft" })), first = k !== null ? [k] : l.on.filter((i) => hot.has(i)).slice(0, 1); answers(s, field, g, marks, first);
  if (C.length) under(s, `The line runs where the ${ones(g)} pass ${edgeSaid(g)}, straight from one to the next.`, true); if (l.grid && place(g) && !s.phone) under(s, "The picture is to scale.", true);
}
/** One line of words in as many as it takes. */
const fold = (s: Scene, n: Line, max: number): Line[] => { const z = n.size ?? s.tag, w = n.weight ?? "r", out: string[] = []; let at = ""; for (const q of n.text.split(" ")) { const next = at ? `${at} ${q}` : q; if (at && s.m(next, z, w) > max) { out.push(at); at = q; } else at = next; } out.push(at); return out.map((text, i) => ({ ...n, text, ...(i ? { dot: undefined } : {}) })); };
/** What each size means: the five dots with the numbers that part them. */
function key(s: Scene, g: Graph, p: Px, y: number): number {
  if (!s.words) return y; const c = cutsOf(g); if (!c.length) return y; const z = tickSize(s), l = layOf(g), R = sizesOf(p.pitch, l.on.length < 900), v = g.val("v"), S = sidesOf(g), hot = hotOf(g), k0 = classOf(c, Math.min(...l.on.map((i) => v[i]!))), ks = [k0, ...c.map((x) => classOf(c, x))], name = cap(what(g)), pop = Math.max(0, 4 - R[4]!), H = Math.max(z, 2 * R[4]! + 2), cy = y + H / 2; let x = p.l; const put = (t: string, tick = false) => { const w = s.m(t, z, "r"); s.write("ground", [{ text: t, size: z, tone: "muted", ...(tick ? { tick: true } : {}) }], x, cy - z * 0.62); x += w; };
  const wide = ks.reduce((a, k) => a + 2 * (R[k]! + pop * 0.6), 0) + c.reduce((a, q) => a + s.m(number(q, least(q)), z, "r") + 14, 0), title = name && s.m(name, z, "r") + 14 + wide < s.w - EDGE - p.l ? name : ""; if (title) { put(title); x += 14; } if (x + wide > s.w - EDGE) x = 0;
  ks.forEach((k, i) => { const r = R[k]! + pop * 0.6, on = S ? (S.low ? i === 0 || c[i - 1]! < S.L : i > 0 && c[i - 1]! >= S.L) : l.on.some((q) => hot.has(q) && classOf(c, v[q]!) === k); s.marks("ground", on ? "strong" : "soft", [[x + r, cy]], r, { sole: true }); x += 2 * r + 7; if (i < c.length) { const u = unitOf(g), last = i === c.length - 1; put(last || u && /^[%\u00b0]/.test(u) ? say(c[i]!, least(c[i]!), u) : number(c[i]!, least(c[i]!)), true); x += 7; } }); return cy + H / 2;
}
function tile(s: Scene, g: Graph): void {
  const l = layOf(g), H = s.tall ?? s.w * 0.75; s.h = H; if (!l.on.length) return; const [x0, x1] = l.ends.x, [y0, y1] = l.ends.y, pad = 6; let p = pxOf(s, g, { l: pad, r: s.w - pad, t: pad, h: H - 2 * pad }); if (place(g)) { const k = Math.min((s.w - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0)), W = k * (x1 - x0), h = k * (y1 - y0); p = pxOf(s, g, { l: (s.w - W) / 2, r: (s.w + W) / 2, t: (H - h) / 2, h }); }
  if (place(g)) s.line("ground", `M${r1(p.l)} ${r1(p.t)}H${r1(p.r)}V${r1(p.b)}H${r1(p.l)}Z`, "gx-frame"); if (arrows(g)) pointed(s, g, p); else paint(s, g, p, 1.06); const C = lineOf(g).filter((c) => c.pts.length > 5); if (C.length) { const d = C.map((c) => PATH(p, c)).join(""); s.line("guides", d, "gx-guide-back"); s.line("guides", d, "gx-run gx-s-ink"); } const k = ringed(g); if (k !== null) s.ring("finding", p.x(g.val("x")[k]!), p.y(g.val("y")[k]!), Math.max(5, Math.min(p.pitch * 0.62, 14)));
  const hot = hotOf(g); answers(s, field, g, l.on.map((i) => ({ x: p.x(g.val("x")[i]!), y: p.y(g.val("y")[i]!), k: i, shade: hot.has(i) ? "strong" : "soft" as Shade })), []);
}

/* ---------------- the form ---------------- */

export const field: Form = {
  id: "field", offers, fromFile, facts, draw, tile,
  count(g, short) {
    const l = layOf(g), n = number(l.on.length, 0), o = ones(g), w = what(g), by = set(g, "by", 0); if (arrows(g)) return short ? `${n} arrows. Longer ones are faster.` : `${n} ${o}, an arrow each. It points the way things move, and longer is faster.`;
    if (by) return short ? `${n} dots, larger for higher readings.` : `Each dot is the highest of ${by} readings side by side. Larger is higher.`; return short ? `${n} ${o}, a dot each. Larger is higher.` : `${n} ${o}, one dot each. The larger the dot, the higher the ${w && w.split(" ").length < 4 ? w : "reading"}.`;
  },
  speak(g) {
    const S = sidesOf(g), c = crossOf(g), l = layOf(g), v = g.val("v"); if (!l.on.length) return "No readings."; const top = l.on.reduce((a, i) => (v[i]! > v[a]! ? i : a)), foot = l.on.reduce((a, i) => (v[i]! < v[a]! ? i : a)), pct = (q: number[]) => (S!.n >= 10 ? `${number((100 * q.length) / S!.n, 0)}%` : `${q.length} of ${S!.n}`);
    return `${number(l.on.length, 0)} ${ones(g)}.${S ? ` ${pct(S.over)} of ${WHERE(g)} ${thing(g) && !wells(g) ? "is" : "are"} at ${edgeSaid(g)} or more and ${pct(S.under)} under it.` : ""}${c ? ` ${cap(atSaid(g, c.e, c.at))}, the average ${c.falls ? "falls under" : "reaches"} it.` : ""} The highest is ${shown(g, v[top]!)}, ${spot(g, top)}; the lowest is ${shown(g, v[foot]!)}, ${spot(g, foot)}.`;
  },
  table(g): Sheet {
    const l = layOf(g), v = g.val("v"), S = sidesOf(g), N = cap(what(g)) || "Reading"; if (!l.grid || l.on.length <= NAMED) return { heads: ["Place", N], rows: [...l.on, ...l.gaps].slice(0, 200).map((i) => [cap(spot(g, i)), v[i] === null ? "No reading" : own(g, v[i]!)]) };
    const a = along(g, "y"), pct = (n: number, of: number) => `${number((100 * n) / of, 0)}%`; return { heads: [nameOf(g, "y") || "Row", "Average", "Lowest", "Highest", ...(S ? [`At ${edgeSaid(g)} or more`] : [])], rows: [...(S ? [[`All ${number(S.n, 0)} ${ones(g)}`, own(g, l.on.reduce((q, i) => q + v[i]!, 0) / S.n), own(g, Math.min(...l.on.map((i) => v[i]!))), own(g, Math.max(...l.on.map((i) => v[i]!))), pct(S.over.length, S.n)]] : []), ...a.slice(0, 60).map((q) => [stepSaid(g, "y", q.at), own(g, q.mean), own(g, q.lo), own(g, q.hi), ...(S ? [pct(q.rows.filter((i) => v[i]! >= S.L).length, q.rows.length)] : [])])] };
  },
  press(g, k) { const v = g.val("v")[k]!, x = g.val("x")[k]!, y = g.val("y")[k]!, shade: Shade = hotOf(g).has(k) ? "strong" : "soft"; return { title: own(g, v), rows: wells(g) ? [{ shade, text: `Well ${spot(g, k)}` }] : [{ shade, text: cap(atSaid(g, "x", x)) }, { text: cap(atSaid(g, "y", y)) }] }; },
  own(g) {
    const S = sidesOf(g), l = layOf(g), v = g.val("v"); if (!l.on.length) return "No readings to show"; if (S && S.n >= 10) return `${number((100 * S.over.length) / S.n, 0)}% of ${WHERE(g)} reached ${edgeSaid(g)} or more`; const k = l.on.reduce((a, i) => (v[i]! > v[a]! ? i : a)), n = what(g), at = spot(g, k), head = arrows(g) ? `The fastest was ${shown(g, v[k]!)}` : `The highest ${n && n.split(" ").length < 4 ? n : "reading"} was ${shown(g, v[k]!)}`; return `${head}, ${at}`.split(/\s+/).length <= 12 ? `${head}, ${at}` : head;
  },
  means(g, a): Fault[] {
    const l = layOf(g), t = a.title ?? titleOf(g), S = sidesOf(g); if (l.on.length < 9) return [{ rule: "M7", what: "fewer than nine readings", ask: "Do you have a file with the reading at each place?" }];
    const v = g.val("v"); if (Math.max(...l.on.map((i) => v[i]!)) <= Math.min(...l.on.map((i) => v[i]!))) return [{ rule: "M7", what: "every reading is the same" }];
    const used = g.r.facts.filter((f) => f.key && g.r.title.includes(`{${f.id}}`)), avg = /\b(?:average|averaged|mean|averages)\b/i.test(t), wrong = used.find((f) => avg && /^(?:at|max|min):/.test(f.key!) && f.key!.split(":").length > 2); if (wrong) return [{ rule: "M4", what: `the title gives ${wrong.text} as an average and no average here is that` }];
    if (S) { const share = (100 * S.over.length) / S.n, under = UNDER.test(t), clear = !/\b(?:average|mean|past|beyond|from|within|at|near|by)\b/i.test(t.replace(/\bat least\b/gi, "")); if (clear && /\b(?:most of|mostly|the majority)\b/i.test(t) && (under ? 100 - share : share) < 50) return [{ rule: "M11", what: `the title says most of it is ${under ? "under" : "over"} ${edgeSaid(g)} and ${number(under ? 100 - share : share, 0)}% is` }]; if (clear && /\b(?:all of|every|everywhere|the whole)\b/i.test(t) && !/\b(?:not|almost|nearly)\b/i.test(t) && (under ? S.over.length : S.under.length)) return [{ rule: "M11", what: `the title speaks of all of it and some is on the other side of ${edgeSaid(g)}` }]; }
    return [];
  },
};

