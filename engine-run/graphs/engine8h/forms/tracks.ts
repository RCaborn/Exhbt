import { bodeIn, CUT, cutsOf, saidHz } from "./tracks-bode";
import { cap, colOf, finish, has, kept, made, number, plural, say, set, take, titleOf, word, type Raw } from "./kit";
import { bedFacts, bedsIn, deepIn, depthDp, drawBeds, spanOf, finer, runsIn } from "./tracks-beds";
import {
  called,
  coreCols,
  covers,
  endsOf,
  english,
  falseOnes,
  grainOf,
  GRAINS,
  kiteCols,
  levelsOf,
  lineOf,
  lower as low,
  minutes,
  offersIn,
  pairName,
  togetherIn,
  wayOf,
  wideOf,
  type Way,
} from "./tracks-read";
import {
  aboutOf,
  against,
  alongOf,
  as,
  dated,
  daysOf,
  dpOf,
  fullName,
  lagSaid,
  levelSaid,
  marksIn,
  pastOf,
  placesIn,
  rowOf,
  saidOf,
  stripFacts,
  stripsOf,
  stretchIn,
  sumOf,
  asHigh,
  atOf,
  whereOf,
  type Strip,
} from "./tracks-say";
import { drawStrips } from "./tracks-strips";
import { coreFacts, coreOf, drawCore, drawKites, kitesOf, shares, shownOf } from "./tracks-upright";
import type { Col, Table } from "../table";
import type { Fault, Form, Graph, Material, Offer, Scene, Told } from "./types";

/**
 * Several things measured along one line: time, a distance, a depth, a frequency or the months.
 *   strips  one under another, each with its own unit and scale: rain and the river, a patient's readings, a beam. Places side by side on the same scales.
 *   kite    how much of each kind there was at each stop, a shape as wide as its amount on both sides of a line
 *   core    the line stands upright, because the ground does: a depth down the side and a strip for each kind
 *   beds    a section: every bed at its true thickness, as wide as its grains are coarse
 */
