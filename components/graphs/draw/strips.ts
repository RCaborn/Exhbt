import { BIG, cap, EDGE, fitRows, flag, flank, fronted, held, lighter, noteLine, under, upright } from "./kit";
import { besideCount } from "./look";
import { pile, r1, radius } from "./marks";
import { folded, inTitle, stepsOf } from "./order";
import type { Box } from "./place";
import { footAxis, heart, order, tickSize } from "./plane";
import { dateTicks, endTicks, logTicks, mean, median, nice, ownEnds, scale, ticks, undated, startsAt } from "./scale";
import { LEAD, type Graph, type Line, type Note, type Scene, type Shade } from "./scene";
import type { Both } from "./tells";
import { cell, dateShow, howOf, lettered, lineIs, number, own as ownName, reads, twoTimes, unit, wrap } from "./text";

const short = (s: string) => s.replace(/,(?!\d).*$/, "");
const places2 = (t: string) => /\.(\d+)/.exec(t)?.[1].length ?? 0;
type Row = { name: string; /** Which value of the group column it is. */ k: number; is: number[]; count: string };
/** A title about how far things moved: the change itself is then what the picture has to show. */
const near1 = (v: number, dp: number) => Number((v + Math.sign(v) * 1e-9).toFixed(dp));
const TOLD =
  /(?:\b(?:by|gain(?:ed|s)?|los[et]s?|fell|rose|grew|dropped|climbed|added|up|down|cut|difference|gap|change|increase|decrease|drop|rise|fall)(?: (?:of|by|about|around|roughly|nearly|almost|just|over|an?|average))* [\u00a3$\u20ac]?)(\d[\d,]*(?:\.\d+)?)|[\u00a3$\u20ac]?(\d[\d,]*(?:\.\d+)?)(?: ?[a-z\u00b0%]+)? (?:points?|more|less|fewer|extra|[a-z]{2,}er)\b/gi;
/** Words that give a change nearly as large as this one and not the same: how finely they give it where the readings round to theirs, or null where they don't. Nothing where no words speak of it. */
export function changeSaid(words: string, raw: number, dp: number): number | null | undefined {
  let out: number | null | undefined;
  for (const m of words.matchAll(TOLD)) {
    const t = (m[1] ?? m[2])!.replace(/,/g, ""),
      d = (t.split(".")[1] ?? "").length,
      x = Number(t);
    if (Math.abs(x - raw) > 1.5 * 10 ** -Math.min(d, dp) || near1(near1(raw, dp), Math.min(d, dp)) === x) continue;
    if (near1(raw, d) !== x) return null;
    out = d;
  }
  return out;
}
const MOVED =
  /\b(?:rose|risen|ris(?:e|es|ing)|fell|fall(?:s|en|ing)?|grew|grow(?:s|n|th|ing)?|gain(?:s|ed|ing)?|los[st]|loses?|losing|drop(?:s|ped|ping)?|climb\w*|jump\w*|increas\w*|decreas\w*|declin\w*|improv\w*|reduc\w*|chang\w*|cut|shrank|shrunk|doubled?|halved?|as much as|(?:more|less) than|up|down)\b/i;

