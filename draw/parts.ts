import { BIG, EDGE, fitRows, level, lighter, noteWords, R, short, under, upright, type Pt } from "./kit";
import { r1, radius } from "./marks";
import { inOrder } from "./order";
import { footAxis, frame, heart, leftAxis, leftRoom, nameRoom, order, seg, tickSize } from "./plane";
import { keyed, sheet, stand, walk, type Row } from "./rows";
import { dateTicks, scale, ticks } from "./scale";
import { LEAD, type Graph, type Line, type Scene, type Shade } from "./scene";
import { conditions, match, stretch } from "./slice";
import { cell, dateShow, number, places, wrap, type Weight } from "./text";
import { PLOT_LIMITS, type Fact } from "../recipe";

/** `shares`: a share for each group, always with what it is a share of. Forty or fewer cases are drawn one by one. */
type Cell = { x: number; k: number; a: number; b: number; i: number };
/** Each group's count and what it is out of. The picture and the hidden table are both made from these. */
export function shareCells(g: Graph): Cell[] {
  const r = g.r, part = g.col(r.y[0])!, whole = g.col(r.y[1]), by = g.col(r.by);
  const cells: Cell[] = [], X = g.val(r.x!);
  if (whole) { const A = g.val(r.y[0]), B = g.val(r.y[1]); for (let i = 0; i < g.n; i++) if (X[i] !== null && A[i] !== null && B[i]) cells.push({ x: X[i]!, k: by ? by.v![i]! : 0, a: A[i]!, b: B[i]!, i }); }
  else {
    // One yes/no row per case, counted here.
    const yes = part.levels!.findIndex((l) => /^(yes|y|true|1|found|passed|allowed)$/i.test(l)), hit = yes < 0 ? part.levels!.length - 1 : yes, m = new Map<string, Cell>();
    for (let i = 0; i < g.n; i++) { if (X[i] === null || part.v![i] === null) continue; const k = by ? by.v![i]! : 0, key = `${X[i]}|${k}`, c = m.get(key) ?? m.set(key, { x: X[i]!, k, a: 0, b: 0, i }).get(key)!; c.b++; if (part.v![i] === hit) c.a++; }
    cells.push(...m.values());
  }
  return cells;
}