const STEP: Record<string, string> = { hour: "hours", day: "days", month: "months", year: "years", week: "weeks" };
/** What one step along the line is: an hour, a day, a month, where they all are, and a reading where they aren't. */
function stepsOf(X: readonly number[], c: Col): string {
  const d = X.slice(1).map((v, i) => v - X[i]!),
    all = (lo: number, hi: number) => d.length > 0 && d.every((v) => v > lo && v < hi);
  if (c.levels || /\bmonths?\b/i.test(c.name)) return "months";
  if (c.type === "date")
    return all(0.99 / 24, 1.01 / 24)
      ? STEP.hour!
      : all(0.99, 1.01)
        ? STEP.day!
        : all(6.9, 7.1)
          ? STEP.week!
          : all(27, 32)
            ? STEP.month!
            : all(364, 367)
              ? STEP.year!
              : "sets of readings";
  const w = /\b(year|week|day|hour)s?\b/i.exec(c.name.replace(/_/g, " "))?.[1]?.toLowerCase();
  return w && all(0.99, 1.01)
    ? STEP[w]!
    : /\b(?:depth|height|altitude|alt|elevation)\b/i.test(c.name)
      ? "levels"
      : /\bfreq/i.test(c.name)
        ? "frequencies"
        : /\bdistance|chainage|along|^x\b/i.test(c.name.replace(/_/g, " "))
          ? "places"
          : "sets of readings";
}
/** What the line is called. "x (m)" is a distance along whatever the write-up says things are along. */
function lineName(c: Col, m: Material): string {
  const h = called(c, m);
  if (!/^x$/i.test(h.name)) return h.name;
  const q = [...(m.wrote ?? m.text).matchAll(/\balong (?:the|its|a|this) (?:whole )?([a-z]{3,12})\b/gi)]
    .map((w) => w[1]!.toLowerCase())
    .find((w) => !/^(?:length|line|way|axis|same|top|bottom)$/.test(w));
  return `Distance${q ? ` along the ${q}` : ""}`;
}
function rawOf(o: Offer, told: Told, m: Material): Raw | null {
  const whole = m.tables.find((q) => q.id === o.table),
    t = whole && o.set?.long ? wideOf(whole, m)?.t : whole;
  if (!t) return null;
  const kind = String(o.set?.as ?? "strips"),
    want = told.strong.slice(0, 6);
  if (kind === "beds") return rawBeds(o, t, m, want);
  const L = lineOf(t);
  if (!L) return null;
  const M = Object.entries(o.parts).filter(([p]) => /^m\d+$/.test(p)),
    // A reading the write-up left out takes the rest of its row with it nowhere: only that one is false.
    left = t.left.map((l) => l.row).filter((r) => t.keep[r] === 0),
    rows = kind === "strips" ? Array.from({ length: t.n }, (_, i) => i) : kept(t),
    data = take(t, Object.fromEntries(Object.entries(o.parts).filter(([p]) => p !== "clock")), rows),
    H = M.map(([, n]) => called(colOf(t, n)!, m)),
    places = (o.set?.places as string[] | undefined) ?? [],
    pct = kind === "kite" && covers(kiteCols(t, L, m), m),
    names: Record<string, string> = { x: lineName(L.col, m), rows: "readings", row: "reading" },
    out: number[] = [],
    lv: { on: number; v: number; name: string; side: number }[] = [];
  const x = data.cols.find((c) => c.name === "x")!;
  if (L.clock) x.v = rows.map((r) => L.col.num![r]! + minutes(L.clock!.raw[r]!)! / 1440);
  if (x.type === "number") x.unit = called(L.col, m).unit ?? x.unit;
  M.forEach(([p, n], k) => {
    const c = colOf(t, n)!,
      h = H[k]!,
      col = data.cols.find((q) => q.name === p)!,
      others = H.filter((_, j) => j !== k).map((q) => q.name);
    names[p] = kind === "core" && o.set?.as === "core" ? english(h.name, m) : o.parts[`e${k}`] ? pairName(h.name) : h.name;
    if (col.type !== "number")
      Object.assign(
        col,
        made(
          p,
          rows.map((r) => (has(c, r) ? c.num![r]! : null)),
          c.dp,
        ),
        { levels: undefined },
      );
    if (h.unit || pct) col.unit = h.unit ?? "%";
    if (kind === "strips") {
      for (const r of new Set([
        ...falseOnes(c, t, m, h.name, others),
        ...left.filter((r) => t.left.some((l) => l.row === r && (!l.col || l.col === n))),
      ]))
        if (has(c, r)) out.push(k, rows.indexOf(r));
      // Places side by side are held to one level, whichever of them the write-up has in mind.
      const things = (o.set?.things as string[] | undefined) ?? [],
        per = things.length || 1,
        same = places.length ? M.filter((_, j) => j % per === k % per) : [[p, n] as const];
      for (const l of levelsOf(
        places.length ? things[k % per]! : h.name,
        h.unit,
        same.flatMap(([, q]) => [...colOf(t, q)!.num!].filter((v) => !Number.isNaN(v))),
        places.length ? things.filter((_, j) => j !== k % per) : others,
        m,
        H.every((q, j) => q.unit !== h.unit || (places.length ? j % per === k % per : j === k)),
      ))
        lv.push({ on: k, v: l.v, name: l.name, side: l.side });
    }
    if (o.parts[`e${k}`]) names[`e${k}`] = `${names[p]}, lower`;
  });
  const V = (k: number) => [...colOf(t, M[k]![1])!.num!].filter((v) => !Number.isNaN(v)),
    ways: Way[] = H.map((h, k) =>
      wayOf(
        h.name,
        V(k),
        H.map((q) => q.name),
      ),
    ),
    X = rows.map((r, i) => (x.type === "number" ? (x.v![i] ?? 0) / 10 ** (x.dp ?? 0) : (x.v![i] ?? r))),
    setd: NonNullable<Raw["set"]> = {
      as: kind,
      steps: kind === "kite" ? "stops" : stepsOf(X, L.col),
      want,
      ...(o.set?.more ? { more: o.set.more } : {}),
    },
    notes: string[] = [];
  const bode = kind === "strips" && L.kind === "freq" && /^gain/.test(o.says) ? bodeIn(t, m) : null;
  if (bode) {
    const q = data.cols.find((c) => c.name === "m0")!;
    Object.assign(
      q,
      made(
        "m0",
        rows.map((r) => bode.vals[r] ?? null),
        bode.dp,
      ),
      { unit: "dB" },
    );
    data.cols = data.cols.filter((c) => c.name !== "from");
    names.m0 = "Gain";
    names.m1 = "Phase";
    data.cols.find((c) => c.name === "m1")!.unit = "\u00b0";
    Object.assign(setd, bode.set);
    ways[0] = "line";
    lv.length = 0;
    if (bode.note) notes.push(`${bode.note}.`);
  }
  if (kind === "strips") {
    Object.assign(setd, { ways, out });
    if (places.length)
      Object.assign(setd, { places, things: o.set!.things, ways: H.map((_, k) => (/\brain/i.test(H[k]!.name) ? "stem" : ways[k]!)) });
    if (lv.length)
      Object.assign(setd, { lv: lv.map((l) => l.v), lvOn: lv.map((l) => l.on), lvName: lv.map((l) => l.name), lvSide: lv.map((l) => l.side) });
    if (L.kind === "freq" && Math.max(...X) > 50 * Math.min(...X) && Math.min(...X) > 0) setd.log = true;
    for (let q = 0; q < out.length; q += 2) {
      const c = colOf(t, M[out[q]!]![1])!;
      notes.push(`The ${low(H[out[q]!]!.name)} reading of ${number(c.num![rows[out[q + 1]!]!]!, c.dp)} is left out, as the write-up says.`);
    }
  }
  if (kind === "core") {
    const core = coreCols(t, L, m);
    if (core && o.parts.m4) {
      setd.shares = true;
      const sum = togetherIn(
        M.map(([, n]) => colOf(t, n)!),
        L,
        t,
        m,
      );
      if (sum) Object.assign(setd, { sumFrom: sum.from, sumTo: sum.to, sumName: sum.name });
      if (sum)
        notes.push(
          `${sum.name} adds ${M.slice(sum.from, sum.to + 1)
            .map(([p], k) => (k ? low(names[p]!) : names[p]!))
            .join(", ")
            .replace(/, ([^,]*)$/, " and $1")} together.`,
        );
      if (core.out.length) notes.push(`${core.out.map((c) => called(c, m).name).join(" and ")} stayed out of the sum, as the write-up says.`);
    }
    setd.up = /\b(?:height|altitude|elevation)\b/i.test(names.x!);
    setd.order = M.map(([p], k) => ({
      k,
      n: (`${m.wrote ?? m.text}`.match(new RegExp(`\\b${names[p]!.split(" ")[0]!.replace(/[^\w]/g, "").replace(/s$/, "")}`, "gi")) ?? []).length,
    }))
      .sort((a, b) => b.n - a.n)
      .map((q) => q.k);
  }
  return {
    t: { ...t, notes: t.notes.filter((n) => !(kind === "strips" && / reading is left out/.test(n))) },
    data,
    names,
    set: setd,
    y: M.map(([p]) => p),
    notes,
  };
}
function rawBeds(o: Offer, t: Table, m: Material, want: string[]): Raw {
  const deep = !o.parts.thick,
    [a, b] = [colOf(t, o.parts.top), colOf(t, o.parts.base)],
    thick: Col = colOf(t, o.parts.thick) ?? { ...b!, num: b!.num!.map((v, i) => v - a!.num![i]!), dp: Math.max(a!.dp, b!.dp) },
    grain = colOf(t, o.parts.grain)!,
    base = t.cols.find((c) => !!c.num && /\b(?:base|bottom)\b/i.test(c.name.replace(/_/g, " "))),
    rows = kept(t),
    data = take(t, Object.fromEntries(Object.entries(o.parts).filter(([p]) => !["grain", "top", "base"].includes(p))), rows),
    unit = called(thick, m).unit ?? "",
    per = unit === "cm" ? 100 : unit === "mm" ? 1000 : 1,
    words = rows.map((i) => (grainOf(grain.raw[i] ?? "") === null ? null : GRAINS[grainOf(grain.raw[i]!)!]!)),
    // The lowest bed is the first where the bases rise down the table, or where the file or the write-up says so.
    topFirst = deep
      ? b!.num![rows[0]!]! < b!.num![rows.at(-1)!]!
      : base
        ? base.num![rows[0]!]! > base.num![rows.at(-1)!]!
        : /\bbed 1 (?:is|=|was) (?:the )?(?:top|highest|youngest)/i.test(`${(t.over ?? []).join(" ")} ${m.text}`);
  if (deep)
    data.cols.unshift(
      made(
        "thick",
        rows.map((i) => Number(thick.num![i]!.toFixed(thick.dp))),
        thick.dp,
      ),
    );
  data.cols.push({
    name: "grain",
    type: "group",
    levels: GRAINS.filter((g) => words.includes(g)),
    v: words.map((w) => (w === null ? null : GRAINS.filter((g) => words.includes(g)).indexOf(w))),
  });
  if (unit) data.cols.find((c) => c.name === "thick")!.unit = unit;
  return {
    t,
    data,
    names: { thick: "Thickness", grain: "Grain size", rock: "Rock", name: "Bed", rows: "beds", row: "bed" },
    set: {
      ...(deep ? { deep: true, from: Number(a!.num![rows[0]!]!.toFixed(3)) } : {}),
      as: "beds",
      per,
      unit: per > 1 ? "m" : unit || "m",
      topFirst,
      want,
      steps: "beds",
    },
    y: ["thick"],
    by: "none",
  };
}