/** `marks`, `nothing` with one measure, `tail` and `dated`: every row as a mark along one scale, a line of marks per group. */
export function strips(s: Scene, g: Graph) {
  const r = g.r,
    dated = r.form === "dated",
    tail = r.form === "tail",
    vn = dated ? r.x! : r.y[0],
    vc = g.col(vn)!,
    V = g.val(vn),
    by = g.col(r.by),
    log = !!r.log?.length;
  /** A tile gives the height as well as the width. Its heading says what was found, so only the marks, their names and the scale are drawn, and they share that height. */
  const tile = s.words && !!s.tall && !dated,
    says = s.words && !tile;
  const rows: number[] = [];
  for (let i = 0; i < g.n; i++) if (V[i] !== null && (!by || by.v![i] !== null)) rows.push(i);
  if (dated && s.phone && s.words && !by && rows.length <= 14 && g.label(rows[0])) return listed(s, g, rows, V);
  const vs = rows.map((i) => V[i]!),
    z = tickSize(s),
    of1 = (i: number) => by?.v?.[i] ?? -1;
  const mark = g.fact(r.mark),
    picked = g.picked(),
    group = by ? g.group(mark?.where) : null,
    gap2 = mark?.kind === "diff" && !mark.parts && !mark.where && by?.levels?.length === 2 && mark.cols[1] === by.name,
    diff = (mark?.parts?.length === 2 || gap2) && by?.levels && (!picked || r.form === "nothing");
  // A difference picks out the two groups it compares, the second of them strong.
  const pair = gap2 ? [0, 1] : diff ? mark!.parts!.map((id) => g.group(g.fact(id)?.where)) : [],
    last = pair.length === 2 && pair[1] !== null && pair[0] !== null ? pair[1] : (by?.levels?.length ?? 1) - 1;
  // Two alike among others: both of them are the finding.
  const alike = r.form === "nothing" && !!by?.levels && by.levels.length > 2 && pair.length === 2 && !pair.includes(null);
  // Who is dark: the one or two the recipe names, or else whoever the marked number is about. A slice inside one group is dark by itself.
  const chosen = by ? null : g.chosen(),
    part = !!picked && group !== null && r.form !== "nothing" && rows.some((i) => of1(i) === group && !picked[i]),
    leads = by && !dated && !tail && !(picked && r.form !== "nothing" && group === null) ? g.leads() : null;
  // Two towns, each before and after, stay side by side: before in the light shade, after in the dark one.
  const here = by?.levels ? by.levels.flatMap((_, k) => (rows.some((i) => by.v![i] === k) ? [k] : [])) : [],
    fold = r.form !== "marks" || log ? null : folded(here.map((k) => g.called(by!.levels![k]!))),
    m2 = fold?.parts.length ?? 1,
    twos = m2 === 2 && !part && (!picked || group !== null),
    // Chalk and no chalk are two sorts: the group the recipe names is dark, or else, in each pair, the sort the title names, or the second of them.
    calls = fold && twos && !fold.turn && !leads?.length ? inTitle(g, fold.parts) : [],
    after2 = calls.length === 1 ? calls[0]! : 1,
    late = new Set(fold && twos && (fold.turn || !leads?.length) ? fold.at.flatMap((q, j) => (j % 2 === after2 ? [here[q]!] : [])) : []);
  const strong = (i: number): boolean => {
    if (late.size) return late.has(of1(i));
    if (chosen) return chosen.has(i);
    if (leads) return part && of1(i) === group ? !!picked![i] && (!leads.length || leads.includes(group!)) : leads.includes(of1(i));
    if (alike) return pair.includes(of1(i));
    if (picked) return !!picked[i];
    return (
      !!by && !dated && !tail && (group !== null ? of1(i) === group : (!!diff || (r.form === "nothing" && by.levels!.length < 3)) && of1(i) === last)
    );
  };
  const cut95 = tail && !picked ? [...vs].sort((a, b) => a - b)[Math.floor(vs.length * 0.95)] : Infinity;
  const hot = (i: number) => strong(i) || V[i]! > cut95;

  const sets: Row[] = by?.levels
    ? by.levels.map((name, k) => ({ name, k, is: rows.filter((i) => by.v![i] === k), count: "" })).filter((q) => q.is.length)
    : [{ name: "", k: -1, is: rows, count: "" }];
  const useMean = r.centre ? r.centre === "mean" : r.facts.some((f) => f.kind === "mean"),
    centre = useMean ? mean : median;
  // Things stand in the order of what the finding compares, unless the source has them so already. Steps of one scale keep their own order, and so do two groups: the usual one, then the other.
  if (fold) {
    const to = fold.at.map((q) => sets[q]!);
    sets.splice(0, sets.length, ...to);
  } else if (sets.length > 2 && !dated && !tail && !stepsOf(sets.map((q) => q.name))) {
    const at = new Map(sets.map((q) => [q.k, centre(g.every(vn, q.k))])),
      v = sets.map((q) => at.get(q.k)!);
    if (!v.every((a, i) => !i || a >= v[i - 1]!)) sets.sort((p, q) => (g.r.flip ? -1 : 1) * (at.get(q.k)! - at.get(p.k)!) || p.k - q.k);
  }
  const rowOf = (k: number | null | undefined) => (k === null || k === undefined ? -1 : sets.findIndex((q) => q.k === k));
  // A count is worth its ink only when the marks are too many to count at a glance.
  const own = sets.map((q) => g.every(vn, by?.levels ? q.k : null));
  for (const [k, q] of sets.entries()) q.count = own.some((o) => o.length > 12) ? number(own[k]!.length) : "";
  if (fold) for (const [k, q] of sets.entries()) if (fold.things[Math.floor(k / m2)]!.includes(`(${q.count})`)) q.count = "";
  const shown = new Map(sets.map((q, k) => [q, fold ? cap(fold.parts[k % m2]!) : g.called(q.name)])),
    bolder = (q: Row): "b" | "r" => (fold ? "r" : sets.length < 3 || !leads?.length || leads.includes(q.k) ? "b" : "r");
  // The first count says what is counted: "31 dots", and 30 under it.
  const countW = Math.max(...sets.map((q) => s.m(q.count, z, "r"))),
    counted = besideCount(s.look),
    wordy = says && !!counted && !dated && !tail && sets.length > 1 && !!sets[0]?.count;
  if (wordy) sets[0]!.count += ` ${counted}`;
  const nameW1 =
    Math.min(
      170,
      Math.max(
        ...sets.map((q) => s.m(shown.get(q)!, s.tag, bolder(q)) + (wordy && q === sets[0] ? s.m(q.count, z, "r") - countW : 0)),
        ...(fold?.things ?? []).map((t) => s.m(t, s.tag, "b") - countW),
      ),
    ) +
    countW +
    26;
  // On a phone's page a name stands over its row. A tile that is wider than it is tall has no height to spare for that, so there it stands beside.
  const side =
      sets.length > 1 &&
      s.words &&
      (!s.phone || (!tile && !fold && nameW1 < s.w * 0.2) || (tile && s.tall! < s.w * 0.75 && (nameW1 < s.w * 0.42 || s.tall! < 260))),
    nameW = side ? Math.min(nameW1, tile ? s.w * (sets.length > 4 ? 0.47 : 0.4) : nameW1) : 0;

  let lo = Math.min(...vs),
    hi = Math.max(...vs);
  const nx = s.phone ? 5 : 8,
    show = dated || vc.type === "date" ? dateShow(vc.v!) : null,
    pct = vc.unit === "%";
  // A rating is drawn on its whole scale, 1 to 7, and on nothing outside it.
  const rated = !show && !log && !r.flip && !/ minus /.test(vn) ? ownEnds(g.title(vn), [...vs, ...g.lines()]) : null;
  if (show) {
    const p = (hi - lo) * 0.015 || 1;
    lo -= p;
    hi += p;
  } else if (rated) [lo, hi] = rated;
  else if (log) {
    lo *= 0.9;
    hi *= 1.12;
  } else if (r.form === "nothing" && pct) {
    [lo] = nice(lo < 35 ? 0 : lo, hi, nx);
    hi = Math.max(hi, 100);
  } else {
    for (const v of g.lines()) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    } // A graph of changes shows where no change is, unless that is far off.
    if (/ minus /.test(vn)) {
      if (hi < 0 && -hi < hi - lo) hi = 0;
      if (lo > 0 && lo < hi - lo) lo = 0;
    }
    [lo, hi] = nice(lo > 0 && lo < hi * 0.35 ? 0 : lo, hi, nx);
  }
  if (!show && !log && !rated && lo > 0) s.said.push(startsAt(lo, ticks(lo, hi, nx), (t) => unit(t, vc.unit)));
  if (log) s.said.push("The scale is logarithmic");
  const edge = s.phone ? 8 : 12,
    left = side ? nameW : edge,
    right = s.w - edge,
    x = scale(lo, hi, left, right, log);

  const up = dated || tail,
    roomy = ((up ? 250 : 74) / Math.sqrt(sets.length)) * (s.phone ? (tail ? 0.96 : 0.8) : 1);
  let rad = radius(rows.length, s.look.dot, s.phone),
    d = 2 * rad + (rows.length < 700 ? 1.4 : rows.length > 900 ? 1 : 0.6);
  // Thousands of marks take the size at which the tallest pile still shows each one apart.
  if (up && rows.length > 900) {
    for (d = Math.min(d, 3.4); d > 1.7; d -= 0.1) {
      const n = new Map<number, number>();
      for (const q of sets)
        for (const i of q.is) {
          const k = Math.floor(x(V[i]!) / d) + sets.indexOf(q) * 1e5;
          n.set(k, (n.get(k) ?? 0) + 1);
        }
      if (Math.max(...n.values()) * d <= roomy) break;
    }
    rad = Math.max(0.6, (d - 0.75) / 2);
  }
  let bold = rad * (tail || dated ? 1.15 : 1.12);
  const piled = () =>
      sets.map((q) =>
        pile(
          q.is.map((i) => x(V[i]!)),
          d,
          roomy,
          up,
        ),
      ),
    reached = () => piles.map((p) => Math.max(rad + 2, ...p.map(Math.abs)) + rad);
  let piles = piled(),
    reach = reached();
  const mid = r.form !== "dated" && r.form !== "tail" && sets.length <= 8;

  // A gap, a ratio or a percentage is made of two values, so those two are marked and printed, and nothing else is.
  const two = (mark?.parts?.length === 2 ? mark.parts.map((id) => g.fact(id)) : []).filter((f) => !!f),
    slow = (two[0] ?? mark)?.kind === "p95";
  const of = (f: { where?: string }) => (by ? rowOf(g.group(f.where)) : 0);
  const ends = two.length === 2 && by && two.every((f) => of(f!) >= 0) ? sets.map((_, k) => two.find((f) => of(f!) === k)) : null;
  // The middles read alike: a fact prints as the student wrote it, and the rest take the same decimals. A tick stands at the number over it, also where that is a rate over everything and not the average of the marks.
  const kind = slow ? "p95" : useMean ? "mean" : "median",
    known = sets.map(
      (q, k) => ends?.[k] ?? r.facts.find((q2) => q2.kind === kind && q2.cols[0] === vn && (by ? g.group(q2.where) === q.k : !q2.where)),
    );
  const pooled = (k: number) => {
      const f = known[k],
        v = centre(own[k]!);
      return !!f && v !== undefined && Math.abs(f.value - v) > 0.6 * 10 ** -places2(f.text);
    },
    middles = sets.map((_, k) => (slow || ends?.[k] || pooled(k) ? known[k]?.value : centre(own[k]!))),
    have = middles.filter((v): v is number => v !== undefined),
    told = known.map((f) => f?.text),
    whole =
      Math.max(...have.map(Math.abs)) >= 100
        ? 0
        : Math.max(0, ...told.map((t) => (t ? places2(t) : 0)), told.some(Boolean) ? 0 : reads(have, vc.dp ?? 0));
  // Beside two rows or more the scale names the unit once.
  const bare = sets.length > 1 && lettered(vc.unit) ? new RegExp(`\\s?${vc.unit!.replace(/[^\w]/g, "\\$&")}$`) : /$^/;
  const printed = middles.map((v, k) =>
    v === undefined || tile || (ends && !ends[k])
      ? ""
      : (told[k] && places2(told[k]!) === whole ? told[k]! : unit(number(v, whole), vc.unit)).replace(bare, ""),
  );

  // How far each pair moved, worked out from the readings and rounded once. Where the words give another figure for it, theirs if the readings bear it out, and else none. Only where the title speaks of it and the two are an earlier and a later one.
  const moves = sets.map((_, k) => {
      if (
        !twos ||
        !fold?.turn ||
        k % 2 === 0 ||
        !says ||
        !MOVED.test(g.words(r.title)) ||
        !printed[k] ||
        !printed[k - 1] ||
        /:/.test(printed[k]! + printed[k - 1]!)
      )
        return "";
      const raw = middles[k]! - middles[k - 1]!,
        own1 = Math.max(places2(printed[k]!), places2(printed[k - 1]!)),
        told1 = changeSaid([g.words(r.title), g.words(r.note), r.tested ?? "", ...r.stated.map((q) => q.quote)].join(". "), Math.abs(raw), own1);
      if (told1 === null) return "";
      /* "21.8, 23.5, +1.8" looks like a sum gone wrong, so those two averages are printed a place finer: 21.75 and 23.50. */ const apart1 =
          told1 === null || told1 === undefined || told1 === own1
            ? Math.abs(near1(raw, own1) - (near1(middles[k]!, own1) - near1(middles[k - 1]!, own1))) > 1e-6
            : false,
        dp = told1 ?? own1,
        v = near1(raw, dp);
      if (apart1 && v) for (const j of [k - 1, k]) printed[j] = unit(number(middles[j]!, own1 + 1), vc.unit).replace(bare, "");
      return !Number.isFinite(v)
        ? ""
        : v === 0
          ? "no change"
          : `${v > 0 ? "+" : "\u2212"}${vc.unit === "%" ? `${number(Math.abs(v), dp)} points` : unit(number(Math.abs(v), dp), vc.unit)}`;
    }),
    moved = moves.some(Boolean);
  // A change stands past the later average, on the other side of the two, or on the line between them, whichever has the room.
  const beside = (k: number, size: number, weight: "f" | "b") => {
    const w = s.m(moves[k]!, size, weight) + 1,
      a = x(middles[k - 1]!),
      b = x(middles[k]!),
      near = Math.min(a, b),
      far = Math.max(a, b);
    const past = far + 8 + w <= s.w - EDGE ? { x: far + 8, w, to: "start" as const } : null,
      before = near - 8 - w >= (side ? left - 6 : 0) ? { x: near - 8, w, to: "end" as const } : null;
    return (b >= a ? (past ?? before) : (before ?? past)) ?? (far - near >= w + 24 ? { x: (near + far) / 2, w, to: "middle" as const } : null);
  };

  // Answers on a short scale stand one over the other, so an average near one of them would hide a whole column. It opens round them instead, and so do the others beside it.
  const back = 3,
    column = (k: number) => {
      const v = middles[k];
      if (v === undefined) return false;
      const n = new Map<number, number>();
      for (const i of sets[k]!.is) if (Math.abs(x(V[i]!) - x(v)) < bold + back) n.set(V[i]!, (n.get(V[i]!) ?? 0) + 1);
      return Math.max(0, ...n.values()) > 3;
    },
    opened = mid && !up && sets.some((_, k) => column(k)),
    stub = opened ? (tile ? 5 : 9) : 0;

  // Which row the finding's words stand by. A labelled time line has no count to print: the names are the finding.
  const note0 = tile ? null : g.note(),
    names0 = dated && s.words && !by && rows.length <= 14 && !!g.label(rows[0]),
    note: Note | null =
      names0 && note0 && !/^\{/.test(r.note ?? "")
        ? r.note
          ? { text: note0.text, ...(note0.chance ? { chance: note0.chance } : {}) }
          : null
        : note0;
  const noted = tile ? null : g.noted(),
    about = noted ? [...new Set(noted.rows.filter((i) => rows.includes(i)).map(of1))] : [],
    all1 = (k: number, is: readonly number[]) => {
      const q = sets[rowOf(k)];
      return !by || (!!q && q.is.every((i) => is.includes(i)));
    };
  const row0 = !mid
    ? -1
    : noted && about.length
      ? about.length === 1 && all1(about[0]!, noted.rows)
        ? Math.max(0, rowOf(about[0]!))
        : -1
      : diff && !picked
        ? -1
        : group !== null && !part
          ? rowOf(group)
          : picked
            ? -1
            : !by
              ? 0
              : leads?.length === 1
                ? rowOf(leads[0]!)
                : -1;
  const digits = (t = "") => t.replace(/[^\d.,\u2212-]/g, ""),
    same = (k: number) => !!note?.big && !!printed[k] && digits(note.big) === digits(printed[k]!),
    star = row0 >= 0 && printed[row0] && (!note?.big || same(row0)) ? row0 : -1;
  // One number is the large one, or two where the finding is about two rows. A note that brings its own number has it.
  const large = new Set<number>(
    !mid || !says || moved || (note?.big && star < 0) || (r.form === "nothing" && star < 0)
      ? []
      : [...(leads?.length ? leads.map(rowOf) : []), ...(leads?.length ? [] : [star])].filter((k) => k >= 0 && !!printed[k]),
  );
  const said1 = star >= 0 ? [lighter(note?.text ?? "", printed[star]!), note?.chance].filter(Boolean).join(". ") : "",
    big = BIG(s);

  // Rows from the top: a name, a printed middle, then the marks.
  const line = s.words ? s.tag * LEAD : 0,
    over = (k: number) =>
      Math.max(line, large.has(k) ? big * LEAD : 0, k === star && said1 && s.m(said1, s.tag, "r") > (right - left) * 0.5 ? 2 * line : 0);
  // A short list of named moments has every name written, stepped up in lanes so none can touch.
  const lanes = names0
      ? stagger(
          rows.map((i) => ({ i, x: x(V[i]!), w: Math.max(s.m(g.label(i), s.tag, hot(i) ? "b" : "r"), s.m(g.did(i), s.tag, "r")) + 2 })),
          s.w,
        )
      : [],
    named = lanes.length > 0,
    tall = named ? Math.max(...lanes.map((q) => q.lane)) + 1 : 0,
    laneH = s.tag * LEAD + 7,
    /* What an event did stands under its name, so that lane is a line taller. */ laneY = (k: number) =>
      Array.from({ length: Math.max(0, tall - 1 - k) }, (_, j) => tall - 1 - j).reduce(
        (a, q) => a + laneH + (lanes.some((l) => l.lane === q && g.did(l.i)) ? s.tag * LEAD : 0),
        0,
      );
  // Room asked for by the note opens under the row it is about, or above the first.
  const twoRows = diff && !picked && !noted ? pair.map(rowOf).filter((k) => k >= 0) : [];
  const lane =
      !up && sets.length > 1
        ? star >= 0
          ? star
          : twoRows.length === 2
            ? Math.min(...twoRows)
            : noted && about.length
              ? rowOf(about[0]!)
              : group !== null
                ? rowOf(group)
                : -1
        : -1,
    head = lane >= 0 ? 0 : s.head;
  // A line's name stands beside its head: in one row where either side has room for it, or else in more, or over it.
  const lineAt =
      r.guide?.kind === "level" && s.words
        ? g
            .lines()
            .filter((v) => v >= lo && v <= hi)
            .map(x)
            .at(-1)
        : undefined,
    lineSaid = lineAt === undefined ? "" : (show && r.guide!.name) || g.limit() || g.value(r.guide!.at)!.text;
  const hung =
    lineAt !== undefined && (tile || s.m(lineSaid, s.tag, "r") + 10 > Math.max(lineAt, s.w - EDGE - lineAt)) ? flag(s, lineSaid, lineAt) : null;
  const guided =
    (tile || (!side && sets.length > 1) || (s.phone && sets.length === 1)) && s.words && r.guide?.kind === "level"
      ? (hung?.h ?? s.tag * LEAD) + 9
      : 0;
  let y = head + guided + (s.words && note && !dated ? 8 : 2) + (named ? laneY(-1) + 10 : 0);
  // The change is the finding, so it is the large number: of the one pair the plan names, or of them all. It has a band of its own between the two rows it joins.
  // Where the plan names none and the title some of them by name, "Evening queues shrank as Saturday's grew", it is of those.
  const called1 = moved && fold && !leads?.length && fold.things.length > 2 ? inTitle(g, fold.things) : [],
    mainOf = moved && leads?.length ? new Set(leads.map((k) => Math.floor(rowOf(k) / 2))) : called1.length ? new Set(called1) : null,
    wide = (k: number) => !mainOf || mainOf.has(Math.floor(k / 2)),
    ample = sets.every((_, k) => !moves[k] || !wide(k) || !!beside(k, big, "f")),
    moveSize = (k: number) => (wide(k) && ample ? big : s.tag),
    heads = sets.map((_, k) =>
      fold && s.words && k % m2 === 0 ? wrap(cap(fold.things[k / m2]!), side ? nameW - 24 : s.w - EDGE, s.tag, "b", s.m) : [],
    ),
    bands: number[] = sets.map(() => 0);
  const base: number[] = [],
    tops: number[] = [],
    nameOf = sets.map((q) =>
      s.words && q.name
        ? tile && side
          ? fitRows(s, shown.get(q)!, nameW - Math.max(countW, s.m(q.count, z, "r")) - 24, bolder(q), 2)
          : wrap(shown.get(q)!, side ? nameW - Math.max(countW, s.m(q.count, z, "r")) - 24 : s.w - 60, s.tag, bolder(q), s.m)
        : [""],
    );
  if (tile) {
    // What a row needs over and under the line its marks lie on. A name beside them may be taller than they are.
    const nameH = (k: number) => (sets[k]!.name ? nameOf[k]!.length * line : 0),
      headH = (k: number) => heads[k]!.length * line,
      own2 = (k: number) => reach[k]! + stub + 2;
    const over2 = (k: number) => (side ? Math.max(own2(k), headH(k) + nameH(k) / 2) : headH(k) + nameH(k) + (nameH(k) ? 4 : 0) + own2(k)),
      below2 = (k: number) => (side ? Math.max(up ? rad + 2 : own2(k), nameH(k) / 2) : up ? rad + 2 : own2(k));
    const between = (k: number) => (fold && k && k % m2 === 0 ? 8 : 0),
      foot2 = 13 + z * (1.4 + 1.24 * (dated ? 0 : wrap(g.title(vn), side ? right - left : right, z, "r", s.m).length)),
      need = () => y + sets.reduce((a, _, k) => a + over2(k) + below2(k) + between(k), 0) + foot2;
    // The dots are as large as the height lets them be, down to two thirds of their own size, and what is left over stands between the rows.
    const least = Math.max(1.9, d * 0.66);
    while (need() + 4 * (sets.length - 1) > s.tall! && d > least) {
      d *= 0.94;
      rad = Math.max(0.6, (d - (rows.length > 700 ? 0.6 : 1)) / 2);
      bold = rad * (tail ? 1.15 : 1.12);
      piles = piled();
      reach = reached();
    }
    // Thirty readings all but alike make a pile no size of dot brings down far enough. There the dots lie closer, part over part.
    const past = need() + 4 * (sets.length - 1) - s.tall!,
      high1 = 2 * reach.reduce((a, b) => a + b - 2 * rad - 1, 0);
    if (past > 0 && high1 > 0) {
      const k = Math.max(0.25, 1 - past / high1);
      piles = piles.map((p) => p.map((v) => v * k));
      reach = reached();
    }
    const air = sets.length > 1 ? Math.max(3, Math.min(44, (s.tall! - need()) / (sets.length - 1))) : 0;
    sets.forEach((_, k) => {
      if (k) y += air + between(k);
      tops.push(side ? y : y + headH(k) + (headH(k) ? 1 : 0));
      y += over2(k);
      base.push(y);
      y += below2(k);
    });
  } else
    sets.forEach((q, k) => {
      if (fold && k && k % m2 === 0) y += s.phone ? 16 : 14;
      if (moves[k]) {
        bands[k] = y - 4;
        y += moveSize(k) * LEAD - (side ? 2 : 0);
      }
      const above = y;
      y += side
        ? (heads[k]!.length ? heads[k]!.length - 1 + (nameOf[k]!.length - 1) / 2 : 0) * line
        : heads[k]!.length * line + (heads[k]!.length ? 1 : 0);
      const top = side ? above : y;
      // On a phone a name shares its line with the number over the marks, where the two stand clear of each other.
      const wide1 = large.has(k) ? s.m(printed[k]!, big, "f") : s.m(printed[k] || "", s.tag, "b"),
        /* Words about the gap between two rows stand in that gap, so it is left open for them. */ gapSaid =
          !!note && star < 0 && !moved && !(noted && about.length),
        tuck =
          !gapSaid &&
          !side &&
          !!q.name &&
          nameOf[k]!.length === 1 &&
          mid &&
          !!printed[k] &&
          k !== star &&
          k !== lane &&
          middles[k] !== undefined &&
          s.m(nameOf[k]![0]!, s.tag, bolder(q)) + (q.count ? 7 + s.m(q.count, z, "r") : 0) + 34 < x(middles[k]!) - wide1 / 2;
      y += !side && q.name && !tuck ? line * nameOf[k]!.length + 4 : 0;
      y += mid && s.words ? over(k) + (tuck ? 4 : 0) + 9 + stub : up ? 4 : 0;
      base.push(y + reach[k]!);
      tops.push(top);
      y += reach[k]! + (up ? rad + 2 : reach[k]!) + stub + (sets.length > 1 ? (up || mid ? 14 : 18) : 0) + (k === lane ? s.head : 0);
    });
  const foot = y + (up ? 4 : 6),
    ts = show ? dateTicks(lo, hi, nx, show) : log ? logTicks(lo, hi, nx + 1) : rated ? endTicks(rated) : ticks(lo, hi, nx);
  const names = new Map<number, [number, number]>();
  const all = { x: 0, y: 0, w: s.w, h: foot };
  // Thousands of marks stand in straight columns, each within half a mark of its true place.
  const snap = (a: number) => (up && rows.length > 900 ? (Math.floor(a / d) + 0.5) * d : a);
  if (sets.length > 5 && !fold && !dated) s.list = { rows: sets.map((q) => q.is[0]!), all: (i) => sets.find((q) => q.is[0] === i)!.is, dark: strong };
  else if (fold && sets.length > 4 && sets.length % m2 === 0) {
    const things = Array.from({ length: sets.length / m2 }, (_, k) => sets.slice(k * m2, k * m2 + m2).flatMap((q) => q.is));
    s.list = {
      rows: things.map((l) => l[0]!),
      all: (i) => things.find((l) => l[0] === i)!,
      dark: (i) => things.find((l) => l[0] === i)!.some(strong),
    };
  }
  sets.forEach((q, k) =>
    q.is.forEach((i, j) => {
      names.set(i, [snap(x(V[i]!)), base[k]! - piles[k]![j]!]);
    }),
  );
  if (rows.length < 700)
    for (const t of ts) if (t.v >= lo && t.v <= hi && !named) s.line("ground", `M${r1(x(t.v))} ${r1(head + 2)}V${r1(foot)}`, "gx-grid");
  s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
  if (up && sets.length > 1) sets.forEach((_, k) => s.line("ground", `M${r1(left)} ${r1(base[k]! + rad + 1.5)}H${r1(right)}`, "gx-grid"));
  const end = footAxis(s, x, ts, foot, left, right, dated ? undated(lo, hi, ts, show) : g.title(vn), { gap: 0 });

  const at = (i: number) => names.get(i)!,
    H = rows.filter(hot),
    few = H.length <= 60;
  for (const i of rows) {
    const [a, b] = at(i);
    s.room.dot(a, b, hot(i) ? 6 : 1);
    if (few && hot(i)) s.room.hold({ x: a - bold, y: b - bold, w: 2 * bold, h: 2 * bold }, "mark");
  }
  s.marks("marks", "soft", rows.filter((i) => !hot(i)).map(at), rad);
  s.marks(by && !picked && !tail ? "groups" : "finding", "strong", H.map(at), bold, { halo: rows.length < 3000 });

  // A limit on the scale's own edge is the edge, and names that stand over their rows start clear of it.
  const inset = !side && sets.length > 1 && g.lines().some((v) => v >= lo && v <= hi && Math.abs(x(v) - left) < 5) ? left + 9 : 0;
  if (s.words)
    sets.forEach((q, k) => {
      if (heads[k]!.length)
        s.write(
          "groups",
          heads[k]!.map((text) => ({ text, weight: "b" as const })),
          inset,
          side ? tops[k]! : tops[k]! - heads[k]!.length * line - 1,
          "start",
          { halo: true },
        );
      if (!q.name) return;
      const w = bolder(q);
      const lines: Line[] = nameOf[k]!.map((text) => ({ text, weight: w, row: sets.length > 2 && sets.length <= 6 }));
      if (side) {
        const h = s.size(lines).h,
          ty = up ? base[k]! + rad - h + 5 : base[k]! - h / 2,
          b = s.write("groups", lines, 0, ty);
        if (q.count)
          s.write(
            "groups",
            [{ text: q.count, size: z, tone: "muted" }],
            (lines.length > 1 ? s.m(lines[lines.length - 1]!.text, s.tag, w) : b.x + b.w) + 7,
            ty + 1 + (h * (lines.length - 1)) / lines.length,
          );
      } else {
        const b = s.write("groups", lines, inset, tops[k]!, "start", { halo: true });
        if (q.count) s.write("groups", [{ text: q.count, size: z, tone: "muted" }], b.x + b.w + 7, tops[k]! + 1);
      }
    });

  const aims = g
    .lines()
    .filter((v) => v >= lo && v <= hi)
    .map(x);
  // One line across a time line: the ruling, the launch. Its name comes first, so that nothing is written over it.
  if (r.guide?.kind === "level") for (const px of aims) held(s, [px, head + 2], [px, foot], true);
  if (mid && slow)
    s.said.push(sets.length > 1 ? `Each tall tick has 95% of its ${g.many()} to the left` : `The tall tick has 95% of the ${g.many()} to its left`);
  // A tick with a number over it has to say what the number is: one word beside the first of them, or a line under the graph where there is no room for it.
  let what = mid && !slow && says ? printed.findIndex((t, k) => !!t && sets[k]!.is.length > 1) : -1;
  const kindly = useMean ? "average" : "median";
  // Each group's middle: an ink tick that opens round the marks, with its value printed over it.
  const spots: Box[] = [],
    over1: { k: number; b: Box; own: Box; size: number }[] = [];
  let number1: Box | undefined;
  if (mid)
    sets.forEach((q, k) => {
      const v = middles[k];
      if (v === undefined || (q.is.length === 1 && !printed[k])) return;
      const text = large.has(k) && same(k) ? note!.big! : printed[k]!,
        px = x(v),
        h = opened ? reach[k]! + 2 + stub : tile ? reach[k]! + 3 : text ? reach[k]! + 5 : reach[k]! * 0.6 + 3,
        size = large.has(k) ? big : s.tag,
        weight = large.has(k) ? ("f" as const) : ("b" as const);
      // It lies behind its own readings and stands clear of them at both ends, whichever step of the drawing they come with.
      const tick = opened
          ? `M${r1(px)} ${r1(base[k]! - h)}v${stub}M${r1(px)} ${r1(base[k]! + h)}v${-stub}`
          : `M${r1(px)} ${r1(base[k]! - h)}V${r1(base[k]! + h - (q.is.length > 1 ? 0 : 3))}`,
        layer = !(by && !picked && !tail) && q.is.some(hot) ? ("finding>guides" as const) : ("guides" as const);
      s.behind(layer, tick, `gx-mean${text || tile ? "" : " gx-faded"}`);
      s.room.line([px, base[k]! - h], [px, base[k]! + h - 3], opened ? 5 : 1);
      if (!text) return;
      const w = s.m(text, size, weight) + 1;
      // A printed middle steps aside for the guide, so no line runs through a number.
      const aim = aims.find((q) => Math.abs(px - q) < w / 2 + 5),
        near = aim !== undefined ? (px >= aim ? aim + 6 + w / 2 : aim - 6 - w / 2) : px;
      const b = s.write(
        large.has(k) ? "finding" : "guides",
        [{ text, size, weight }],
        Math.max(w / 2, Math.min(s.w - EDGE - w / 2, near)),
        base[k]! - h - size * LEAD - 1,
        "middle",
        { halo: true },
      );
      let own1: Box = b;
      if (k === what) {
        const m = flank(s, b, size, kindly, side ? left - 14 : 0, s.w - EDGE, 1, true);
        if (m) {
          own1 = { x: Math.min(b.x, m.x), y: b.y, w: Math.max(b.x + b.w, m.x + m.w) - Math.min(b.x, m.x), h: b.h };
          what = -2;
        }
      }
      if (k === star) {
        spots.push(own1);
        number1 = b;
      }
      over1.push({ k, b: own1, own: b, size });
    });
  // From one average down, along by as much as it moved, and to the other. The length and the number say the same.
  sets.forEach((_, k) => {
    if (!moves[k]) return;
    const z1 = moveSize(k),
      a = x(middles[k - 1]!),
      b = x(middles[k]!),
      yy = bands[k]! + (z1 * LEAD) / 2,
      from = base[k - 1]! + (opened ? reach[k - 1]! + 2 + stub : reach[k - 1]! + 2),
      on = wide(k) ? "strong" : "soft",
      w1 = z1 === big ? ("f" as const) : ("b" as const),
      w0 = s.m(moves[k]!, z1, w1) + 1,
      put = beside(k, z1, w1) ?? { x: Math.max(w0 / 2, Math.min(s.w - EDGE - w0 / 2, (a + b) / 2)), w: w0, to: "middle" as const },
      gap = put.to === "middle" ? (b >= a ? 1 : -1) * (put.w / 2 + 6) : 0;
    s.line(
      "finding>finding",
      `M${r1(a)} ${r1(from)}V${r1(yy)}${gap ? (Math.abs(b - a) > 2 * Math.abs(gap) ? `H${r1(put.x - gap)}M${r1(put.x + gap)} ${r1(yy)}` : `M${r1(b)} ${r1(yy)}`) : ""}H${r1(b)}v${r1(z1 * 0.42)}`,
      `gx-run gx-s-${on}`,
    );
    s.room.line([Math.min(a, b), yy], [Math.max(a, b), yy], 2);
    s.write("finding", [{ text: moves[k]!, size: z1, weight: w1 }], put.x, yy - z1 * 0.62, put.to, { halo: true });
  });
  if (what >= 0)
    s.said.push(sets.length > 1 ? `${opened ? "Ticks" : "Tall ticks"} are ${kindly}s` : `The ${opened ? "" : "tall "}tick is the ${kindly}`);
  if (hung) s.write("guides", hung.lines, hung.x, head + 2, hung.anchor, { halo: true });
  else if (r.guide?.kind === "level" && s.words && aims.length) {
    const text = (show && r.guide.name) || g.limit() || g.value(r.guide.at)!.text;
    s.callout(
      "guides",
      [[{ text }], wrap(text, guided ? 220 : 110, s.tag, "r", s.m).map((t) => ({ text: t }))],
      { x: aims.at(-1)!, y: head + 12, r: 2 },
      { ...all, y: 2 },
      { line: false, near: 5, far: 60, prefer: [-1, 0], must: true, say: lineIs(text, "upright line") },
    );
  }

  const plot = { x: left, y: 2, w: right - left, h: foot - 4 };
  let after = "";
  // The finding's words stand beside its number, or under its row where a phone has no room beside it.
  if (star >= 0 && spots[0] && said1) {
    const b = spots[0],
      h = reach[star]! + 5;
    if (!flank(s, b, large.has(star) ? big : s.tag, said1, side ? left - 14 : 0, s.w - EDGE, 3, false, number1))
      s.callout(
        "finding",
        [320, 210, 140].map((m) => wrap(said1, Math.min(m, s.w - EDGE), s.tag, "r", s.m).map((text) => ({ text }))),
        { x: x(middles[star]!), y: base[star]! + h - 3, r: 1 },
        { ...plot, x: 0, w: s.w - EDGE },
        {
          must: true,
          far: s.last ? 70 : 24,
          near: 5,
          prefer: [0, 1],
          pad: 4,
          say: fronted(sets[star]!.name ? g.called(sets[star]!.name) : "", said1),
        },
      );
  } else if (note && star < 0 && late.size && !noted) after = noteLine(g, note);
  else if (note && star < 0) {
    const tip = noted && about.length ? undefined : g.tip(rows, vn),
      chosenRows = tip !== undefined ? [tip] : noted && about.length ? noted.rows.filter((i) => rows.includes(i)) : [],
      target = chosenRows.length ? chosenRows : H.length ? H : rows,
      max = s.phone ? 140 : 210;
    if ((!H.length || (diff && !picked)) && !chosenRows.length) {
      // A difference between two middles is shown as the gap itself.
      const at2 = pair.map((q) => rowOf(q)),
        j = at2[0] !== undefined && at2[0] >= 0 && at2[1]! >= 0 ? Math.min(...at2) : 0,
        k = at2[0] !== undefined && at2[0] >= 0 && at2[1]! >= 0 ? Math.max(...at2) : sets.length - 1,
        a = x(middles[j] ?? centre(own[j]!)),
        b = x(middles[k] ?? centre(own[k]!)),
        n = j + 1 < sets.length ? j + 1 : k,
        yy = (base[j]! + reach[j]! + base[n]! - reach[n]!) / 2;
      s.callout(
        "finding",
        [s.noteLines(note, max), s.noteLines(note, max * 1.6)],
        { x: (a + b) / 2, y: yy, r: 2 },
        s.last || n !== j + 1 ? plot : { ...plot, y: base[j]! + 2, h: base[n]! - base[j]! - 4 },
        { must: true, far: s.last ? 330 : 100, line: false, near: 4, pad: 10, say: noteLine(g, note) },
      );
    } else {
      const far = [...target].sort((p, q) => V[q]! - V[p]!).slice(0, Math.max(3, Math.ceil(target.length / 2)));
      // Its line ends on a mark at the edge of the pile that faces the room kept for the words, so it crosses none of the others. With several rows that is the row nearest the words.
      const top1 = lane < 0 ? sets.find((q) => q.is.some((i) => target.includes(i))) : undefined,
        pts = (top1 && target.length > 3 ? target.filter((i) => top1.is.includes(i)) : target).map(at),
        h = heart(pts),
        face = lane >= 0 && s.head ? 1 : -1,
        open = pts.filter((p) => !pts.some((q) => q !== p && Math.abs(q[0] - p[0]) < 2.6 * bold && (q[1] - p[1]) * face > 0.5));
      const c = tail
        ? far.map(at).reduce((p, q) => (q[1] < p[1] - 0.5 ? q : p))
        : target.length > 3 && open.length
          ? open.reduce((p, q) => (Math.abs(q[0] - h[0]) < Math.abs(p[0] - h[0]) ? q : p))
          : h;
      if (target.length <= 3 && !named)
        for (const i of target) {
          const [a, b] = at(i);
          s.ring("finding", a, b, bold + 3.2);
          s.room.hold({ x: a - bold - 4, y: b - bold - 4, w: 2 * bold + 8, h: 2 * bold + 8 }, "mark");
        }
      if (named) after = noteLine(g, note);
      else
        s.tell((m, small) => s.noteLines(note, m, small), max, { x: c[0], y: c[1], r: target.length <= 3 ? bold + 4.5 : bold + 1 }, plot, {
          say: noteLine(g, note),
        });
    }
  }
  // "12% more" beside the second of two averages: the title's own number, once every other word has its place.
  if (mid && s.words && have.length > 1) {
    const inTwos = !!twos && !!fold,
      lead1 = leads?.length ? leads.map(rowOf) : star >= 0 ? [star] : [],
      both = inTwos
        ? sets.flatMap((_, k) => (k % 2 ? [[k - 1, k]] : []))
        : sets.length === 2
          ? [[0, 1]]
          : lead1.length === 1
            ? sets.flatMap((_, k) => (k === lead1[0] ? [] : [[k, lead1[0]!]]))
            : [];
    const duos = both.filter((q) => q.every((k) => !!printed[k!])) as [number, number][],
      big1 = (k: number) => large.has(k) || lead1.includes(k),
      said2 = g.worked(
        vn,
        duos.map(
          ([a, b]): Both => ({
            a: middles[a]!,
            b: middles[b]!,
            ta: printed[a]!,
            tb: printed[b]!,
            ...((inTwos && fold!.turn) || (!inTwos && sets.length > 2) ? {} : { either: true }),
            ...(big1(a) === big1(b) ? {} : { hot: big1(b) ? ("b" as const) : ("a" as const) }),
            ...(!inTwos && sets.length > 2 ? { which: true } : {}),
            ...(inTwos && duos.length > 1 && lead1.length && ![a, b].some((k) => lead1.includes(k)) ? { aside: true } : {}),
          }),
        ),
        moves,
      );
    for (const q of said2) {
      const k = duos[q.pair]![q.at === "a" ? 0 : 1],
        at1 = over1.find((o) => o.k === k);
      if (at1 && flank(s, at1.b, at1.size, q.text, side ? left - 14 : 0, s.w - EDGE, 1, true, at1.own)) s.sums.push(q.text);
    }
  }
  // Names for the picked-out rows of a time line, then its first and last.
  if (named)
    for (const q of lanes) {
      const [a, b] = at(q.i),
        ty = s.head + laneY(q.lane),
        on = hot(q.i) ? "finding" : "marks";
      s.line(on, `M${r1(a)} ${r1(ty + 3)}V${r1(b - bold - 3)}`, "gx-lead");
      s.write(
        on,
        [{ text: g.label(q.i), weight: hot(q.i) ? ("b" as const) : ("r" as const) }, ...(g.did(q.i) ? [{ text: g.did(q.i) }] : [])],
        a + (q.end ? -6 : 6),
        ty,
        q.end ? "end" : "start",
        { halo: true },
      );
    }
  else if (s.words && dated && g.label(rows[0])) {
    const o = [...rows].sort((a, b) => V[a]! - V[b]!),
      ends = [o[0], o[o.length - 1]],
      want = [...(H.length <= 10 ? H : []), ...ends.filter((i) => !H.includes(i))];
    // The picked-out ones are always named. The other two only where that covers nothing: a press names every one.
    for (const i of want) {
      const [a, b] = at(i),
        t = g.label(i),
        main = H.includes(i);
      s.callout(
        main ? "finding" : "marks",
        [[t], wrap(t, 120, s.tag, main ? "b" : "r", s.m)].map((l) => [
          ...l.map((text) => ({ text, weight: main ? ("b" as const) : ("r" as const) })),
          ...(main && g.did(i) ? [{ text: g.did(i) }] : []),
        ]),
        { x: a, y: b, r: bold + 1 },
        all,
        {
          far: 200,
          near: 6,
          prefer: [0, -1],
          others: rows.filter((o) => o !== i).map(at),
          ...(main ? { must: true, say: `${t}: ${cell(vc, i)}${g.did(i) ? `. ${g.did(i)}` : ""}` } : { only: true }),
        },
      );
    }
  }
  // The zero line and the limit are drawn last, opened wherever words lie across them.
  if (!show && !log && lo < 0 && hi > 0) upright(s, "ground", x(0), head + 2, foot, "gx-axis");
  if (r.guide?.kind === "level") for (const px of aims) upright(s, "guides", px, head + 2, foot, "gx-guide", true);
  s.h = Math.max(s.h, end + 2);
  under(s, after);
  const nm = short(g.name(vn)),
    extra = g.data.cols.filter((c) => c !== vc && c !== by && c.type !== "label" && c.v);
  s.hits = {
    x: rows.map((i) => at(i)[0]),
    y: rows.map((i) => at(i)[1]),
    shade: rows.map((i) => (hot(i) ? "strong" : "soft")),
    steps: order(rows, H.length && H.length < rows.length ? H : rows, vs, vs),
    read: (k) => {
      const i = rows[k],
        t = g.label(i);
      return {
        title: t || cell(vc, i, nm),
        rows: [
          ...(t ? [{ text: vc.type === "date" ? cell(vc, i) : `${nm} ${cell(vc, i)}` }] : vc.type === "date" ? [] : nm ? [{ text: nm }] : []),
          ...(dated && g.did(i) ? [{ text: g.did(i) }] : []),
          ...(by ? [{ shade: (hot(i) ? "strong" : "soft") as Shade, text: cell(by, i) }] : []),
          ...extra.slice(0, 2).map((c) => ({ text: `${short(g.name(c.name))} ${cell(c, i)}` })),
          ...howOf(vc, i),
        ],
      };
    },
  };
}