/** Groups the marked share joins, "50 or more" over two ages: which they are, and what they come to together. */
function joint(g: Graph): { at: Set<number>; text: string } | null {
  const f = g.fact(g.r.mark), cs = f?.kind === "share" ? conditions(f.where, g.data.cols.map((c) => c.name)) ?? [] : [], drawn2 = new Set([g.r.x, ...g.r.y, g.r.by]), c = cs.find((q) => !drawn2.has(q.col) && g.data.cols.some((k) => k.name === q.col && k.levels)); if (!f || !c || !f.of) return null;
  const rows = match(g.data, `${c.col} = ${c.value}`), X = g.val(g.r.x!), at = new Set<number>(); rows?.forEach((ok, i) => { if (ok && X[i] !== null) at.add(X[i]!); }); if (at.size < 2) return null;
  const cells = shareCells(g).filter((q) => at.has(q.x)), a = cells.reduce((n, q) => n + q.a, 0), b = cells.reduce((n, q) => n + q.b, 0);
  return b ? { at, text: `${c.value.charAt(0).toUpperCase()}${c.value.slice(1)}: ${f.text}, ${number(a)} of ${number(b)}` } : null;
}
export function shares(s: Scene, g: Graph) {
  const r = g.r, xc = g.col(r.x)!, by = g.col(r.by), cells = shareCells(g), found = [...new Set(cells.map((c) => c.x))].sort((a, b) => a - b);
  if (!xc.levels && found.length > 8) return across(s, g, cells);
  const name = (v: number) => (xc.levels ? g.called(xc.levels[v]!, r.x!) : xc.type === "date" ? String(v) : `${short(g.name(r.x))} ${number(v)}`), share = (c: Cell) => (100 * c.a) / c.b, last = by?.levels ? by.levels.length - 1 : 0;
  // Two groups stand as the source has them, the one compared with first. More go by their share, unless their names are steps.
  const kinds = xc.levels && found.length > 2 ? inOrder(found.map((v) => xc.levels![v]!), (k) => share(cells.filter((c) => c.x === found[k]).at(-1)!)).map((k) => found[k]!) : found;

  // Whom the recipe draws strong, or else whom the marked share is about.
  const mark = g.fact(r.mark), both = joint(g), told = g.leads(r.x!), hotX = !both && !told && mark?.where ? stretch(g.data, mark.where, r.x!) : null, hot = (x: number) => (both ? both.at.has(x) : told ? told.includes(x) : hotX ? x >= hotX[0] && x <= hotX[1] : x === found.at(-1));
  // "Students in group" is students, since every row is a group. "Expert, of expert parts" says it twice.
  const part = short(g.name(r.y[0])), whole = short(g.name(r.y[1])).replace(/\s+(?:in|per|for|from) (?:(?:each|the|a|that|every) )?(?:group|row|category|total|all)$/i, "").trim(), axis = !whole ? part : whole.toLowerCase().includes(part.toLowerCase()) ? `Share of ${lower(whole)}` : `${part}, of ${lower(whole)}`, plain = /^count$/i.test(short(g.name(r.y[0]))) ? "" : axis, note = noteWords(g), on = r.noteOn ? g.noted()?.rows ?? [] : [], hots = kinds.filter(hot), stands = r.noteOn ? cells.find((c) => on.includes(c.i) || (!!on.length && xc.v![on[0]!] === c.x)) : hots.length === 1 ? cells.filter((c) => c.x === hots[0]).at(-1) : undefined;
  const cased = !r.y[1], single = Math.max(...cells.map((c) => c.b)) <= 30 || (cased && cells.reduce((n, c) => n + c.b, 0) <= 200), o = { cells, kinds, name, hot, axis: plain, note, stands };
  if (single) singly(s, g, o); else scaled(s, g, o, by?.levels ? last : -1, share);
  if (note && !stands) under(s, note); if (both) under(s, both.text);
}
type Parts = { cells: Cell[]; kinds: number[]; name: (x: number) => string; hot: (x: number) => boolean; axis: string; note: string; /** The share the note is about. */ stands?: Cell };
const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** "8 of 41" written as the words write it, so the number in the title is the one in the picture. */
const inWords = (words: string, c: Cell) => new RegExp(`(?<![\\d.,])${number(c.a)} (?:out )?of (?:the |all |all the )?${number(c.b)}(?![\\d]|[.,]\\d)`).test(words);

/** Where a scale of small shares ends, and the step between its numbers. */
const ENDS: readonly (readonly [number, number])[] = [[0.1, 0.05], [0.2, 0.1], [0.4, 0.2], [0.6, 0.2], [1, 0.5], [2, 1], [3, 1], [4, 2], [6, 2], [8, 4], [10, 5], [12, 4], [16, 8], [20, 10], [30, 10]];