const oneOf = (g: Graph) => set<string>(g, "steps", "sets of readings"),
  steps = (g: Graph) => `${number(g.n)} ${oneOf(g)}`,
  single = (w: string) => (w === "sets of readings" ? "set of readings" : w === "frequencies" ? "frequency" : w.replace(/s$/, ""));
/** Two or three of the things on a kite or in a core, as `against` reads them, from the bottom up. */
const facing = (g: Graph) => (as(g) === "core" ? coreOf(g) : as(g) === "kite" ? kitesOf(g) : stripsOf(g));
/** What the picture shows that a title says the other way round, for the last look at a title too. */
export function tracksAgainst(g: Graph, title: string): string | null {
  if (as(g) === "beds") {
    const c = /\bcoars\w+|\bfin(?:es|ed|ing|er)\b|\bfine up/i.exec(title);
    if (!c || /\b(?:not|no|never|hardly)\b/i.test(title) || !/\bup(?:wards?)?\b/i.test(title)) return null;
    const B = bedsIn(g),
      n = runsIn(B, finer(title) ? -1 : 1).length;
    return n ? null : "no run of beds does so";
  }
  // Depth is read from the bottom up, as the ground was laid down, unless the title goes down it.
  const cut = cutsOf(g);
  if (cut?.cut && CUT.test(title) && /\bmeasured\b/i.test(title) && !/\b(?:not|within|near(?:ly)?|close)\b/i.test(title)) {
    const [up, down] = [/\b(?:above|higher|over)\b/i.test(title), /\b(?:below|lower|under|short of)\b/i.test(title)],
      // "The calculated cut-off was above the measured one" turns it round.
      first = title.search(/\bmeasured\b/i) < (title.search(/\b(?:calculated|predicted|theor\w+|design\w*|expected|its)\b/i) + 1 || 1e3);
    if (up !== down && cut.cut > cut.design !== (up === first))
      return `it was ${saidHz(g, cut.cut)} measured and ${saidHz(g, cut.design)} calculated`;
  }
  const back = as(g) === "core" && !set(g, "up", false);
  return against(g, title, facing(g), back);
}
/** "Rain in 7 days before" is rain, in a title that goes on to say when. */
export const plainly = (n: string): string =>
  n.replace(/ (?:in|over|for|during) (?:the )?(?:last |past |previous )?\d+ (?:hours?|days?|weeks?|months?|h)(?: before| earlier)?$/i, "") || n;