/** A short list of named moments on a phone: time runs down the page, so every name has a line to itself. */
function listed(s: Scene, g: Graph, rows: number[], V: (number | null)[]) {
  const o = [...rows].sort((a, b) => V[a]! - V[b]!),
    z = tickSize(s),
    picked = g.picked(),
    chosen = g.chosen(),
    hot = (i: number) => (chosen ? chosen.has(i) : !!picked?.[i]),
    show = dateShow(g.col(g.r.x)!.v!),
    line = s.tag * LEAD;
  const lo = V[o[0]]!,
    hi = V[o[o.length - 1]]!,
    ts = dateTicks(lo, hi, 6, show),
    left = Math.max(...ts.map((t) => s.m(t.text, z, "r"))) + 16,
    name = left + 46,
    R = 5,
    year = undated(lo, hi, ts, show),
    head = year ? z * LEAD + 6 : 0;
  // A long name takes a second line, and so more of the page.
  const text = o.map((i) => fitRows(s, g.label(i), s.w - EDGE - name, hot(i) ? "b" : "r")),
    did = o.map((i) => (g.did(i) ? fitRows(s, g.did(i), s.w - EDGE - name, "r") : [])),
    tall = text.map((t, k) => (t.length + did[k]!.length) * line + 6),
    top = 12 + head,
    high = Math.max(s.tall ? s.tall - top - 24 : 230, tall.reduce((a, b) => a + b, 0) * 1.12),
    y = scale(lo, hi, top, top + high);
  s.line("ground", `M${r1(left)} ${r1(top - 6)}V${r1(top + high + 6)}`, "gx-axis");
  if (year) s.write("ground", [{ text: year, size: z, tone: "muted" }], 0, 0);
  for (const t of ts) {
    s.line("ground", `M${r1(left - 5)} ${r1(y(t.v))}h5`, "gx-tick");
    s.write("ground", [{ text: t.text, size: z, tone: "muted", tick: true }], left - 9, y(t.v) - z * 0.62, "end");
  }
  // Names keep their order and at least a line apart, as near their marks as that allows.
  const at = o.map((i) => y(V[i]!)),
    ny = [...at];
  for (let k = 0; k < 60; k++)
    for (let i = 1; i < ny.length; i++) {
      const over = (tall[i]! + tall[i - 1]!) / 2 - (ny[i] - ny[i - 1]);
      if (over > 0) {
        ny[i - 1] -= over / 2;
        ny[i] += over / 2;
      }
    }
  const low = Math.min(0, ny[0] - tall[0]! / 2 - head);
  for (let i = 0; i < ny.length; i++) ny[i] -= low;
  for (let i = 1; i < ny.length; i++) ny[i] = Math.max(ny[i], ny[i - 1] + (tall[i]! + tall[i - 1]!) / 2);
  o.forEach((i, k) => {
    const on = hot(i) ? "finding" : "marks";
    s.line(on, `M${r1(left + 14 + R + 3)} ${r1(at[k])}L${r1(name - 7)} ${r1(ny[k])}`, "gx-lead");
    s.write(
      on,
      [...text[k]!.map((t) => ({ text: t, weight: hot(i) ? ("b" as const) : ("r" as const) })), ...did[k]!.map((t) => ({ text: t }))],
      name,
      ny[k] - ((text[k]!.length + did[k]!.length) * line) / 2,
    );
  });
  const pt = (i: number): [number, number] => [left + 14, y(V[i]!)];
  s.marks("marks", "soft", o.filter((i) => !hot(i)).map(pt), R * 0.9);
  s.marks("finding", "strong", o.filter(hot).map(pt), R, { halo: true });
  s.h = Math.max(top + high + 10, ny[ny.length - 1] + tall.at(-1)! / 2);
  s.list = { rows: o, dark: hot };
  s.hits = {
    x: o.map((i) => pt(i)[0]),
    y: o.map((i) => pt(i)[1]),
    shade: o.map((i) => (hot(i) ? "strong" : "soft")),
    steps: o.map((_, k) => k),
    read: (k) => ({ title: g.label(o[k]), rows: [{ text: cell(g.col(g.r.x)!, o[k]) }, ...(g.did(o[k]) ? [{ text: g.did(o[k]) }] : [])] }),
  };
}