/** Each share on one scale: the part drawn out from nothing, and a lighter line on to the whole. The count stands beside the percentage. */
function scaled(s: Scene, g: Graph, o: Parts, last: number, share: (c: Cell) => number) {
  const r = g.r, { cells, kinds, hot, name } = o, by = g.col(r.by), z = tickSize(s), title = g.words(r.title), ids = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((q) => q[1]!);
  // A rate is printed as finely as the words give it, and finely enough that two that differ don't look alike, where there are enough cases to say so.
  const used = new Set([r.mark, ...ids(`${r.title} ${r.note ?? ""}`)]), given = Math.max(0, ...[...r.facts, ...r.stated].filter((q) => used.has(q.id)).map((q) => /^\d+(?:\.(\d+))?%$/.exec(q.text)?.[1]?.length ?? 0)), top = Math.max(...cells.map(share)), alike = new Set(cells.map((c) => share(c).toFixed(0))).size < new Set(cells.map((c) => share(c).toFixed(6))).size;
  const dp = Math.max(given, Math.min(...cells.map((c) => c.b)) >= 100 && (top < 10 || alike) ? 1 : 0), rate = (c: Cell) => `${number(share(c), dp)}%`, count = (c: Cell) => `${number(c.a)} of ${number(c.b)}`;
  // Where the title gives the counts themselves, "8 of 41", they are what is printed large. Under ten cases there is no percentage.
  const counted = !given && (ids(r.title).filter((q) => g.fact(q)?.kind === "count").length > 1 || cells.some((c) => inWords(title, c))), few = (c: Cell) => c.b < PLOT_LIMITS.shareRows, two = last > 0;
  const say = (c: Cell, big: boolean) => ({ text: counted || few(c) ? count(c) : rate(c), ...(few(c) || (g.brief && !big && c !== o.stands) ? {} : { tail: counted ? rate(c) : count(c) }), size: big ? BIG(s) : s.tag, weight: (big ? "f" : two ? "r" : "b") as Weight });
  const lined = g.lines().filter((v) => v > 0 && v <= 100), most = Math.max(top, ...lined), [end, step] = most < 25 ? ENDS.find((q) => q[0] >= most * 1.04) ?? [100, 50] : [100, 50], marks = Array.from({ length: Math.round(end / step) + 1 }, (_, i) => i * step), text = (v: number) => `${number(v, v % 1 ? places(step) : 0)}%`;
  const F = sheet(s, kinds.map((x): Row => {
    const cs = cells.filter((c) => c.x === x).sort((p, q) => p.k - q.k), low = cs.length > 1 && share(cs[1]!) < share(cs[0]!) ? 1 : 0;
    return { name: name(x), strong: hot(x), dots: cs.map((c, j) => ({ v: share(c), side: cs.length > 1 && j === low ? -1 : 1, label: say(c, hot(x) && (!two || c.k === last)) })), ...(o.stands && cs.includes(o.stands) && o.note ? { note: { text: lighter(o.note, rate(o.stands)), v: share(o.stands) } } : {}) };
  }), { axis: o.axis, ...(two ? { key: [["soft", g.called(by!.levels![0]!, r.by)], ["strong", g.called(by!.levels![last]!, r.by)]] as [Shade, string][] } : {}), limits: lined, limit: lined.length ? g.limit() : "", loose: 1, span: [0, end], reach: s.words ? s.m(text(end), z, "r") / 2 : 0 });

  const { x, mid } = F, rad = R(s), seen = kinds.flatMap((k, row) => cells.filter((c) => c.x === k).sort((p, q) => p.k - q.k).map((c) => ({ c, p: [x(share(c)), mid[row]!] as Pt }))), strong = (c: Cell) => (two ? c.k === last : hot(c.x)), foot = F.foot + 2;
  // On to the whole, where the scale goes that far.
  if (end === 100) for (const y of mid) level(s, "ground", y, x(0), x(end), "gx-grid");
  if (two) { const d = mid.map((_, row) => seen.filter((q) => q.c.x === kinds[row])).filter((q) => q.length > 1 && Math.abs(q[0]!.p[0] - q[1]!.p[0]) > 2 * rad).map((q) => { const [a, b] = q[0]!.p[0] < q[1]!.p[0] ? q : [q[1]!, q[0]!]; return `M${r1(a!.p[0] + rad)} ${r1(a!.p[1])}H${r1(b!.p[0] - rad)}`; }).join(""); if (d) s.line("marks", d, "gx-run gx-s-soft"); }
  else for (const want of [false, true]) { const d = seen.filter((q) => strong(q.c) === want && q.p[0] - x(0) > rad).map((q) => `M${r1(x(0))} ${r1(q.p[1])}H${r1(q.p[0] - rad)}`).join(""); if (d) s.line(want ? "finding" : "marks", d, `gx-hair gx-s-${want ? "strong" : "soft"}`); }
  s.marks("marks", "soft", seen.filter((q) => !strong(q.c)).map((q) => q.p), rad); s.marks(two ? "groups" : "finding", "strong", seen.filter((q) => strong(q.c)).map((q) => q.p), rad * 1.12, { halo: true });
  if (F.side) { upright(s, "ground", x(0), F.top, foot, "gx-axis"); for (const v of marks.slice(1)) upright(s, "ground", x(v), F.top, foot, "gx-grid"); }
  else s.line("ground", seen.map((q) => `M${r1(x(0))} ${r1(q.p[1] - 7)}V${r1(q.p[1] + 7)}`).join(""), "gx-axis");
  for (const v of F.limits) upright(s, "guides", v, F.top, foot, "gx-guide");
  s.h = Math.max(s.h, footAxis(s, x, marks.map((v) => ({ v, text: text(v) })), foot, F.left, F.right, "", { gap: 0 }) + 4); if (end < 100 && s.words) s.said.push(`The scale ends at ${text(end)}`);
  s.hits = { x: seen.map((q) => q.p[0]), y: seen.map((q) => q.p[1]), shade: seen.map((q) => (strong(q.c) ? "strong" : "soft")), steps: walk(seen.length, (j) => hot(seen[j]!.c.x)),
    read: (k) => { const c = seen[k]!.c; return { title: few(c) ? count(c) : `${rate(c)}, ${count(c)}`, rows: [{ shade: strong(c) ? "strong" : "soft", text: name(c.x) + (by?.levels ? `, ${by.levels[c.k]}` : "") }] }; } };
}