export const tracks: Form = {
  id: "tracks",
  offers: (t, m) => (t.made || t.recast ? [] : offersIn(t, m)),
  fromFile(o, told, m) {
    const raw = rawOf(o, told, m);
    return raw ? finish(tracks, raw, told, m.wrote ?? m.text) : { miss: "the rows aren't in order along one line" };
  },
  facts: (g) => (as(g) === "beds" ? bedFacts(g) : as(g) === "core" ? coreFacts(g) : stripFacts(g)),
  draw: (s, g) => paint(s, g, false),
  tile: (s, g) => paint(s, g, true),
  count(g, short) {
    const k = as(g);
    if (k === "beds")
      return short ? `${steps(g)}, to scale. Wider means coarser.` : `${steps(g)}, each at its true thickness. Further right means coarser grains.`;
    if (k === "kite") {
      const U = new Set(kitesOf(g).map((s) => s.unit ?? ""));
      return short
        ? `${steps(g)}. Wider means more of it.`
        : `${steps(g)}, a stroke at each. The wider the shape, the more there was.${U.size > 1 ? " Counts have a scale of their own." : ""}`;
    }
    if (k === "core")
      return shares(g)
        ? short
          ? `${steps(g)}. Longer means a larger share.`
          : `${steps(g)}, a stroke at each. Longer means a larger share of all that was counted there.`
        : `${steps(g)}, one dot each in every strip.`;
    if (cutsOf(g))
      return short
        ? `${steps(g)}, a dot each. The lines are calculated.`
        : `${steps(g)}, one dot each in both strips. The thin lines are the calculated curves.`;
    const S = stripsOf(g),
      stem = S.find((s) => s.way === "stem" || s.way === "hung"),
      line = S.find((s) => s.way === "line"),
      step = single(oneOf(g)),
      too = asHigh(g, marksIn(g, S, aboutOf(g, S, titleOf(g)), titleOf(g)).lag);
    if (stem && line && step !== "set of readings")
      return short
        ? `${steps(g)}, a stroke or a dot each.${too}`
        : `${steps(g)}. Each stroke is one ${step}'s ${low(stem.name)}, each dot its ${low(line.name)}.${too}`;
    const past = marksIn(g, S, aboutOf(g, S, titleOf(g)), titleOf(g)).marks.some((m) => m.s.levels.length && pastOf(m.s, m.s.levels[0]!).length);
    return short
      ? `${steps(g)}, a mark each.${too}`
      : `${steps(g)}, one mark each in every strip.${past ? " The bold ones are past the limit.".replace("limit", low(levelName(S))) : ""}${too}`;
  },
  speak(g) {
    const k = as(g);
    if (k === "beds") {
      const B = bedsIn(g),
        R = runsIn(B, finer(titleOf(g)) ? -1 : 1);
      return `${steps(g)}, ${say(B.at(-1)?.to ?? 0, 2, set(g, "unit", "m"))} in all. ${R.map((r) => `Beds ${r[0]!.name} to ${r.at(-1)!.name} get ${finer(titleOf(g)) ? "finer" : "coarser"} upwards`).join(". ")}${R.length ? "." : ""}`;
    }
    const S = facing(g),
      t = titleOf(g),
      { lag } = k === "strips" ? marksIn(g, S, aboutOf(g, S, t), t) : { lag: null };
    const cut = cutsOf(g);
    return `${steps(g)}${daysOf(g) ? `, ${daysOf(g)}` : ""}. ${cut?.cut ? `The measured cut-off is ${saidHz(g, cut.cut)} and the calculated one ${saidHz(g, cut.design)}. ` : ""}${lag ? `${cap(low(lag.b.s.name))} was highest ${lagSaid(lag)} ${alongOf(g)[lag.b.i]! > alongOf(g)[lag.a.i]! ? "after" : "before"} ${low(lag.a.s.name)}. ` : ""}${S.map((s) => (placesIn(g).length && s.way === "stem" ? `${fullName(g, s)}, ${say(sumOf(s), 0, s.unit)} in all` : `${fullName(g, s)} highest at ${saidOf(s, s.hi)}, ${dated(g) ? whereOf(g, rowOf(s, s.hi)) : atOf(g, rowOf(s, s.hi))}`)).join(". ")}.`;
  },
  table(g) {
    if (as(g) === "beds") {
      const B = bedsIn(g);
      return {
        heads: ["Bed", "Rock", "Grain size", "Thickness", ...(deepIn(g) ? ["Starts at", "Ends at"] : ["Base"])],
        rows: B.map((b) => [
          b.name,
          b.rock || "not given",
          b.grain === null ? "none" : GRAINS[b.grain]!,
          say(b.to - b.from, 2, set(g, "unit", "m")),
          ...(deepIn(g) ? spanOf(g, b, B) : [b.from]).map((v) => say(v, depthDp(g, B), set(g, "unit", "m"))),
        ]),
      };
    }
    const S = facing(g),
      cell = (s: Strip, i: number) =>
        s.v[i] === null || s.v[i] === undefined
          ? "no figure"
          : `${s.end?.[i] !== undefined && s.end[i] !== null ? `${number(s.v[i]!, s.dp)} over ${say(s.end[i]!, s.dp, s.unit)}` : say(s.v[i]!, s.dp, s.unit)}${s.out.has(i) ? " (left out)" : ""}`,
      rows = Array.from({ length: g.n }, (_, i) => [whereOf(g, i) || `Row ${i + 1}`, ...S.map((s) => cell(s, i))]),
      add: string[][] = S.some((s) => s.way === "stem" || s.way === "hung")
        ? [["In all", ...S.map((s) => (s.way === "stem" || s.way === "hung" ? say(sumOf(s), s.dp, s.unit) : ""))]]
        : [],
      lv = S.flatMap((s) => s.levels.map((l) => [l.name, ...S.map((q) => (q === s ? levelSaid(s, l.v) : ""))]));
    // Sixty rows are heard in full. Of more, each strip's highest and lowest.
    const most =
      g.n <= 60
        ? rows
        : [
            ["Highest", ...S.map((s) => `${saidOf(s, s.hi)}, ${whereOf(g, rowOf(s, s.hi))}`)],
            ["Lowest", ...S.map((s) => say(s.lo, s.dp, s.unit))],
            // The stretch a title names is heard from its one end to its other.
            ...(as(g) === "core"
              ? ((I) => (I.length ? [I[0]!, I.at(-1)!] : []))(stretchIn(g, aboutOf(g, S, titleOf(g)).dark[0] ?? S[0]!, titleOf(g))).map(
                  (i) => rows[i]!,
                )
              : []),
          ];
    return { heads: [g.name("x"), ...S.map((s) => fullName(g, s))], rows: [...most, ...add, ...lv] };
  },
  press(g, k) {
    if (as(g) === "beds") {
      const b = bedsIn(g).find((q) => q.i === k);
      return b
        ? {
            title: `Bed ${b.name}${b.rock ? `, ${low(b.rock)}` : ""}`,
            rows: [
              {
                text: `${say(b.to - b.from, 2, set(g, "unit", "m"))} thick, from ${number(spanOf(g, b)[0], 2)} to ${say(spanOf(g, b)[1], 2, set(g, "unit", "m"))}${deepIn(g) ? " down" : ""}`,
              },
              { text: b.grain === null ? "No grain size" : `Grain size: ${word(g, "grain", b.i)}` },
            ],
          }
        : { title: "", rows: [] };
    }
    const i = k % 100000,
      S = facing(g),
      it = S.find((s) => s.k === Math.floor(k / 100000)),
      pl = placesIn(g);
    return {
      title: `${it && pl.length ? `${pl[it.place]}, ` : ""}${whereOf(g, i)}`,
      rows: (as(g) === "core" ? shownOf(g, 6).L : S)
        .filter((s) => !it || s.place === it.place)
        .map((s) => ({
          text: `${s.name}: ${s.v[i] === null || s.v[i] === undefined ? "no figure" : `${s.end?.[i] !== undefined && s.end[i] !== null ? `${number(s.v[i]!, s.dp)} over ${say(s.end[i]!, s.dp, s.unit)}` : say(s.v[i]!, s.dp, s.unit)}${s.out.has(i) ? ", left out" : ""}`}`,
          ...(s === it ? { shade: "strong" as const } : {}),
        })),
    };
  },
  own(g) {
    const k = as(g);
    if (k === "beds") {
      const n = runsIn(bedsIn(g)).length;
      return n
        ? `Grains get coarser upwards ${n === 1 ? "once" : `${number(n)} times`} in ${number(g.n)} beds`
        : `${number(g.n)} beds, each at its true thickness`;
    }
    const S = facing(g);
    if (!S.length) return "Nothing was measured";
    if (k === "kite") {
      const [a, b] = [S[0]!, S.at(-1)!];
      return a === b
        ? `${a.name} was most ${atOf(g, rowOf(a, a.hi))}`
        : `${a.name} was most ${atOf(g, rowOf(a, a.hi))}, ${low(b.name)} ${atOf(g, rowOf(b, b.hi))}`;
    }
    if (k === "core") {
      const s = S.find((q) => q.key === "sum") ?? [...S].sort((a, b) => b.hi - a.hi)[0]!;
      return `${s.name} ${/s$/.test(s.name) ? "were" : "was"} highest ${atOf(g, rowOf(s, s.hi))}, ${say(s.hi, dpOf(s), s.unit)}`;
    }
    const cut = cutsOf(g);
    if (cut?.cut) return `Gain was 3 dB down at ${saidHz(g, cut.cut)}, against ${saidHz(g, cut.design)} calculated`;
    const pl = placesIn(g),
      fall = S.filter((s) => s.way === "stem" && s.thing === S.find((q) => q.way === "stem")?.thing);
    if (pl.length && fall.length > 1) {
      const [a, b] = [...fall].sort((p, q) => sumOf(q) - sumOf(p));
      return `${pl[a!.place]} had ${say(sumOf(a!), 0, a!.unit)} of ${low(a!.name)}, ${pl[b!.place]} ${say(sumOf(b!), 0, b!.unit)}`;
    }
    const lv = S.find((s) => s.levels.length);
    if (lv && lv.hi >= lv.levels[0]!.v) return `${lv.name} reached ${saidOf(lv, lv.hi)}, past the level of ${levelSaid(lv, lv.levels[0]!.v)}`;
    const stem = S.find((s) => s.way === "hung"),
      next = stem ? S.find((s) => s !== stem) : undefined;
    if (stem && next) {
      const { lag } = marksIn(g, [stem, next], { named: [next, stem], dark: [next], every: false }, "after");
      if (lag)
        return `${next.name} was highest ${lagSaid(lag)} ${alongOf(g)[lag.b.i]! > alongOf(g)[lag.a.i]! ? "after" : "before"} ${low(plainly(stem.name))}`;
    }
    const s = S[0]!;
    return `${fullName(g, s)} was highest at ${saidOf(s, s.hi)}`;
  },
  means(g, a) {
    const out: Fault[] = [],
      t = a.title ?? titleOf(g),
      k = as(g);
    const odd = tracksAgainst(g, t);
    if (odd) out.push({ rule: "M11", what: odd });
    if (k === "beds") return out;
    const S = facing(g);
    if (S.length < 2) return [...out, { rule: "M7", what: "fewer than two things have readings" }];
    const A = aboutOf(g, S, t);
    // A title about none of what is drawn has nothing on the picture to point at.
    if (
      !A.named.length &&
      !A.dark.length &&
      !(k === "kite" && (A.every || /\b(?:bands?|zones?|species|order|zonation|seaweeds?|animals?|plants?)\b/i.test(t)))
    )
      out.push({ rule: "M5", what: "the title names nothing that is measured here" });
    return out;
  },
};
const levelName = (S: readonly Strip[]): string => {
  const l = S.flatMap((s) => s.levels)[0];
  return l && !/^limit$/i.test(l.name) ? `${low(l.name)} level` : "limit";
};
function paint(s: Scene, g: Graph, tile: boolean): void {
  const k = as(g);
  if (k === "beds") drawBeds(s, tracks, g, tile);
  else if (k === "core") drawCore(s, tracks, g, tile);
  else if (k === "kite") drawKites(s, tracks, g, tile);
  else drawStrips(s, tracks, g, tile);
}
void [endsOf, kiteCols, plural, dated];