/** Names on stalks: each goes in the lowest lane where neither it nor its stalk touches another. Null when no order works. */
function stagger(items: { i: number; x: number; w: number }[], width: number) {
  const all = items.map((q) => ({ ...q, lane: -1, end: q.x + 6 + q.w > width })),
    box = (q: (typeof all)[number]): [number, number] => (q.end ? [q.x - 6 - q.w, q.x - 6] : [q.x + 6, q.x + 6 + q.w]);
  /** True when `a`'s name lies across `b`'s stalk, so `a` has to stand higher. */
  const over = (a: (typeof all)[number], b: (typeof all)[number]) => {
    const [p, q] = box(a);
    return a !== b && b.x > p - 6 && b.x < q + 6;
  };
  for (let k = 0; k < all.length; k++)
    for (const a of all) for (const b of all) if (!a.end && b.end && over(a, b) && over(b, a) && a.x - 6 - a.w > 0) a.end = true;
  const left = new Set(all);
  while (left.size) {
    const q = [...left].find((a) => ![...left].some((b) => over(a, b)));
    if (!q) return [];
    const done = all.filter((o) => o.lane >= 0),
      [a, b] = box(q);
    q.lane = Math.max(0, ...done.filter((o) => over(q, o)).map((o) => o.lane + 1));
    while (
      done.some((o) => {
        const [c, d] = box(o);
        return o.lane === q.lane && a < d + 10 && c < b + 10;
      })
    )
      q.lane++;
    left.delete(q);
  }
  return all;
}

