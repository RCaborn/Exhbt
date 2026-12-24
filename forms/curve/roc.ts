import { answers, cap, colOf, finish, fine, footAxis, has, kept, leftAxis, low, made as column, groups, number, r1, say, scale, set, tickSize, titleOf, under, EDGE, LEAD } from "../kit";
import { leftRoom } from "../../draw/plane";
import { plainName } from "../../num";
import { agrees, alikeUnits, bare, joined, measures, pin, saysOf, slim, specks, told, wordsBy, type Kind, type P } from "./shared";
import type { Col } from "../../table";
import type { Graph, Material, Offer, Scene, Table, Vouched } from "../types";

/**
 * How well a number tells two kinds of people apart, at every place the line could be drawn. From people, one step for each of them: up for one it should catch, right for one
 * it shouldn't. Or from a table that already gives the share caught and the share wrongly flagged. The slant is a test that knows nothing.
 */
const YES = /^(?:y|yes|1|true|pos(?:itive)?|case|fell|died|dead|sick|disease[d]?|default(?:ed)?|fraud|spam|churn(?:ed)?|fail(?:ed)?|readmitted|event|malignant|ill|infected|relapsed?|present|abnormal|reoffended|left|bad|rain|wet|anomal\w*|faulty)$/i, NO = /^(?:n|no|0|false|neg(?:ative)?|control|healthy|well|alive|survived|none|not .*|no .*|non.*|ham|legit\w*|genuine|ok|pass(?:ed)?|absent|benign|normal|stayed|good|dry|working)$/i;
const CURVED = /\b(?:ROC|AUC|AUROC|area under the (?:ROC )?curve|c-statistic|receiver operating)\b/i, FALSE_RATE = /^(?:fpr|false (?:positive|alarm)s?(?: rate)?|1 ?[-\u2212] ?spec\w*|fall ?out|one minus spec\w*)\b/i, TRUE_RATE = /^(?:tpr|true positives?(?: rate)?|sens\w*|recall|hit rate|detection rate)\b/i, SPEC = /^(?:spec\w*|tnr|true negatives?(?: rate)?)\b/i, CUT = /^(?:thresh\w*|cut ?-?offs?|cut ?points?)\b/i;

type Yes = { col: Col; yes: string };
/** The column of two answers, and which one is the one to catch: the one that reads as yes, or the rarer. */
function twoSided(t: Table): Yes[] {
  return t.cols.flatMap((c): Yes[] => { if (c.made || c.type === "date") return []; const v = [...new Set(kept(t).map((i) => c.raw[i] ?? "").filter(Boolean))]; if (v.length !== 2) return []; const y = v.find((q) => YES.test(q)), n = v.find((q) => NO.test(q)); return y !== undefined && n !== undefined && y !== n ? [{ col: c, yes: y }] : []; });
}
type Rates = { fpr: Col; tpr: Col; spec: boolean; by?: Col; cut?: Col; share: number };
function ratesOf(t: Table): Rates | null {
  const cs = t.cols.filter((c) => !c.made && !!c.num), f = (re: RegExp) => cs.find((c) => re.test(plainName(c.name))), tpr = f(TRUE_RATE), fp = f(FALSE_RATE), sp = f(SPEC), fpr = fp ?? sp; if (!tpr || !fpr || kept(t).length < 5) return null; const top = Math.max(...kept(t).filter((i) => has(tpr, i)).map((i) => tpr.num![i]!)), share = top > 1.5 ? 100 : 1, by = t.cols.find((c) => !c.made && !c.num && c.type === "group" && c !== tpr), cut = cs.find((c) => CUT.test(plainName(c.name))); return { fpr, tpr, spec: !fp, share, ...(by ? { by } : {}), ...(cut ? { cut } : {}) };
}

/* ---------------- asking the graph ---------------- */