/** A small whole drawn one by one: each case is a dot, filled if it counts and open if not. */
function singly(s: Scene, g: Graph, o: Parts) {
  const r = g.r, { cells, kinds, hot, name } = o, by = g.col(r.by), tag = s.tag, phone = s.phone, big = phone ? 25 : 30, words = `${r.title} ${r.note ?? ""}`, mark = g.fact(r.mark);
  // The large figure is the one the words use: "70%" where they give a share, with the count it stands for beside it.
  const rate = r.stated.find((q) => words.includes(`{${q.id}}`) && q.unit === "%" && cells.some((c) => Math.abs((100 * c.a) / c.b - q.value) < 0.51 && number((100 * c.a) / c.b, (q.text.split(".")[1] ?? "").replace(/\D/g, "").length) === q.text.replace(/\s*%$/, "")));
  const told = [mark, ...(mark?.parts ?? []).map((id) => g.fact(id)), ...r.facts.filter((f) => words.includes(`{${f.id}}`))].find((f) => f?.kind === "share") ?? rate, pc = !!told && cells.every((c) => c.b >= PLOT_LIMITS.shareRows), dp = told?.text.split(".")[1]?.match(/^\d+/)?.[0].length ?? 0;
  const large = (c: Cell) => (pc ? `${number((100 * c.a) / c.b, dp)}%` : number(c.a)), rest = (c: Cell) => (pc ? `${number(c.a)} of ${number(c.b)}` : `of ${number(c.b)}`), whom = (c: Cell) => name(c.x) + (by?.levels ? `, ${g.called(by.levels[c.k]!, r.by)}` : "");
  // Only the rows picked out are printed large, unless there are so few that each is half of the finding.
  const rows = kinds.flatMap((x) => cells.filter((c) => c.x === x).sort((p, q) => p.k - q.k)), loud = (c: Cell) => rows.length < 4 || hot(c.x), size = (c: Cell) => (loud(c) ? big : tag), face = (c: Cell): Weight => (loud(c) ? "f" : "b"), bold = (c: Cell): Weight => (hot(c.x) ? "b" : "r");
  const numW = s.words ? Math.max(...rows.map((c) => s.m(large(c), size(c), face(c)))) : 0, endW = s.words ? numW + Math.max(...rows.map((c) => s.m(rest(c), tag, "r"))) + 6 + 14 + EDGE : 2, most = Math.max(...cells.map((c) => c.b));
  // Names stand beside their dots where that leaves the dots room enough to be counted, and over them where it doesn't.
  const room = s.w * (phone ? 0.32 : 0.36), widest = s.words ? Math.max(...rows.map((c) => s.m(whom(c), tag, bold(c)))) : 0, nameW = Math.min(widest, room) + (phone ? 14 : 24), perOf = (w: number) => (most <= 10 ? most : [10, 15, 20, 25, 30, 40, 50].filter((k) => k <= Math.max(10, w / (phone ? 11.5 : 12.5))).find((k) => Math.ceil(most / k) <= (most <= 30 ? (phone ? 2 : 1) : 4)) ?? Math.max(10, Math.min(50, Math.floor(w / (phone ? 11.5 : 12.5) / 5) * 5)));
  const side = !s.words || !phone || (widest <= room && (s.w - nameW - endW) / Math.min(most, perOf(s.w - nameW - endW)) >= 17), left = side ? (s.words ? nameW : 0) : 0, avail = s.w - left - endW, per = Math.min(most, perOf(avail)), step = Math.min(phone ? 32 : 48, avail / per), dot = Math.min(step * 0.33, 15), numX = left + per * step + 14 + numW;
  let y = s.head; const lines = s.words && o.axis ? wrap(o.axis, s.w - EDGE, tickSize(s), "r", s.m) : []; if (lines.length) { s.write("ground", lines.map((text) => ({ text, size: tickSize(s), tone: "muted" as const })), 0, y); y += lines.length * tickSize(s) * LEAD + (phone ? 10 : 14); }
  const hits = { x: [] as number[], y: [] as number[], shade: [] as Shade[], cell: [] as Cell[], full: [] as boolean[] };
  for (const c of rows) {
    const nm = s.words ? fitRows(s, whom(c), side ? nameW - (phone ? 14 : 24) + 1 : s.w - EDGE, bold(c)) : [], tall = nm.length * tag * LEAD, n = Math.ceil(c.b / per), dots = n * step, high = Math.max(dots, s.words ? size(c) * 1.2 : 0, side ? tall : 0);
    if (!side) { s.write("marks", nm.map((text) => ({ text, weight: bold(c) })), 0, y); y += tall + 7; }
    const mid = y + high / 2; if (side) s.write("marks", nm.map((text) => ({ text, weight: bold(c) })), 0, mid - tall / 2);
    const at = Array.from({ length: c.b }, (_, i): Pt => [left + dot + 1 + (i % per) * step, mid - dots / 2 + step / 2 + Math.floor(i / per) * step]);
    at.forEach(([a, b], i) => { hits.x.push(a); hits.y.push(b); hits.shade.push(i < c.a ? (hot(c.x) ? "strong" : "soft") : "quiet"); hits.cell.push(c); hits.full.push(i < c.a); s.room.hold({ x: a - dot, y: b - dot, w: 2 * dot, h: 2 * dot }, "mark"); });
    s.add("marks", at.slice(c.a).map(([a, b]) => `<circle class="gx-open" cx="${r1(a)}" cy="${r1(b)}" r="${r1(dot - 0.8)}"/>`).join(""));
    s.marks(hot(c.x) ? "finding" : "marks", hot(c.x) ? "strong" : "soft", at.slice(0, c.a), dot);
    const h = size(c), base = mid - h * 0.62; s.write(hot(c.x) ? "finding" : "marks", [{ text: large(c), size: h, weight: face(c) }], numX, base, "end"); s.write("marks", [{ text: rest(c), tone: "muted" }], numX + 6, base + h * 0.97 - tag * 0.97);
    y += high + (phone ? 12 : 14);
    if (o.stands === c && o.note && s.words) { const from = Math.max(0, c.a - 1); y = stand(s, o.note, at[from]!, { x: left, w: s.w - EDGE - left }, 0, dot, [], mid + dots / 2 - step / 2, Math.floor(from / per) === n - 1) + (phone ? 14 : 16); }
  }
  s.h = y - (phone ? 6 : 6);
  s.hits = { x: hits.x, y: hits.y, shade: hits.shade, steps: rows.map((c) => hits.cell.findIndex((q, k) => q === c && hits.full[k] === c.a > 0)).filter((k) => k >= 0),
    read: (k) => { const c = hits.cell[k]!; return { title: `${number(c.a)} of ${number(c.b)}`, rows: [{ text: whom(c) }, { shade: hits.shade[k]!, text: hits.full[k] ? short(g.name(r.y[0])) : "Not this one" }] }; } };
}