/** `few`: two to twelve stated numbers on one scale. */
export function few(s: Scene, g: Graph, stacked = false): void {
  const r = g.r,
    vals = r.y.map((id) => ({ id, v: g.value(id)!, name: ownName(r.names, id) ?? "" })).filter((q) => q.v);
  const u = (vals[0].v as { unit?: string }).unit,
    aim = r.guide?.kind === "level" ? g.value(r.guide.at) : undefined;
  const dp = Math.max(0, ...vals.map((q) => q.v.text.match(/\.(\d+)/)?.[1].length ?? 0));
  // "About two in three said yes" over a lone 40 can't be weighed up, so what the 40 is out of is said under it.
  const outOf = vals.length === 1 && vals[0].name ? (vals[0].v as { of?: number }).of : undefined;
  if (vals.length === 1)
    return one(
      s,
      g,
      vals[0].v.text,
      outOf && !vals[0].v.text.includes(String(outOf)) && !vals[0].name.includes(String(outOf))
        ? `${vals[0].name}, out of ${number(outOf)}`
        : vals[0].name,
    );
  const marked = vals.findIndex((q) => q.id === r.mark),
    want = (r.strongs?.length ? r.strongs : r.strong ? [r.strong] : []).map((w) => w.toLowerCase()),
    named = vals.flatMap((q, k) => (want.includes(q.name.toLowerCase()) ? [k] : [])),
    hots = new Set(
      named.length
        ? named
        : marked >= 0
          ? [marked]
          : r.strong === ""
            ? []
            : inTitle(
                g,
                vals.map((q) => q.name),
              ),
    );
  const ends = vals.flatMap((q) => [q.v.value - (q.v.pm ?? 0), q.v.value + (q.v.pm ?? 0)]);
  if (aim) ends.push(aim.value);
  // Counts out of the same whole are drawn against that whole.
  const whole = (vals[0]!.v as { of?: number }).of;
  if (whole && vals.every((q) => (q.v as { of?: number }).of === whole)) ends.push(whole);
  const lo0 = Math.min(...ends),
    hi0 = Math.max(...ends),
    tight = lo0 > 0 && hi0 - lo0 < hi0 * 0.25,
    nx = s.phone ? 4 : 7;
  // Values close together are shown close up, and the graph says where its scale starts.
  const pad = (hi0 - lo0) * 0.12,
    [lo, hi] = tight ? nice(lo0 - pad, hi0 + pad, nx * 1.5) : nice(Math.min(0, lo0), hi0, nx);
  // Two names that can't both stand over their dots would leave a number over the wrong one, so each gets a line of its own.
  const under2 = (max: number) => vals.map((q) => wrap(q.name, max, s.tag, "r", s.m)),
    wide2 = (l: string[]) => Math.max(...l.map((t) => s.m(t, s.tag, "r"))),
    near = (rows: string[][]) => {
      const X = scale(lo, hi, 10, s.w - 14),
        t = vals
          .map((q, k) => {
            const big = s.phone ? 25 : 30,
              w = Math.max(s.m(q.v.text, big, "f"), wide2(rows[k]!)),
              a = X(q.v.value);
            return { a, w, n: s.m(q.v.text, big, "f") / 2 + 6, c: Math.max(w / 2, Math.min(s.w - w / 2, a)) };
          })
          .sort((p, q) => p.a - q.a),
        close = t[0]!.c + t[0]!.w / 2 + 12 - (t[1]!.c - t[1]!.w / 2);
      if (close <= 0) return t.every((q) => Math.abs(q.c - q.a) <= q.n + 14);
      const l = Math.min(close / 2 + Math.max(0, close / 2 - (s.w - t[1]!.w / 2 - t[1]!.c)), t[0]!.c - t[0]!.w / 2),
        r2 = Math.min(close / 2 + Math.max(0, close / 2 - (t[0]!.c - t[0]!.w / 2)), s.w - t[1]!.w / 2 - t[1]!.c);
      return l + r2 > close - 0.5 && Math.abs(t[0]!.c - l - t[0]!.a) <= t[0]!.n + 14 && Math.abs(t[1]!.c + r2 - t[1]!.a) <= t[1]!.n + 14;
    };
  // Whole on one line first, then each in a column of its own under its number.
  const rows2 =
      vals.length === 2 && !vals.some((q) => q.v.pm)
        ? s.words
          ? [under2(1e4), under2(s.w * 0.45), under2(s.w * 0.3)].find((l) => l.every((t) => t.length < 4) && near(l))
          : [[""], [""]]
        : undefined,
    two = !!rows2,
    side = !s.phone && !two && !stacked,
    big = s.phone ? 25 : 30;
  const nameW = side ? Math.min(230, Math.max(...vals.map((q) => s.m(q.name, s.tag, "b")))) + 22 : 0;
  const left = side ? nameW : 10,
    right = s.w - 14,
    x = scale(lo, hi, left, right),
    R = s.phone ? 6 : 7;
  // On a phone a name shares its line with the number, and takes a second line before it is cut.
  const labels = vals.map((q) => q.v.text + (q.v.pm ? ` \u00b1 ${number(q.v.pm, dp)}` : "")),
    text = vals.map((q, k) => {
      const hot = hots.has(k),
        w = hot || !hots.size ? ("b" as const) : ("r" as const);
      return two || !s.words ? [q.name] : fitRows(s, q.name, side ? nameW - 20 : s.w - s.m(labels[k]!, hot ? 22 : s.tag, hot ? "f" : "r") - 14, w);
    }),
    more = text.map((t) => (t.length - 1) * s.tag * LEAD);
  // A number with room on neither side of its mark goes over its own line, as on a phone.
  if (
    side &&
    s.words &&
    vals.some((q, k) => {
      const a = x(q.v.value),
        edge = q.v.pm ? Math.abs(x(q.v.value + q.v.pm) - a) + 8 : R + 8,
        w = s.m(labels[k]!, s.tag, hots.has(k) ? "f" : "r");
      return a + edge + w > s.w - 2 && a - edge - w <= left;
    })
  )
    return few(s, g, true);
  const sign = aim && s.words ? wrap(g.limit() || aim.text, s.w - 4, s.tag, "r", s.m) : [];
  let y = s.head + 4;
  if (aim) y += Math.max(1, sign.length) * s.tag * LEAD + 6;
  const top = y,
    at: [number, number][] = [];
  if (two) {
    y += big + s.tag * (1.36 + LEAD * Math.max(...rows2!.map((t) => t.length)));
    vals.forEach((q) => at.push([x(q.v.value), y]));
    y += 26;
  } else
    vals.forEach((q, k) => {
      y += side ? 34 : 54 + more[k]!;
      at.push([x(q.v.value), y]);
      y += side ? 20 : 12;
    });
  const foot = y + 8,
    ts = ticks(lo, hi, nx)
      .filter((t) => !whole || t.v % 1 === 0)
      .map((t) => (whole ? { ...t, text: number(t.v, 0) } : t));
  // On a phone the words share the plot, so upright lines run only beside the marks.
  const runs = (px: number, from: number) =>
    side || two
      ? `M${r1(px)} ${r1(foot)}V${r1(from)}`
      : at
          .map(([, b], k) => `M${r1(px)} ${r1(b - R - 5)}V${r1(k < at.length - 1 ? at[k + 1][1] - R - 14 - big * 1.1 - more[k + 1]! : foot)}`)
          .join("");
  for (const t of ts) s.line("ground", runs(x(t.v), top), "gx-grid");
  s.line("ground", `M${r1(left)} ${r1(foot)}H${r1(right)}`, "gx-axis");
  if (lo > 0) s.said.push(startsAt(lo, ts, (t) => unit(t, u)));
  const end = footAxis(s, x, ts, foot, left, right, r.names.scale ?? u ?? "", { gap: 0 });
  if (aim) {
    const ax = x(aim.value);
    if (!side && !two) s.line("guides", `${runs(ax, top - 6)}M${r1(ax)} ${r1(top + 5)}V${r1(top - 6)}`, "gx-guide gx-dots");
    const w = Math.max(0, ...sign.map((t) => s.m(t, s.tag, "r")));
    s.write(
      "guides",
      sign.map((text) => ({ text })),
      Math.max(w / 2, Math.min(s.w - w / 2, ax)),
      s.head,
      "middle",
    );
  }
  vals.forEach((q, k) => {
    const [a, b] = at[k];
    if (q.v.pm) {
      const p = Math.abs(x(q.v.value + q.v.pm) - a);
      s.line(
        "marks",
        `M${r1(a - p)} ${r1(b)}H${r1(a + p)}M${r1(a - p)} ${r1(b - 5)}v10M${r1(a + p)} ${r1(b - 5)}v10`,
        hots.has(k) ? "gx-range gx-s-strong" : "gx-range gx-s-soft",
      );
    }
  });
  if (two) {
    const [a, b] = at,
      dir = Math.sign(b[0] - a[0]) || 1,
      tip = b[0] - dir * (R + 5);
    // An arrow says one became the other, so it joins only the same thing at two times.
    if (Math.abs(b[0] - a[0]) > 4 * R && twoTimes(vals[0]!.name, vals[1]!.name))
      s.line(
        "guides",
        `M${r1(a[0] + dir * (R + 4))} ${r1(a[1])}H${r1(tip)}M${r1(tip - dir * 7)} ${r1(a[1] - 5)}L${r1(tip)} ${r1(a[1])}L${r1(tip - dir * 7)} ${r1(a[1] + 5)}`,
        "gx-arrow",
      );
  }
  s.marks(
    "marks",
    "soft",
    at.filter((_, k) => !hots.has(k)),
    R,
  );
  s.marks(
    "finding",
    "strong",
    at.filter((_, k) => hots.has(k)),
    R * 1.2,
    { halo: true },
  );
  const pair = two
    ? vals.map((q, k) => {
        const w = Math.max(s.m(q.v.text, big, "f"), wide2(rows2![k]!));
        return [Math.max(w / 2, Math.min(s.w - w / 2, at[k]![0])), w] as [number, number];
      })
    : [];
  if (s.words)
    vals.forEach((q, k) => {
      const [a, b] = at[k],
        label = labels[k]!,
        hot = hots.has(k),
        on = hot ? "finding" : "marks",
        weight = hot || !hots.size ? ("b" as const) : ("r" as const);
      if (two) {
        const [l, rt] = pair[0]![0] <= pair[1]![0] ? pair : [pair[1]!, pair[0]!],
          close = l![0] + l![1] / 2 + 12 - (rt![0] - rt![1] / 2);
        // Two names too wide to stand side by side over their dots are moved apart, each as little as it can be.
        const push =
            close <= 0
              ? 0
              : pair[k] === l
                ? -Math.min(close / 2 + Math.max(0, close / 2 - (s.w - rt![1] / 2 - rt![0])), l![0] - l![1] / 2)
                : Math.min(close / 2 + Math.max(0, close / 2 - (l![0] - l![1] / 2)), s.w - rt![1] / 2 - rt![0]),
          cx = pair[k]![0] + push;
        s.write(
          on,
          // Both numbers are set large, so they wait for the finding together, and each name comes in with its mark.
          [
            { text: q.v.text, size: big, weight: "f", at: hot ? "finding" : "marks>finding" },
            ...rows2![k]!.map((text) => ({ text, at: hot ? ("finding>marks" as const) : ("marks" as const) })),
          ],
          cx,
          b - R - 10 - big * LEAD - s.tag * LEAD * rows2![k]!.length,
          "middle",
          { halo: true },
        );
        return;
      }
      const own = text[k]!.map((t) => ({ text: t, weight }));
      if (side) s.write("marks", own, 0, b - (text[k]!.length * s.tag * LEAD) / 2);
      else s.write("marks", own, 0, b - R - 8 - s.tag * LEAD * text[k]!.length, "start", { halo: true });
      // A number goes to the right of its mark, or to the left where the edge or the limit's line is in the way.
      const edge = q.v.pm ? Math.abs(x(q.v.value + q.v.pm) - a) + 8 : R + 8,
        ax = aim ? x(aim.value) : -1,
        wide = (h: number) => s.m(label, h, hot ? "f" : "r"),
        ahead = (h: number) => a + edge + wide(h) <= s.w - 2,
        back = (h: number) => a - edge - wide(h) > left;
      // The limit's line stays whole where a step smaller lets the number stand clear of it.
      const right1 = (h: number) => ahead(h) && !(ax > a + edge - 4 && ax < a + edge + wide(h) + 4),
        left1 = (h: number) => back(h) && !(ax > a - edge - wide(h) - 4 && ax < a - edge + 4),
        sizes = [big, 24, 20, s.tag];
      const h =
          !hot || !side
            ? hot
              ? big
              : s.tag
            : (sizes.slice(0, 3).find((h) => right1(h) || left1(h)) ?? sizes.find((h) => ahead(h) || back(h)) ?? s.tag),
        over = !right1(h) && (left1(h) || !ahead(h)) && (back(h) || !side);
      if (side)
        s.write(on, [{ text: label, size: h, weight: hot ? "f" : "r" }], over ? a - edge : a + edge, b - h * 0.62, over ? "end" : "start", {
          halo: true,
        });
      else s.write(on, [{ text: label, size: hot ? 22 : s.tag, weight: hot ? "f" : "r" }], s.w, b - R - 8 - (hot ? 22 : s.tag) * 1.24, "end");
    });
  if (aim && (side || two)) upright(s, "guides", x(aim.value), top - 6, foot, "gx-guide gx-dots", true);
  s.h = Math.max(s.h, end + 2);
  s.hits = {
    x: at.map((p) => p[0]),
    y: at.map((p) => p[1]),
    shade: at.map((_, k) => (hots.has(k) ? "strong" : "soft")),
    steps: at.map((_, k) => k),
    read: (k) => ({ title: vals[k].v.text + (vals[k].v.pm ? ` ± ${number(vals[k].v.pm!, dp)}` : ""), rows: [{ text: vals[k].name }] }),
  };
}
function one(s: Scene, g: Graph, text: string, name: string) {
  const big = s.phone ? 64 : 88;
  s.write("finding", [{ text, size: big, weight: "f" }], 0, 0);
  s.write(
    "finding",
    wrap(name || g.words(g.r.note), s.w, s.tag, "r", s.m).map((t) => ({ text: t })),
    0,
    big * 1.2,
  );
  s.h = big * 1.2 + s.tag * 2;
}