type Step = { f: number; t: number; cut: number | null; i: number };
type Curve = { k: number; name: string; at: Step[]; auc: number; pos: number; neg: number };
const ROC = new WeakMap<Graph, Curve[]>();
const people = (g: Graph) => !set(g, "rates", false), lowSide = (g: Graph) => set(g, "low", false);
function curvesOf(g: Graph): Curve[] {
  const had = ROC.get(g); if (had) return had; const names = g.col("name"), sets = names?.levels ?? [""], of = (k: number) => Array.from({ length: g.n }, (_, i) => i).filter((i) => !names || names.v![i] === k); let res: Curve[];
  if (people(g)) {
    const V = g.val("value"), H = g.val("hit"), sign = lowSide(g) ? -1 : 1; res = sets.map((name, k): Curve => { const is = of(k).filter((i) => V[i] !== null && H[i] !== null).sort((a, b) => sign * (V[b]! - V[a]!)), pos = is.filter((i) => H[i] === 1).length, neg = is.length - pos, at: Step[] = [{ f: 0, t: 0, cut: null, i: -1 }]; let p = 0, n = 0, auc = 0;
      // People with the same reading come in together: the line can't be drawn between them.
      for (let j = 0; j < is.length; ) { let q = j, dp = 0, dn = 0; while (q < is.length && V[is[q]!] === V[is[j]!]) { if (H[is[q]!] === 1) dp++; else dn++; q++; } auc += (dn * (p + dp / 2)) / (pos * neg || 1); p += dp; n += dn; at.push({ f: n / (neg || 1), t: p / (pos || 1), cut: V[is[j]!]!, i: is[j]! }); j = q; } return { k, name, at, auc, pos, neg }; });
  } else {
    const F = g.val("fpr"), T = g.val("tpr"), C = g.val("cut"); res = sets.map((name, k): Curve => { const at = of(k).filter((i) => F[i] !== null && T[i] !== null).map((i): Step => ({ f: F[i]!, t: T[i]!, cut: C[i] ?? null, i })).sort((a, b) => a.f - b.f || a.t - b.t); if (at[0] && (at[0].f > 0 || at[0].t > 0)) at.unshift({ f: 0, t: 0, cut: null, i: -1 }); const l = at.at(-1); if (l && (l.f < 1 || l.t < 1)) at.push({ f: 1, t: 1, cut: null, i: -1 }); let auc = 0; for (let j = 1; j < at.length; j++) auc += (at[j]!.f - at[j - 1]!.f) * (at[j]!.t + at[j - 1]!.t) / 2; return { k, name, at, auc, pos: 0, neg: 0 }; });
  }
  res = res.filter((c) => c.at.length > 2); ROC.set(g, res); return res;
}
/** The curve the title is about: the one it names, or the one with the most under it. */
/** The curve the title is about: the one with the most of its own words there, so "adding age to the blood test" is the blood test and age. */
const lead = (g: Graph): Curve => { const C = curvesOf(g), t = titleOf(g).toLowerCase(), own = (c: Curve) => c.name.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length > 1 && !/^(?:and|the|with|alone|only|plus|of)$/.test(w)), n = (c: Curve) => { const w = own(c); return w.length && w.every((q) => t.includes(q)) ? w.length : 0; }; return [...C].sort((a, b) => n(b) - n(a) || b.auc - a.auc)[0]!; };
type Cut = { v: number; dp: number; f: number; t: number; i: number; caught: number; cleared: number };
/** What the test does at a cut-off: how many it catches at that reading or worse, and how many it rightly clears. */
function cutsOf(g: Graph): Cut[] {
  const c = lead(g), sign = lowSide(g) ? -1 : 1, dp = g.col(people(g) ? "value" : "cut")?.dp ?? 0; return set<number[]>(g, "cuts", []).flatMap((v): Cut[] => { const at = people(g) ? c.at.filter((s) => s.cut !== null && sign * (s.cut - v) >= -1e-9).at(-1) : c.at.filter((s) => s.cut !== null).reduce<Step | undefined>((a, b) => (!a || Math.abs(b.cut! - v) < Math.abs(a.cut! - v) ? b : a), undefined); return at ? [{ v, dp: Math.min(dp, Number.isInteger(v) ? 0 : dp), f: at.f, t: at.t, i: at.i, caught: Math.round(at.t * c.pos), cleared: c.neg - Math.round(at.f * c.neg) }] : []; });
}
const pct = (v: number): string => say(v * 100, 0, "%"), unitV = (g: Graph) => g.col(people(g) ? "value" : "cut")?.unit, cutSaid = (g: Graph, q: Cut): string => say(q.v, q.dp, unitV(g)), whom = (g: Graph): string => set(g, "whom", "those it should catch");
const ahead = (g: Graph): Cut | undefined => { const C = cutsOf(g), t = titleOf(g); return C.find((q) => new RegExp(`(?<![\\d.])${number(q.v, q.dp).replace(".", "\\.")}(?!\\d|\\.\\d)`).test(t)) ?? C[0]; };