/** Many groups in order (weeks, years): the shares run across, two series joined at each step. */
function across(s: Scene, g: Graph, cells: { x: number; k: number; a: number; b: number; i: number }[]) {
  const r = g.r, xc = g.col(r.x)!, by = g.col(r.by), z = tickSize(s), show = xc.type === "date" ? dateShow(xc.v!) : null;
  const share = (c: { a: number; b: number }) => (100 * c.a) / c.b, names = by?.levels?.map((n) => g.called(n)) ?? [""], xs = cells.map((c) => c.x), lo = Math.min(...xs), hi = Math.max(...xs);
  const low = Math.min(...cells.map(share)), from = low < 35 ? 0 : Math.min(80, 20 * Math.floor((low - 4) / 20));
  if (from) s.said.push(`The upright scale starts at ${from}%`);
  const yt = ticks(from, 100, 4).map((t) => ({ v: t.v, text: `${t.text}%` })), left = leftRoom(s, yt), steps = (r.steps ?? []).map((id) => g.fact(id)).filter((f) => !!f);
  const right = s.w - 6, title = r.names.share ?? `${short(g.name(r.y[0]))}, share of ${short(g.name(r.y[1])).toLowerCase()}`;
  const top = nameRoom(s, title) + s.head, high = s.tall ? s.tall - top - (s.words ? 52 : 6) : s.phone ? 250 : 310, foot = top + high;
  const pad = (hi - lo) / kindsOf(xs) * 0.6, x = scale(lo - pad, hi + pad, left, right), y = scale(from, 100, foot, top);
  leftAxis(s, y, yt, left, right, title, 0, { grid: true }); frame(s, left, top, right, foot);
  const end = footAxis(s, x, show ? dateTicks(lo, hi, s.phone ? 5 : 8, show) : ticks(lo, hi, s.phone ? 5 : 8, true).filter((t) => t.v >= lo), foot, left, right, g.title(r.x!));
  // Of two series one is dark. One series is dark where the finding is: all of it, or the stretch or the step that is marked.
  const picked = g.picked(), L = g.leads(), dark = (c: { k: number; i: number }) => (names.length > 1 ? (L ? L.includes(c.k) : c.k === names.length - 1) : picked ? !!picked[c.i] : !steps.length && r.strong !== ""), main = mainStep(g, steps);
  const rad = radius(cells.length, s.look.dot, s.phone) * 1.1, at = cells.map((c): [number, number] => [x(c.x), y(share(c))]);
  if (names.length === 2) { const d: string[] = []; for (const v of new Set(xs)) { const p = cells.filter((c) => c.x === v); if (p.length === 2) { const a = y(share(p[0])), b = y(share(p[1])); for (let q = Math.min(a, b); q < Math.max(a, b); q += 8) s.room.dot(x(v), q); } if (p.length === 2) d.push(`M${r1(x(v))} ${r1(y(share(p[0])))}V${r1(y(share(p[1])))}`); } s.line("groups", d.join(""), "gx-hair gx-s-soft"); }
  at.forEach(([a, b], i) => { s.room.dot(a, b, 3); if (cells.length < 80) s.room.hold({ x: a - rad, y: b - rad, w: 2 * rad, h: 2 * rad }, "mark"); void i; });
  s.marks("marks", "soft", at.filter((_, i) => !dark(cells[i]!)), rad);
  s.marks("groups", "strong", at.filter((_, i) => dark(cells[i]!)), rad * 1.1, { halo: true });
  const all = { x: left + 2, y: s.words ? z * 1.24 + 4 : 0, w: right - left - 2, h: foot - z * 1.24 - 8 };
  if (r.guide?.kind === "level" && r.guide.axis === "x") moment(s, x(g.value(r.guide.at)!.value), top - s.head, foot, r.guide.name ?? g.value(r.guide.at)!.text, all);
  const label = levels(s, g, steps, x, y, [lo - pad * 0.7, hi + pad * 0.7], all, undefined, main);
  const noted = g.noted()?.rows ?? [], hot = cells.map((_, i) => i).filter((i) => (noted.length ? noted.includes(cells[i].i) : picked?.[cells[i].i])), note = main >= 0 ? null : g.note();
  if (note) { const c = heart((hot.length ? hot : cells.map((_, i) => i)).map((i) => at[i])); const max = s.phone ? 130 : 190; s.callout("finding", [s.noteLines(note, max), s.noteLines(note, max * 1.5)], { x: c[0], y: c[1], r: rad + 2 }, all, { must: true, far: 330 }); }
  label();
  // Each series is named by its own marks, or by one mark of its own under the graph where the plot has no room for its name.
  const unnamed: [Shade, string][] = [];
  if (s.words && names.length > 1) names.forEach((n, k) => { const pts = at.filter((_, i) => cells[i].k === k), v = s.named(n), spot = pts.map((p) => ({ p, b: s.room.place([s.size(v[0])], { x: p[0], y: p[1], r: rad }, all, { near: 6, far: 200, line: true, clean: true }) })).filter((q) => q.b).sort((a, b) => a.b!.long - b.b!.long)[0]?.p ?? pts[0]; if (spot && !s.callout("groups", v, { x: spot[0], y: spot[1], r: rad }, all, { far: 200, near: 6, must: !s.last, loose: true }) && s.last) unnamed.push([dark({ k, i: -1 }) ? "strong" : "soft", n]); });
  s.h = end + 2; if (unnamed.length) s.h = keyed(s, unnamed, undefined, s.h + 12, 4.5) + 2;
  s.hits = { x: at.map((p) => p[0]), y: at.map((p) => p[1]), shade: cells.map((c) => (dark(c) ? "strong" : "soft")), steps: order(cells.map((_, i) => i), hot.length ? hot : cells.map((_, i) => i), xs, cells.map(share)),
    read: (k) => { const c = cells[k]; return { title: `${number(share(c), 0)}%`, rows: [{ text: `${number(c.a)} of ${number(c.b)}` }, { text: xc.type === "date" ? cell(xc, c.i) : `${short(g.name(r.x))} ${number(c.x)}` }, ...(by ? [{ shade: (dark(c) ? "strong" : "soft") as Shade, text: by.levels![c.k] }] : [])] }; } };
}
const kindsOf = (v: number[]) => Math.max(1, new Set(v).size - 1);

