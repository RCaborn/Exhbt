import { about, answers, beside, cap, colOf, dark, dots, doubts, finish, fitRows, footAxis, has, headed, inside, kept, low, namer, namesOf, number, numbers, plainDp, plainScale, r1, ratioScale, say, set, short, span, take, titleOf, under, upright, whisker, word, EDGE, LEAD } from "./kit";
import type { Form, Graph, Offer, Shade, Table } from "./types";

/**
 * Estimates with the range each could be in: odds ratios, differences, averages with their confidence limits. A row's line is its range and its dot the
 * estimate. A row whose range misses the line of no difference is filled, one that crosses it is open, and only the finding's is dark, with its number large.
 *
 * This is also the worked example FORMS.md points at. It goes all the way and no further: `set.line` is where no difference is, `set.ratio` says that the
 * numbers are times as many, `set.sure` is the 95 of a 95% range.
 */
const RATIO = /\b(?:odds|hazard|risk|rate|prevalence)[\s_-]*ratios?\b|\bexp\s*\(\s*(?:b|beta|coef)\s*\)|^(?:a?or|hr|rr|irr)$|\btimes as\b/i, LOW = /\b(?:low(?:er)?|lcl|lci|min(?:imum)?|from|2\.5\s?%)\b|(?:^|[\s_])lo$/i, HIGH = /\b(?:up(?:per)?|high(?:er)?|ucl|uci|max(?:imum)?|to|97\.5\s?%)\b|(?:^|[\s_])hi$/i;
type Est = { i: number; name: string; v: number; lo: number; hi: number; clear: boolean };

/** Every row with its three numbers, in the order of the file. */
function rowsOf(g: Graph): Est[] {
  const V = g.val("est"), L = g.val("low"), H = g.val("high"), at = line(g);
  return V.flatMap((v, i) => { const lo = L[i], hi = H[i]; return v === null || lo === null || lo === undefined || hi === null || hi === undefined ? [] : [{ i, name: word(g, "name", i), v, lo, hi, clear: at === null || lo > at || hi < at }]; });
}
const line = (g: Graph): number | null => (typeof g.r.set?.line === "number" ? g.r.set.line : null), ratio = (g: Graph) => set(g, "ratio", false);
const unitOf = (g: Graph) => g.col("est")?.unit, dpOf = (g: Graph) => plainDp(rowsOf(g).flatMap((r) => [r.lo, r.hi]), g.col("est")?.dp ?? 0);
const value = (g: Graph, r: Est) => (ratio(g) ? `${number(r.v, dpOf(g))}\u00d7` : say(r.v, dpOf(g), unitOf(g))), range = (g: Graph, r: Est) => span(r.lo, r.hi, dpOf(g), unitOf(g));

/** The three columns that belong together: in every full row the estimate lies inside its range, and nearest the middle of it. */
function trio(t: Table): { est: string; low: string; high: string; ratio: boolean } | null {
  const cs = numbers(t), lo = headed(cs, LOW), hi = headed(cs, HIGH, [lo]); if (!lo || !hi) return null; const rows = kept(t).filter((i) => has(lo, i) && has(hi, i)); if (rows.length < 2 || rows.some((i) => lo.num![i]! > hi.num![i]!)) return null;
  const off = (v: number, a: number, b: number, log: boolean) => { const f = log ? Math.log : (x: number) => x; return Math.abs(f(v) - (f(a) + f(b)) / 2) / Math.max(1e-9, f(b) - f(a)); }, all = (c: (typeof cs)[number], log: boolean) => rows.reduce((n, i) => n + (has(c, i) ? off(c.num![i]!, lo.num![i]!, hi.num![i]!, log) : 1), 0) / rows.length;
  const over = rows.every((i) => lo.num![i]! > 0), best = cs.filter((c) => c !== lo && c !== hi && rows.every((i) => has(c, i) && c.num![i]! >= lo.num![i]! && c.num![i]! <= hi.num![i]!)).map((c) => ({ c, flat: all(c, false), log: over ? all(c, true) : 9 })).sort((a, b) => Math.min(a.flat, a.log) - Math.min(b.flat, b.log))[0]; if (!best || Math.min(best.flat, best.log) > 0.2) return null;
  return { est: best.c.name, low: lo.name, high: hi.name, ratio: over && (RATIO.test(best.c.name) || RATIO.test(best.c.say ?? "")) };
}
function offers(t: Table): Offer[] {
  // The lowest and highest temperature of a month are readings, and no range an estimate could be in.
  const name = namer(t), q = name && trio(t); if (!q) return []; const est = colOf(t, q.est)!, heads = `${q.low} ${q.high} ${(t.over ?? []).join(" ")}`; if (!q.ratio && !/\b(?:c\.?i\.?|conf\w*|credible|interval|9\d(?:\.\d+)?\s?%?)(?![a-z\d])/i.test(heads)) return []; const sure = /\b(\d\d)\s?%/.exec(heads)?.[1], under0 = kept(t).some((i) => has(est, i) && est.num![i]! < 0), of = (t.over ?? []).map((l) => /\bn\s*=\s*([\d,]+)/i.exec(l)?.[1]).find(Boolean);
  const at = q.ratio ? 1 : under0 || /\b(?:difference|change|effect|coef\w*|slope|b|beta)\b/i.test(est.name) ? 0 : null;
  return [{ form: "ranges", table: t.id, parts: { name: name.name, est: q.est, low: q.low, high: q.high }, set: { ratio: q.ratio, ...(at === null ? {} : { line: at }), ...(sure ? { sure: Number(sure) } : {}), ...(of ? { n: Number(of.replace(/,/g, "")) } : {}) }, says: `each ${t.rowName && !/^(?:name|row)$/i.test(t.rowName) ? low(t.rowName) : "row"}'s ${RATIO.test(est.name) && !/ratio/i.test(est.name) ? "odds ratio" : low(est.name)} with the range it could be${at === null ? "" : `, against no difference`}` }];
}