/* ---------------- offers ---------------- */

/** The people the write-up is about catching, in its own words: "the people who fell". */
const who = (m: Material): string => { for (const q of m.sentences) { const w = /\b(?:caught|catch(?:es)?|picks? (?:out|up)|found|flag(?:s|ged)?|detect(?:s|ed)?|spot(?:s|ted)?)\b[^.]{0,30}?\b((?:people|patients|those|customers|borrowers|students|women|men|children|cases|loans|machines|parts|messages|emails|adults|babies|animals|cows|dogs|plants)(?: who| that| with| which)? \w+(?: \w+)?)/i.exec(q.text); if (w && / (?:who|that|with|which) /.test(w[1]!)) return `the ${low(w[1]!).replace(/^those/, "ones").replace(/ (?:and|but|or|in|at|by|on|for|to|of|the)$/i, "")}`; } return "those it should catch"; };

export const roc: Kind = {
  offers(t, m) {
    const text = m.sentences.map((q) => q.text).join(" "), out: Offer[] = [], says = saysOf(m); if (!CURVED.test(text) && !/\b(?:sensitivity|specificity|cut-?off|threshold)\b/i.test(text)) return []; const r = ratesOf(t); if (r) return [{ form: "curve", table: t.id, parts: { fpr: r.fpr.name, tpr: r.tpr.name, ...(r.by ? { name: r.by.name } : {}), ...(r.cut ? { cut: r.cut.name } : {}) }, set: { kind: "roc" }, says: `the share caught against the share wrongly flagged at every cut-off${r.by ? `, a curve for each ${low(plainName(r.by.name))}` : ""}` }];
    // People: the area under the curve the write-up gives picks out the reading and the answer it is about.
    const two = twoSided(t); for (const y of two) for (const v of measures(t)) { if (v === y.col || /\bid\b/i.test(plainName(v.name)) || new Set(v.raw).size < 6) continue; const g = bare({ kind: "roc" }, dataOf(t, v, y)), c = curvesOf(g)[0]; if (!c || c.pos < 5 || c.neg < 5) continue; const best = Math.max(c.auc, 1 - c.auc), said = says.some((w) => (w.dp >= 2 && w.v > 0.5 && w.v < 1 && agrees(best, w)) || w.unit === "%" && CURVED.test(w.s) && agrees(best * 100, w)); if (said) out.push({ form: "curve", table: t.id, parts: { value: v.name, hit: y.col.name }, set: { kind: "roc", yes: y.yes, ...(c.auc < 0.5 ? { low: true } : {}) }, says: `how well ${low(plainName(v.name))} tells ${low(plainName(y.col.name))} apart, a step for each ${t.rowName === "row" ? "record" : t.rowName}` }); } return out.slice(0, 1);
  },
  made(f, o, words, m) {
    const t = m.tables.find((q) => q.id === o.table); if (!t) return { miss: "no such table" }; const S: NonNullable<Offer["set"]> = { ...o.set, whom: who(m) }, notes: string[] = [], says = saysOf(m); let data, names: Record<string, string>;
    if (o.parts.fpr) {
      const r = ratesOf(t); if (!r) return { miss: "no rates" }; S.rates = true; const rows = kept(t).filter((i) => has(r.fpr, i) && has(r.tpr, i)).slice(0, 6000), k = 1 / r.share; data = { rows: rows.length, cols: [column("fpr", rows.map((i) => (r.spec ? 1 - r.fpr.num![i]! * k : r.fpr.num![i]! * k)), 4), column("tpr", rows.map((i) => r.tpr.num![i]! * k), 4), ...(r.cut ? [column("cut", rows.map((i) => (has(r.cut!, i) && Number.isFinite(r.cut!.num![i]!) ? r.cut!.num![i]! : null)), r.cut.dp, r.cut.unit)] : []), ...(r.by ? [groups("name", rows.map((i) => cap(r.by!.raw[i]!.replace(/_/g, " "))))] : [])] }; names = { row: "cut-off", rows: "cut-offs", name: r.by ? cap(plainName(r.by.name)) : "Model", ...(r.cut ? { cut: cap(plainName(r.cut.name)) } : {}) };
    } else {
      const v = colOf(t, o.parts.value), y = colOf(t, o.parts.hit); if (!v || !y) return { miss: "no such column" }; data = dataOf(t, v, { col: y, yes: String(o.set?.yes ?? "") }); const gone = kept(t).length - data.rows, word = m.sentences.some((q) => /\bpeople\b/i.test(q.text)) ? ["person", "people"] : /\bpatients?\b/i.test(wordsBy(m)) ? ["patient", "patients"] : t.rowName === "row" ? ["record", "records"] : [t.rowName, `${t.rowName}s`]; if (gone) notes.push(`${gone} ${gone === 1 ? `${word[0]} has` : `${word[1]} have`} something missing and ${gone === 1 ? "isn't" : "aren't"} counted`); names = { value: cap(plainName(v.name)), hit: cap(plainName(y.name)), row: word[0]!, rows: word[1]! };
    }
    // A cut-off counts where what it catches or clears is what the write-up says of it.
    const dpv = data.cols.find((c) => c.name === (S.rates ? "cut" : "value")), g0 = (cuts: number[]) => bare({ ...S, cuts }, data!), cuts: { v: number; at: number }[] = []; if (dpv) for (const [at, w] of says.entries()) { if (!alikeUnits(w.unit, dpv.unit) || w.unit === "%" && dpv.unit !== "%" || cuts.some((c) => c.v === w.v) || !/\b(?:cut|threshold|at|set|above|over|below|under|use|settled)\b/i.test(w.s)) continue; const q = cutsOf(g0([w.v]))[0], vs = dpv.v!.filter((x): x is number => x !== null).map((x) => x / 10 ** (dpv.dp ?? 0)); if (!q || w.v < Math.min(...vs) || w.v > Math.max(...vs)) continue; if (says.some((s) => Math.abs(s.k - w.k) <= 1 && s !== w && (s.unit === "%" && (agrees(q.t * 100, s) || agrees((1 - q.f) * 100, s)) || !s.unit && s.dp >= 2 && (agrees(q.t, s) || agrees(1 - q.f, s))))) cuts.push({ v: w.v, at }); }
    if (cuts.length) S.cuts = cuts.slice(0, 3).map((c) => c.v); return finish(f, { t, data, names, set: S, notes, y: [S.rates ? "tpr" : "value"], ...(data.cols.some((c) => c.name === "name") ? { by: "name" } : {}) }, words, wordsBy(m));
  },
  facts(g) {
    const C = curvesOf(g), c = lead(g), cuts = cutsOf(g), a = ahead(g), order = [...(a ? [a] : []), ...cuts.filter((q) => q.v !== a?.v)], out: Vouched[] = [];
    for (const q of order) out.push({ key: `caught:${q.v}`, value: q.t * 100, dp: 1, unit: "%", says: `catches caught found sensitivity at ${cutSaid(g, q)}` }, { key: `cleared:${q.v}`, value: (1 - q.f) * 100, dp: 1, unit: "%", says: `clears cleared specificity at ${cutSaid(g, q)}` }, { key: `cut:${q.v}`, value: q.v, dp: q.dp, unit: unitV(g), says: "cut-off threshold at" }, ...(c.pos ? [{ key: `n:${q.v}`, value: q.caught, dp: 0, says: `caught of them at ${cutSaid(g, q)}` }, { key: `missed:${q.v}`, value: c.pos - q.caught, dp: 0, says: `missed at ${cutSaid(g, q)}` }, { key: `share:${q.v}`, value: (1 - q.t) * 100, dp: 1, unit: "%", says: `misses missed at ${cutSaid(g, q)}` }, { key: `wrong:${q.v}`, value: q.f * 100, dp: 1, unit: "%", says: `wrongly flagged false alarms at ${cutSaid(g, q)}` }] : []));
    for (const q of [c, ...C.filter((o) => o !== c)]) out.push({ key: `auc:${q.k}`, value: q.auc, dp: 3, says: `area under the curve AUC ${q.name}` }, { key: `auc100:${q.k}`, value: q.auc * 100, dp: 0, says: `times in 100 ${q.name}` }); if (c.pos) out.push({ key: "pos", value: c.pos, dp: 0, says: `${whom(g)} yes` }, { key: "neg", value: c.neg, dp: 0, says: "who did not no" }, { key: "rows", value: g.n, dp: 0, says: `${g.r.names.rows ?? "records"} in all` }); if (C.length > 1) out.push({ key: "sets", value: C.length, dp: 0, says: `${low(g.name("name"))}s curves` }); return out;
  },
  draw(f, s, g) {
    const C = curvesOf(g), c = lead(g), cuts = cutsOf(g), a = ahead(g), z = s.tag, ts = tickSize(s), big = s.phone ? 21 : 25, yt = [0, 0.5, 1].map((v) => ({ v, text: pct(v) })), left = leftRoom(s, yt) + 2, side = s.w >= 620 && (C.length > 1 || cuts.length > 1 || c.pos > 0), W = Math.min(s.w - EDGE - left, side ? 440 : 520), top = z * LEAD + 14, H = Math.min(W, 440), foot = top + H, right = left + W, x = scale(0, 1, left, right), y = scale(0, 1, foot, top), marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = [];
    leftAxis(s, y, yt, left, right, `Caught, of ${whom(g)}`, 0); s.h = footAxis(s, x, yt, foot, left, right, "Wrongly flagged");
    // A test that knows nothing catches as many of the one as of the other.
    s.line("guides", `M${r1(x(0))} ${r1(y(0))}L${r1(x(1))} ${r1(y(1))}`, "gx-guide"); for (let k = 0; k <= 40; k++) s.room.dot(x(k / 40), y(k / 40), 2);
    for (const q of [...C.filter((o) => o !== c), c]) { const on = q === c, pts = q.at.map((p): P => [x(p.f), y(p.t)]), d = joined(pts), shade = on ? "strong" as const : "soft" as const; fine(s, on ? "finding" : "marks", shade, d, on ? 2.6 : 1.7); for (let j = 1; j < pts.length; j++) s.room.line(pts[j - 1]!, pts[j]!, 2); if (people(g)) specks(s, "finding", shade, pts.slice(1), s.phone ? 2 : 2.5); q.at.forEach((p, j) => { if (p.i >= 0) marks.push({ x: pts[j]![0], y: pts[j]![1], k: p.i, shade }); }); }
    const plot = { x: left + 6, y: top - 2, w: W - 10, h: H - 6 }, put = (q: Cut) => { const on = q === a || q.v === a?.v, px = x(q.f), py = y(q.t); pin(s, "finding", px, py); const t1 = on ? told(s, pct(q.t), `caught at ${cutSaid(g, q)}`, true) : told(s, pct(q.t), `caught at ${cutSaid(g, q)}`, false); if (!s.callout("finding", t1, { x: px, y: py, r: 7 }, plot, { far: W * 0.5, near: 6, prefer: [0.8, 0.6], only: true })) under(s, `At ${cutSaid(g, q)} it caught ${pct(q.t)} and cleared ${pct(1 - q.f)}`); };
    if (a) put(a); for (const q of cuts) if (q.v !== a?.v) put(q);
    // Names by the curves, where there are several, and what the slant is.
    if (C.length > 1) names(s, C, c, x, y, { x: left + 4, y: top - 14, w: W, h: H + 10 });
    const say1 = [{ text: "A coin toss", size: ts, tone: "muted" as const }], sz = s.size(say1); for (const t of [0.72, 0.6, 0.82, 0.5, 0.4]) { const b = { x: x(t) + 10, y: y(t) + 6, w: sz.w, h: sz.h }; if (b.x + b.w < right && s.room.free(b, 2)) { s.write("guides", say1, b.x, b.y, "start"); break; } }
    if (side) seat(s, g, c, a, right + 40, top); answers(s, f, g, marks, a ? [a.i] : []);
  },
  tile(f, s, g) {
    const C = curvesOf(g), c = lead(g), H = s.tall ?? s.w * 0.75, side = Math.min(H, s.w) - 16, x0 = (s.w - side) / 2, x = scale(0, 1, x0, x0 + side), y = scale(0, 1, 8 + side, 8), marks: { x: number; y: number; k: number; shade: "strong" | "soft" }[] = []; s.h = H; s.line("guides", `M${r1(x(0))} ${r1(y(0))}L${r1(x(1))} ${r1(y(1))}`, "gx-guide");
    for (const q of [...C.filter((o) => o !== c), c]) { const on = q === c, pts = q.at.map((p): P => [x(p.f), y(p.t)]); fine(s, on ? "finding" : "marks", on ? "strong" : "soft", joined(slim(pts, 0.8)), on ? 2.8 : 1.8); q.at.forEach((p, j) => { if (p.i >= 0 && j % Math.max(1, Math.floor(q.at.length / 60)) === 0) marks.push({ x: pts[j]![0], y: pts[j]![1], k: p.i, shade: on ? "strong" : "soft" }); }); } const a = ahead(g); if (a) pin(s, "finding", x(a.f), y(a.t), 4); answers(s, f, g, marks, []);
  },
  count(g, brief) { const c = lead(g), n = curvesOf(g).length, one = low(g.name("name")) || "test"; return people(g) ? `${number(c.pos + c.neg, 0)} ${g.r.names.rows ?? "records"}, tried at every cut-off.` : n > 1 ? `One curve for each ${one}${brief ? "." : ", at every cut-off."}` : "One test, at every cut-off."; },
  speak(g) { const C = curvesOf(g), cuts = cutsOf(g); return `The share caught against the share wrongly flagged, at every cut-off. ${C.map((c) => `${c.name ? `${c.name}: area` : "Area"} under the curve ${number(c.auc, 2)}`).join(", ")}, where a coin toss gives 0.50. ${cuts.map((q) => `At ${cutSaid(g, q)} it caught ${pct(q.t)} and cleared ${pct(1 - q.f)}`).join(". ")}${cuts.length ? "." : ""}`; },
  table(g) {
    const C = curvesOf(g), c = lead(g), cuts = cutsOf(g); if (C.length > 1) return { heads: [g.name("name"), "Area under the curve", ...[0.1, 0.2].map((v) => `Caught with ${pct(v)} wrongly flagged`)], rows: C.map((q) => [q.name, number(q.auc, 3), ...[0.1, 0.2].map((v) => pct(Math.max(...q.at.filter((p) => p.f <= v + 1e-9).map((p) => p.t))))]) };
    const row = (q: { v: number; dp: number; t: number; f: number }) => [say(q.v, q.dp, unitV(g)), ...(c.pos ? [`${Math.round(q.t * c.pos)} of ${c.pos}`] : []), pct(q.t), pct(1 - q.f)], step = Math.max(1, Math.ceil(c.at.length / 12)), dp = g.col(people(g) ? "value" : "cut")?.dp ?? 0, more = c.at.flatMap((p, j) => (p.cut !== null && j % step === 0 && !cuts.some((q) => q.v === p.cut) ? [{ v: p.cut, dp, t: p.t, f: p.f }] : [])), all = [...cuts, ...more].sort((a, b) => a.v - b.v); return { heads: ["Cut-off", ...(c.pos ? ["Caught"] : []), c.pos ? "Share caught" : "Caught", "Rightly cleared"], rows: all.length ? all.map(row) : c.at.filter((_, j) => j % step === 0).map((p) => ["", pct(p.t), pct(1 - p.f)]) };
  },
  press(g, k) { const C = curvesOf(g), c = C.find((q) => q.at.some((p) => p.i === k)) ?? lead(g), p = c.at.find((q) => q.i === k)!, v = g.col(people(g) ? "value" : "cut"); return { title: p.cut === null || !v ? c.name || "One cut-off" : `${C.length > 1 ? `${c.name}, at` : "At"} ${say(p.cut, v.dp ?? 0, v.unit)}`, rows: [{ shade: c === lead(g) ? "strong" : "soft", text: `${pct(p.t)} caught${c.pos ? `, ${Math.round(p.t * c.pos)} of ${c.pos}` : ""}` }, { text: `${pct(p.f)} wrongly flagged` }] }; },
  own(g) { const a = ahead(g), c = lead(g), C = curvesOf(g); return a ? `A cut-off of ${cutSaid(g, a)} caught ${pct(a.t)} of ${whom(g)}` : C.length > 1 ? `${c.name} told them apart best, ${number(c.auc, 2)} under its curve` : `It put ${number(c.auc * 100, 0)} pairs in 100 the right way round`; },
  means(g, a) { const C = curvesOf(g); if (!C.length) return [{ rule: "M7", what: "no curve to draw" }]; const c = lead(g), t = (a.title ?? titleOf(g)).toLowerCase(), top = C.reduce((p, q) => (q.auc > p.auc ? q : p)); return C.length > 1 && c !== top && /\b(?:best|better than|beat\w*|most)\b/.test(t) && t.includes(c.name.toLowerCase()) && t.indexOf(c.name.toLowerCase()) < t.search(/\b(?:best|better|beat\w*|most)\b/) ? [{ rule: "M11", what: `the title says ${c.name} did best, and ${top.name} did` }] : []; },
};
function dataOf(t: Table, v: Col, y: Yes) { const rows = kept(t).filter((i) => has(v, i) && (y.col.raw[i] ?? "") !== "" && has(y.col, i)).slice(0, 6000); return { rows: rows.length, cols: [column("value", rows.map((i) => v.num![i]!), v.dp, v.unit), column("hit", rows.map((i) => (y.col.raw[i] === y.yes ? 1 : 0)))] }; }
/**
 * Each curve's name and area. Over its own curve where the next leaves room, or on it with the curve stopping either side, or under it. Where the curves lie too close
 * for that it stands in the empty corner below the slant, with a thin line to its curve.
 */