/** Which of the level lines the finding is: the marked number, or the stretch its note stands by. None when the note brings another number of its own. */
export function mainStep(g: Graph, facts: readonly Fact[]): number {
  const note = g.note(), noted = g.noted()?.rows, same = (f: Fact) => { const m = f.where ? match(g.data, f.where) : null; return !!m && m.filter(Boolean).length === noted!.length && noted!.every((i) => m[i]); }, digits = (t: string) => t.replace(/[^\d.,\u2212-]/g, "");
  const k = noted ? facts.findIndex(same) : facts.findIndex((f) => f.id === g.r.mark); return k >= 0 && (!note?.big || digits(note.big) === digits(facts[k]!.text)) ? k : -1;
}

/**
 * Level lines: each fact's value drawn over the stretch of rows it describes, and printed on it.
 * The lines are drawn at once; the words come when the returned function is called, after the note.
 * Where rows in between don't belong to it, the line breaks, so it never covers what it leaves out.
 * The one that is the finding (`main`) has the large number, and the note's words under it.
 */
export function levels(s: Scene, g: Graph, facts: Fact[], x: (v: number) => number, y: (v: number) => number, span: [number, number], all: { x: number; y: number; w: number; h: number }, margin?: number, main = -1): () => void {
  const X = g.val(g.r.x!), every = [...new Set(X.filter((v): v is number => v !== null))].sort((a, b) => a - b), half = every.length > 1 ? 0.42 * Math.min(...every.slice(1).map((v, i) => v - every[i])) : 0;
  const done: { text: string; name: string; main: boolean; pts: [number, number][]; boxes: (typeof all)[] }[] = [], several = g.r.y.length > 1 && new Set(facts.map((f) => f.cols?.[0])).size > 1;
  for (const [j, f] of facts.entries()) {
    const m = f.where ? match(g.data, f.where) : null, on = new Set(X.filter((v, i) => v !== null && (!m || m[i]))), runs: [number, number][] = [];
    every.forEach((v, i) => { if (!on.has(v)) return; if (i && on.has(every[i - 1])) runs[runs.length - 1][1] = v; else runs.push([v, v]); });
    if (!runs.length) continue;
    const ends = runs.map(([p, q]): [number, number] => [x(Math.max(span[0], p - half)), x(Math.min(span[1], q + half))]), d = ends.map(([p, q]) => `M${r1(p)} ${r1(y(f.value))}H${r1(q)}`).join("");
    s.line("guides", d, "gx-level-back"); s.line("guides", d, "gx-level");
    const pts = ends.flatMap(([p, q]) => seg([p, y(f.value)], [q, y(f.value)], Math.max(4, Math.round((q - p) / 9))));
    for (const [p, w] of pts) s.room.hold({ x: p - 4, y: w - 1.5, w: 8, h: 3 }, "line");
    // Its words stay over its own stretch, so nobody reads them against the wrong part.
    const boxes = [...ends].sort((a, b) => b[1] - b[0] - (a[1] - a[0])).filter(([p, q]) => q - p > 50).map(([p, q]) => ({ ...all, x: Math.max(all.x, p), w: Math.min(all.x + all.w, q) - Math.max(all.x, p) }));
    done.push({ text: f.text, name: several && f.cols ? short(g.name(f.cols[0])) : "", main: j === main, pts, boxes: [...(boxes.length ? boxes : [all]), all] });
  }
  const label = () => {
    if (margin && s.words) {
      // One line per measure: each is named where it ends, in the margin kept for it, pushed apart if they are close.
      const e = done.map((q) => { const lines: Line[] = [{ text: q.text, size: s.phone ? 17 : 22, weight: "f" }, ...wrap(q.name, s.phone ? 74 : 110, s.tag, "b", s.m).map((text) => ({ text, weight: "b" as const }))]; return { lines, h: s.size(lines).h, y: q.pts[0][1] - (s.phone ? 17 : 22) * 0.62 }; }).sort((a, b) => a.y - b.y);
      for (let i = 1; i < e.length; i++) { const over = e[i - 1].y + e[i - 1].h + 6 - e[i].y; if (over > 0) { e[i - 1].y -= over * 0.6; e[i].y += over * 0.4; } }
      for (const q of e) s.write("guides", q.lines, margin, q.y); return;
    }
    const n = main >= 0 ? g.note() : null, words = n ? [n.text, n.chance].filter(Boolean).join(". ") : "";
    for (const q of [...done].sort((a, b) => Number(b.main) - Number(a.main))) {
      const big = q.main ? BIG(s) : s.phone ? 16 : 18, num: Line = { text: q.main && n?.big ? n.big : q.text, size: big, weight: "f" }, said1 = q.main ? lighter(words, q.text) : "", more = (max: number): Line[] => (said1 ? wrap(said1, max, s.tag, "r", s.m).map((text) => ({ text })) : []), base: Line[] = [num, ...(q.name ? [{ text: q.name, weight: "b" as const }] : [])];
      const forms = said1 ? [s.phone ? 130 : 190, s.phone ? 180 : 280, s.phone ? 96 : 130].map((m) => [...base, ...more(m)]) : [base], layer = q.main ? "finding" as const : "guides" as const, mid = q.pts[Math.floor(q.pts.length / 2)];
      if (!s.words) continue;
      // On the line where it is clear of every mark, or off the marks with a hairline to it.
      const put = q.boxes.slice(0, -1).some((box) => {
        const own = q.pts.filter(([a]) => a >= box.x - 1 && a <= box.x + box.w + 1);
        if (forms.some((lines) => s.along(layer, lines, own, box, { gap: 5, clean: true }))) return true;
        const spots = own.filter((_, i) => i % 3 === 0).map((p) => ({ p, b: s.room.place(forms.map((l) => s.size(l)), { x: p[0], y: p[1], r: 2 }, box, { near: 8, far: 200, line: true, clean: true }) })).filter((k) => k.b);
        if (!spots.length) return false;
        const best = spots.reduce((a, b) => (b.b!.long < a.b!.long ? b : a)).p;
        return !!s.callout(layer, forms, { x: best[0], y: best[1], r: 2 }, box, { near: 8, far: 200 });
      });
      if (!put && !s.last) { s.want = 20; s.asks++; continue; }
      if (put) continue;
      // With no clear place even then, the number keeps its line and the words go under the graph.
      if (!forms.some((lines) => s.along(layer, lines, q.pts, q.boxes[0])) && !s.callout(layer, forms, { x: mid[0], y: mid[1], r: 2 }, all, { near: 8, far: 200 })) { if (!s.along(layer, base, q.pts, q.boxes[0])) s.callout(layer, [base], { x: mid[0], y: mid[1], r: 2 }, all, { near: 8, far: 200, must: true }); if (said1) s.below.push(said1); }
    }
  };
  const kinds = new Set(facts.map((f) => f.kind));
  if (done.length && kinds.size === 1) { const k = [...kinds][0], w = k === "mean" ? "average" : k === "median" ? "median" : k === "share" ? "share" : ""; if (w) s.said.push(several ? `Thick lines are the ${w}s` : done.length > 1 ? `Thick lines show the ${w} of each part` : `The thick line is the ${w}`); }
  return label;
}

/** A moment marked across the whole plot, named at its head. */
export function moment(s: Scene, px: number, top: number, foot: number, text: string, all: { x: number; y: number; w: number; h: number }) {
  s.line("guides", `M${r1(px)} ${r1(top)}V${r1(foot)}`, "gx-guide");
  for (const [a, b] of seg([px, top], [px, foot], 60)) s.room.hold({ x: a - 1, y: b - 2, w: 2, h: 5 }, "line");
  s.callout("guides", [[{ text }], wrap(text, 96, s.tag, "r", s.m).map((t) => ({ text: t }))], { x: px, y: top + 10, r: 2 }, { ...all, y: Math.min(all.y, top) }, { line: false, near: 4, far: 80, prefer: [-1, 0], must: true, say: `The upright line is ${/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text}` });
}