const LEFT = (n: string[]): string[] => (n.length ? [`${n.map(cap).join(" and ")} ${n.length > 1 ? "have" : "has"} no range in the file, so ${n.length > 1 ? "they aren't" : "it isn't"} drawn.`] : []);

export const ranges: Form = {
  id: "ranges",
  offers,
  fromFile(o, told, m) {
    const t = m.tables.find((q) => q.id === o.table); if (!t) return { miss: "no such table" }; const lo = colOf(t, o.parts.low)!, hi = colOf(t, o.parts.high)!, all = kept(t), rows = all.filter((i) => has(lo, i) && has(hi, i)), gone = all.filter((i) => !rows.includes(i)).map((i) => colOf(t, o.parts.name)!.raw[i] ?? "").filter(Boolean);
    const data = take(t, o.parts, rows), N = namesOf(t, o.parts), extra = t.cols.find((c) => !c.made && /^(?:p|sig\.?|p[\s-]?val(?:ue)?)$/i.test(c.name.trim())); if (extra) { data.cols.push(...take(t, { p: extra.name }, rows).cols); N.p = "p"; }
    return finish(ranges, { t, data, names: { ...N, est: told.measure?.split(",")[0] || (o.set?.ratio ? "Odds ratio" : N.est!), row: told.rowIs || "row", rows: told.rowsAre || "rows" }, set: o.set, notes: LEFT(gone) }, told, m.wrote ?? m.text);
  },
  /** The estimates were copied without their ranges: the table that has both is drawn, where every copied number is one of its estimates. */
  fromCopied(p, paper) {
    const nums = p.rows.map((r) => r.cells.find(Boolean)).filter(Boolean); if (nums.length < 2 || p.kind === "lines" || p.kind === "cloud" || p.kind === "dates") return null;
    for (const t of paper.m.tables) for (const o of offers(t)) { const est = colOf(t, o.parts.est)!, name = colOf(t, o.parts.name)!; if (!p.rows.every((r) => !r.cells[0] || est.raw.some((_, i) => has(est, i) && Math.abs(est.num![i]! - r.cells[0]!.v) <= 0.5 * 10 ** -r.cells[0]!.dp + 1e-9 && about([name.raw[i]!], r.name, [r.name]).length + (name.raw[i] === r.name ? 1 : 0) > 0))) continue; return ranges.fromFile(o, { title: p.title, strong: p.strong, measure: p.measure, rowIs: p.rowIs, rowsAre: p.rowsAre, ...(p.note ? { note: p.note } : {}), ...(p.tested ? { tested: p.tested } : {}) }, paper.m); }
    return null;
  },
  facts(g) {
    const R = rowsOf(g), dp = g.col("est")?.dp ?? 0, unit = unitOf(g), of = R.length, hot = dark(g), order = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))], what = ratio(g) ? "times" : low(g.name("est"));
    return [...order.map((r) => ({ key: `est:${r.name}`, value: r.v, dp, unit, says: `${what} ${r.name}` })), ...order.flatMap((r) => [{ key: `low:${r.name}`, value: r.lo, dp, unit, says: `at least, lowest, from ${r.name}` }, { key: `high:${r.name}`, value: r.hi, dp, unit, says: `at most, highest, up to ${r.name}` }]), ...(line(g) === null ? [] : [{ key: "clear", value: R.filter((r) => r.clear).length, dp: 0, of, says: `${g.r.names.rows} clear of no difference` }, { key: "open", value: R.filter((r) => !r.clear).length, dp: 0, of, says: `${g.r.names.rows} that could be no difference` }]), { key: "line", value: line(g) ?? 0, dp: 0, says: "crosses includes no difference" }, { key: "rows", value: of, dp: 0, says: `${g.r.names.rows} in all` }];
  },
  draw(s, g) {
    const R = rowsOf(g), hot = dark(g), z = s.tag, big = s.phone ? 21 : 25, named = (r: Est) => (g.brief ? short(r.name) : r.name), numW = Math.max(...R.map((r) => s.m(value(g, r), hot.includes(r.i) ? big : z, hot.includes(r.i) ? "f" : "b")), ...R.filter((r) => hot.includes(r.i)).map((r) => s.m(range(g, r), z, "r"))) + 4;
    const nameW = s.phone ? 0 : Math.min(s.w * 0.32, Math.max(...R.map((r) => s.m(named(r), z, "b"))) + 2), left = s.phone ? 6 : nameW + 22, right = s.w - EDGE - numW - 16, at = line(g), axis = ratio(g) ? ratioScale(Math.min(...R.map((r) => r.lo)), Math.max(...R.map((r) => r.hi)), left, right, s.phone ? 6 : 8) : plainScale(Math.min(...R.map((r) => r.lo), at ?? Infinity), Math.max(...R.map((r) => r.hi), at ?? -Infinity), left, right, { unit: unitOf(g) }), x = axis.at;
    const none = [{ text: "no difference" }], half = s.size(none).w / 2, rad = s.phone ? 4.6 : 5.2, top = at === null ? 4 : z * LEAD + 12;
    // On a phone a name stands over its own row, so a long one makes that row taller.
    const lines = R.map((r) => { const on = hot.includes(r.i); return fitRows(s, named(r), s.phone ? right : nameW, on ? "b" : "r", 2).map((text) => ({ text, weight: on ? "b" as const : "r" as const })); }), tall = lines.map((l) => (s.phone ? l.length * z * LEAD + 40 : 48)), tops = tall.map((_, k) => top + tall.slice(0, k).reduce((a, b) => a + b, 0)), mid = (k: number) => tops[k]! + (s.phone ? tall[k]! - 27 : 24), foot = tops.at(-1)! + tall.at(-1)! + 4;
    if (at !== null) beside(s, "guides", none, Math.max(half, Math.min(s.w - EDGE - half, x(at))), z * 0.62, "middle");
    R.forEach((r, k) => { const on = hot.includes(r.i), y = mid(k), shade: Shade = on ? "strong" : "soft", layer = on ? "finding" as const : "marks" as const; whisker(s, layer, shade, x(r.lo), x(r.hi), y, { width: on ? 2.4 : 1.6 }); dots(s, layer, shade as "soft" | "strong", [[x(r.v), y]], on ? rad * 1.15 : rad, !r.clear);
      if (s.phone) s.write("groups", lines[k]!, 0, tops[k]!, "start", { halo: true }); else beside(s, "groups", lines[k]!, 0, y);
      beside(s, on ? "finding" : "groups", on ? [{ text: value(g, r), size: big, weight: "f" }, { text: range(g, r), tone: "muted" }] : [{ text: value(g, r), tone: "muted" }], s.w - EDGE, y, "end"); });
    s.h = footAxis(s, x, axis.ticks, foot, left, right, axisName(g)); if (at !== null) upright(s, "guides", x(at), top - 6, foot + 6, "gx-axis"); if (ratio(g)) under(s, "Each step along the bottom is so many times the one before, because these numbers multiply.", true);
    if (R.some((r) => !r.clear) && at !== null) under(s, "An open dot is a row whose range takes in no difference.", true); answers(s, ranges, g, R.map((r, k) => ({ x: x(r.v), y: mid(k), k: r.i, shade: hot.includes(r.i) ? "strong" as const : "soft" as const })), hot);
  },
  tile(s, g) {
    const R = rowsOf(g), hot = dark(g), H = s.tall ?? s.w * 0.75, at = line(g), pad = 10, lo = Math.min(...R.map((r) => r.lo), at ?? Infinity), hi = Math.max(...R.map((r) => r.hi), at ?? -Infinity), x = ratio(g) ? ratioScale(lo, hi, pad, s.w - pad).at : plainScale(lo, hi, pad, s.w - pad).at, y = (k: number) => (H * (k + 0.5)) / R.length; s.h = H; if (at !== null) s.line("guides", `M${r1(x(at))} 2V${r1(H - 2)}`, "gx-axis gx-guide");
    R.forEach((r, k) => { const on = hot.includes(r.i), shade = on ? "strong" as const : "soft" as const, layer = on ? "finding" as const : "marks" as const; whisker(s, layer, shade, x(r.lo), x(r.hi), y(k), { width: on ? 3 : 2, end: 0 }); dots(s, layer, shade, [[x(r.v), y(k)]], on ? 7 : 5, !r.clear); });
    answers(s, ranges, g, R.map((r, k) => ({ x: x(r.v), y: y(k), k: r.i, shade: hot.includes(r.i) ? "strong" as const : "soft" as const })), hot);
  },
  count(g, brief) { const sure = set(g, "sure", 0), tail = sure ? `, ${sure}% sure` : ""; return brief ? `The line is the range it could be${tail}.` : `The dot is the best estimate; the line is the range it could be${tail}.`; },
  speak(g) { const R = rowsOf(g), hot = dark(g), all = [...R.filter((r) => hot.includes(r.i)), ...R.filter((r) => !hot.includes(r.i))]; return `${all.slice(0, 8).map((r) => `${r.name} ${value(g, r)}, ${range(g, r)}`).join("; ")}${all.length > 8 ? `; and ${all.length - 8} more` : ""}.`; },
  table(g) { const p = g.col("p"), at = line(g); return { heads: [cap(g.r.names.row ?? "Row"), g.name("est"), "Range", ...(at === null ? [] : ["Clear of no difference"]), ...(p ? ["p"] : [])], rows: rowsOf(g).map((r) => [r.name, value(g, r), range(g, r), ...(at === null ? [] : [r.clear ? "Yes" : "No"]), ...(p ? [g.print("p", r.i)] : [])]) }; },
  press(g, k) { const r = rowsOf(g).find((q) => q.i === k)!, at = line(g); return { title: r.name, rows: [{ shade: dark(g).includes(k) ? "strong" : "soft", text: `${g.name("est")} ${value(g, r)}` }, { text: `It could be ${range(g, r)}` }, ...(at === null || r.clear ? [] : [{ text: "The range takes in no difference" }])] }; },
  own(g) { const R = rowsOf(g), at = line(g), hot = dark(g), one = R.find((r) => hot.includes(r.i) && r.clear) ?? [...R].filter((r) => r.clear).sort((a, b) => far(g, b) - far(g, a))[0]; return at !== null && !one ? "Every range takes in no difference" : ratio(g) ? `${one!.name} went with ${number(one!.v, dpOf(g))} times the ${/\b(hazard|risk|rate)/i.exec(g.name("est"))?.[1]?.toLowerCase() ?? "odds"}` : `${one!.name} came to ${say(one!.v, dpOf(g), unitOf(g))}`; },
  means(g, a) {
    const R = rowsOf(g), at = line(g), t = a.title ?? titleOf(g), hot = R.filter((r) => dark(g).includes(r.i)); if (R.length < 2) return [{ rule: "M7", what: "fewer than two ranges", ask: "What is the range for each estimate?" }]; if (at === null || doubts(t)) return [];
    const wrong = hot.find((r) => !r.clear); if (wrong && hot.length === 1) return [{ rule: "M11", what: `the title says ${inside(wrong.name)} made a difference and its range takes in none` }];
    const up = /\b(?:higher|more|raised|greater|increase\w*|times)\b/i.test(t), down = /\b(?:lower|less|fewer|cut|reduced|decrease\w*)\b/i.test(t); return hot.length === 1 && up !== down && (up ? hot[0]!.v < at && !/\btimes\b/i.test(t) : hot[0]!.v > at) ? [{ rule: "M11", what: `the title says ${up ? "higher" : "lower"} and ${hot[0]!.name} is not` }] : [];
  },
};
/** With no words to spare, what the title has said already is left out of the scale's name: "Odds ratio for voting" is "Odds ratio". */
const axisName = (g: Graph): string => { const n = g.name("est"), m = /^(.+?) (?:for|of) (?:the )?(\w+)$/.exec(n); return g.brief && m && titleOf(g).toLowerCase().includes(m[2]!.toLowerCase()) ? m[1]! : n; };
const far = (g: Graph, r: Est): number => (ratio(g) ? Math.abs(Math.log(r.v)) : Math.abs(r.v - (line(g) ?? 0)));