function names(s: Scene, C: readonly Curve[], c: Curve, x: (v: number) => number, y: (v: number) => number, plot: { x: number; y: number; w: number; h: number }): void {
  const on = (q: Curve, f: number) => { const j = q.at.findIndex((p) => p.f >= f); if (j < 1) return q.at[0]!.t; const a = q.at[j - 1]!, b = q.at[j]!; return b.f === a.f ? b.t : a.t + ((f - a.f) / (b.f - a.f)) * (b.t - a.t); };
  type B = { x: number; y: number; w: number; h: number }; const fs = Array.from({ length: 201 }, (_, k) => k / 200), lines = [...C.map((q) => ({ q: q as Curve | null, p: fs.map((f): P => [x(f), y(on(q, f))]) })), { q: null, p: fs.map((f): P => [x(f), y(f)]) }], put: B[] = [], clear = (b: B, but?: Curve) => b.x >= plot.x && b.y >= plot.y && b.x + b.w <= s.w - EDGE && b.y + b.h <= plot.y + plot.h && !lines.some((l) => l.q !== (but ?? undefined) && l.p.some(([a1, b1]) => a1 > b.x - 4 && a1 < b.x + b.w + 4 && b1 > b.y - 2 && b1 < b.y + b.h + 2)) && !put.some((o) => o.x < b.x + b.w + 8 && b.x < o.x + o.w + 8 && o.y < b.y + b.h + 3 && b.y < o.y + o.h + 3);
  for (const q of [c, ...C.filter((o) => o !== c).sort((a, b) => b.auc - a.auc)]) {
    const text = [{ text: `${q.name}, ${number(q.auc, 2)}`, weight: q === c ? "b" as const : "r" as const }], w = s.size(text), box = (px: number, py: number): B => ({ x: px, y: py, w: w.w, h: w.h }), at = Array.from({ length: 40 }, (_, k) => 0.05 + k * 0.022), near = [...at].sort((a, b) => Math.abs(a - 0.45) - Math.abs(b - 0.45));
    let spot = at.map((f) => box(x(f) - w.w - 5, y(on(q, f)) - w.h - 4)).find((b) => clear(b)), cut = false; if (!spot) { spot = near.map((f) => box(x(f) - w.w / 2, y(on(q, f)) - w.h / 2)).find((b) => clear(b, q)); cut = !!spot; } spot ??= near.map((f) => box(x(f) + 6, y(on(q, f)) + 6)).find((b) => clear(b) && !lines.some((l) => l.q === null && l.p.some(([a1, b1]) => a1 < b.x + b.w && b1 < b.y)));
    if (cut) s.add("finding", `<rect class="gx-under gx-fill" x="${r1(spot!.x - 4)}" y="${r1(spot!.y - 1)}" width="${r1(spot!.w + 8)}" height="${r1(spot!.h + 2)}" rx="3"/>`);
    if (!spot) for (const f of [0.55, 0.5, 0.6, 0.45, 0.65, 0.4, 0.35, 0.3]) { const p: P = [x(f), y(on(q, f))], drop = [34, 50, 66, 84].find((d) => clear(box(p[0] + d + 4, p[1] + d - 4))); if (drop) { spot = box(p[0] + drop + 4, p[1] + drop - 4); s.line("groups", `M${r1(p[0] + 2)} ${r1(p[1] + 2)}L${r1(p[0] + drop)} ${r1(p[1] + drop)}`, "gx-lead"); break; } }
    if (spot) { put.push(spot); s.write("finding", text, spot.x, spot.y, "start"); } else under(s, `Also drawn: ${q.name}, ${number(q.auc, 2)}`);
  }
}
/** Beside the square, on a wide page: what the cut-off does to the people themselves, one mark for each. */
function seat(s: Scene, g: Graph, c: Curve, a: Cut | undefined, x0: number, top: number): void {
  if (!a || !c.pos || c.pos + c.neg > 400) return; const w = s.w - EDGE - x0, z = s.tag; if (w < 130) return; let y = top;
  const block = (n: number, on: number, head: string, shade: "strong" | "soft") => { s.write("groups", [{ text: head, weight: "b" }], x0, y, "start"); y += z * LEAD + 8; const cols = Math.min(10, Math.floor(w / 13)), step = 13, r = 4.2, put = (from: number, to: number) => Array.from({ length: to - from }, (_, k) => { const j = from + k; return [x0 + 5 + (j % cols) * step, y + 5 + Math.floor(j / cols) * step] as P; }); s.marks(shade === "strong" ? "finding" : "marks", shade, put(0, on), r); s.add("marks", put(on, n).map(([a1, b1]) => `<circle class="gx-open" cx="${r1(a1)}" cy="${r1(b1)}" r="3.4"/>`).join("")); y += Math.ceil(n / cols) * step + 20; };
  block(c.pos, a.caught, `${a.caught} of ${c.pos} caught`, "strong"); block(c.neg, a.cleared, `${a.cleared} of ${c.neg} cleared`, "soft"); s.h = Math.max(s.h, y);
}
