import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { GRAPH_CSS } from "../components/graphs/draw/css";
import { layout, type Checked, type Laid } from "../components/graphs/draw";
import { shareCells } from "../components/graphs/draw/parts";
import { Graph } from "../components/graphs/draw/scene";
import { fill, guess } from "../components/graphs/draw/text";
import { covered, faults, linesOf, smudged, type Word, wordsOf } from "./fixtures/graphs/cases/clear";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { SMALL, dates, dice, fact, gap, group, made, num, recipe, rows, says } from "./fixtures/graphs/cases/made";
import { fromRows, type Ans } from "./fixtures/graphs/cases/made-rows";
import { is } from "./graphs";
import { KINDS, roll } from "./fixtures/graphs/cases/random";

/**
 * Round five, Part C: what the drawing has to get right. First hundreds of made-up graphs at five widths, turning
 * through the eight themes and the widest face there is: nothing overlaps, crosses or passes an edge, and nothing the
 * recipe asks for is lost. Then a test for each of the fourteen faults, and for the five the themes showed.
 *
 *   tsx test/round5-drawn.mts [first seed] [how many]
 */
test("what the drawing shows for each kind of row", async () => {
  const [FIRST = 1, MANY = 14] = process.argv.slice(2).map(Number),
    WIDTHS = [320, 340, 390, 640, 720],
    at = (g: Checked, w: number, k = 0) => layout(g, w, { look: LOOKS[k % LOOKS.length]!.look });
  const words = (L: Laid, k = 0): Word[] => wordsOf(L.svg, guess(LOOKS[k % LOOKS.length]!.look.wide)),
    flat = (t: string) => t.replace(/[\s\u00a0]+/g, " ").toLowerCase(),
    names = (g: Checked): string[] => {
      const all = new Set(g.data?.cols.flatMap((c) => c.levels ?? c.text ?? []));
      return (g.recipe.strongs?.length ? g.recipe.strongs : g.recipe.strong ? [g.recipe.strong] : []).filter((t) => all.has(t));
    };
  /** All a person can read without a second page: on the drawing, under it, behind the press, and what a press on each mark says, and the title over it. */
  const heard = (L: Laid, g: Checked) => {
    const marks =
      L.hits.x.length > 1200
        ? []
        : L.hits.x.flatMap((_, i) => {
            const q = L.hits.read(i);
            return [q.title, ...q.rows.map((r) => r.text)];
          });
    return flat([...words(L).map((t) => t.t), ...L.said, ...L.more, ...marks, fill(g.recipe.title, g.recipe)].join(" "));
  };
  const spoken = (t: string) =>
    flat(t)
      .split(" ")
      .map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d%]+$/gu, ""))
      .filter((w) => w.length > 2);

  /* ---------------- hundreds of made-up graphs ---------------- */
  {
    const wrong: string[] = [],
      lost: string[] = [],
      drawnOf: Record<string, number> = {},
      colour: string[] = [];
    let n = 0;
    const one = (id: string, g: Checked, k: number) => {
      // The five widths the page draws, and one nobody chose: a line that ends within half a pixel of its room once stopped a drawing.
      for (const w of [...WIDTHS, 290 + ((k * 7919 + id.length * 1049 + id.charCodeAt(id.length - 2) * 613) % 60000) / 100]) {
        const L = at(g, w, k),
          tag = `${id} at ${w} in ${LOOKS[k % LOOKS.length]!.name}`,
          wide = LOOKS[k % LOOKS.length]!.look.wide;
        n++;
        for (const t of [...faults(L, wide), ...covered(L, wide)]) wrong.push(`${tag}: ${t}`);
        // Among few marks no words lie over any. A line that joins words to an average may pass its own readings; one in a cloud passes none.
        for (const t of smudged(L, wide)) if (t.includes("lies over") || /cloud|field|points/.test(id)) wrong.push(`${tag}: ${t}`);
        const far = [...L.hits.x].findIndex((x, i) => !(x >= 1 && x <= L.width - 1 && L.hits.y[i]! >= 0 && L.hits.y[i]! <= L.height));
        if (far >= 0) wrong.push(`${tag}: a mark at ${Math.round(L.hits.x[far]!)},${Math.round(L.hits.y[far]!)} is off the picture`);
        const all = heard(L, g),
          r = g.recipe,
          says = r.note ? spoken(fill(r.note, r)) : [];
        for (const t of says)
          if (!all.includes(t)) {
            lost.push(`${tag}: the note's word "${t}"`);
            break;
          }
        for (const s of names(g))
          for (const t of spoken(s))
            if (!all.includes(t)) {
              lost.push(`${tag}: "${s}", which is picked out`);
              break;
            }
        const told = [...L.said, ...L.more].join(" ");
        if (
          /\b(?:black|white|gr[ea]y|green|mint|jade|dark|darker|light|lighter|pale|paler|colou?r(?:ed)?)\b/i.test(
            told.replace(/[\u201c"][^"\u201d]*["\u201d]/g, ""),
          ) &&
          !/light|dark|gr[ea]y|white|black|green/i.test(
            JSON.stringify([r.names, r.title, r.note, r.strongs, r.strong, g.data?.cols.flatMap((c) => c.levels ?? [])]),
          )
        )
          colour.push(`${tag}: ${told}`);
      }
      drawnOf[id.replace(/ \d+$/, "")] = (drawnOf[id.replace(/ \d+$/, "")] ?? 0) + 1;
    };
    for (const kind of KINDS)
      for (let s = FIRST; s < FIRST + MANY; s++) {
        const g = roll(kind, s);
        if (g) one(`${kind} ${s}`, g, s);
      }
    Object.entries(made()).forEach(([id, g], i) => one(id, g, i));
    const recipes = Object.values(drawnOf).reduce((a, b) => a + b, 0);
    is(`hundreds of made-up graphs were drawn (${recipes}, ${n} drawings)`, recipes >= (MANY >= 14 ? 300 : 1), JSON.stringify(drawnOf));
    is(
      "no words overlap, pass an edge, lie under a line or over a mark, and no joining line crosses a line of the picture",
      !wrong.length,
      `${wrong.length}: ${wrong.slice(0, 6).join("\n     ")}`,
    );
    is(
      "the note and every name picked out are on the page, under it or one press away",
      !lost.length,
      `${lost.length}: ${lost.slice(0, 6).join("\n     ")}`,
    );
    is("no line under a graph names a colour", !colour.length, colour.slice(0, 4).join("\n     "));
  }

  /* ---------------- reading a drawing ---------------- */
  const small = (a: Partial<Ans> & Pick<Ans, "kind" | "measure" | "rows">): Checked =>
    fromRows({
      finding: "",
      across: [],
      acrossName: "",
      rowIs: "row",
      from: "",
      strong: [],
      limit: { value: "", name: "" },
      title: "One of them won",
      note: { text: "", on: "", at: "" },
      tested: "",
      ...a,
    })!;
  const rowsOf = (list: [string, ...string[]][]) => list.map(([name, ...values]) => ({ name, values })),
    G = made();
  type Found = { x: number; y: number; w: number; h: number; from: number; to: number };
  /** Where a phrase stands on the drawing, over as many lines as it was broken into. */
  function phrase(T: Word[], text: string): Found | null {
    const want = flat(text).trim();
    let best: Found | null = null;
    T.forEach((_, i) => {
      let got = "";
      for (let j = i; j < Math.min(T.length, i + 9); j++) {
        got = `${got} ${flat(T[j]!.t)}`.trim();
        if (!got.includes(want)) continue;
        const q = T.slice(i, j + 1),
          x = Math.min(...q.map((k) => k.x)),
          y = Math.min(...q.map((k) => k.y));
        if (!best || j - i <= best.to - best.from)
          best = { x, y, w: Math.max(...q.map((k) => k.x + k.w)) - x, h: Math.max(...q.map((k) => k.y + k.h)) - y, from: i, to: j };
        break;
      }
    });
    return best;
  }
  const off = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
    Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
  /** The page read as a person does: left to right, a row at a time. */
  const acrossPage = (T: Word[]) => {
    const left = [...T].sort((a, b) => a.y + a.h - b.y - b.h),
      out: string[] = [];
    while (left.length) {
      const a = left.shift()!,
        row = [a, ...left.filter((t) => Math.abs(t.y + t.h - a.y - a.h) < 10)];
      for (const t of row.slice(1)) left.splice(left.indexOf(t), 1);
      out.push(
        row
          .sort((p, q) => p.x - q.x)
          .map((t) => t.t)
          .join(" "),
      );
    }
    return out.join(" | ");
  };
  /** The first mark whose reading holds every one of these. */
  const markOf = (L: Laid, ...has: string[]) =>
    L.hits.x.findIndex((_, i) => {
      const q = L.hits.read(i),
        t = flat([q.title, ...q.rows.map((r) => r.text)].join(", "));
      return has.every((h) => t.includes(flat(h)));
    });
  const large = (T: Word[]) => T.filter((t) => /gx-f/.test(t.cls) && t.size >= 20).map((t) => t.t),
    digits = (t: string) => t.replace(/[^\d.]/g, "");

  /* 1. The note stands by its own point, or is joined to it, or goes under the graph with its row's name in front. */
  {
    const bad: string[] = [];
    let beside = 0,
      below = 0;
    for (const [id, a] of Object.entries(SMALL))
      for (const w of [340, 390, 640, 720])
        LOOKS.forEach((_, k) => {
          if (!a.note.text || !a.note.on) return;
          const g = G[id]!,
            L = at(g, w, k),
            T = words(L, k),
            b = phrase(T, a.note.text),
            tag = `${id} at ${w} in ${LOOKS[k]!.name}`;
          if (!b) {
            if (!flat([...L.said, ...L.more].join(" ")).includes(flat(a.note.text)) && !T.some((t) => /…/.test(t.t))) {
              const l = flat(a.note.text).split(" ").slice(-3).join(" ");
              if (!phrase(T, l)) bad.push(`${tag}: "${a.note.text}" isn't on the page`);
            }
            return;
          }
          // Under the graph it opens with its row's name.
          if (
            b.y > Math.max(...L.hits.y) + 20 &&
            flat(
              T.slice(Math.max(0, b.from - 3), b.to + 1)
                .filter((t) => t.y > b.y - 40 && !/gx-tk/.test(t.cls))
                .map((t) => t.t)
                .join(" "),
            ).startsWith(flat(a.note.on))
          ) {
            below++;
            return;
          }
          const i = markOf(L, a.note.on, ...(a.note.at ? [a.note.at] : [])),
            j = i >= 0 ? i : a.rows.length < 2 ? markOf(L, a.note.at) : markOf(L, a.note.on);
          if (j < 0) {
            bad.push(`${tag}: no mark says ${a.note.on}`);
            return;
          }
          const x = L.hits.x[j]!,
            y = L.hits.y[j]!,
            /* Where the title is about the whole line, the note's point has its number over the note in ordinary weight. */ own =
              a.kind === "lines" ? digits(a.rows.find((r) => r.name === a.note.on)?.values[a.across.indexOf(a.note.at)] ?? "") : "",
            whole = T.filter(
              (t, n) =>
                n >= b.from - 2 &&
                n < b.from &&
                (/gx-f|gx-b/.test(t.cls) || (!!own && digits(t.t) === own)) &&
                t.x < b.x + b.w + 12 &&
                t.x + t.w > b.x - 12 &&
                t.y < b.y + b.h + 12 &&
                t.y + t.h > b.y - 24,
            ).reduce(
              (q, t) => ({
                x: Math.min(q.x, t.x),
                y: Math.min(q.y, t.y),
                w: Math.max(q.x + q.w, t.x + t.w) - Math.min(q.x, t.x),
                h: Math.max(q.y + q.h, t.y + t.h) - Math.min(q.y, t.y),
              }),
              b as { x: number; y: number; w: number; h: number },
            ),
            rowsForm = ["dots", "pairs", "shares"].includes(a.kind);
          const joined = linesOf(L.svg)
            .filter((q) => /gx-lead/.test(q.cls))
            .some((q) =>
              q.at.some(
                ([p, r, s, t1]) =>
                  (Math.hypot(p - x, r - y) < 16 && off(whole, s, t1) < 16) || (Math.hypot(s - x, t1 - y) < 16 && off(whole, p, r) < 16),
              ),
            );
          const near = rowsForm
            ? Math.abs(b.y - y) < 64 && Math.abs(b.y + b.h - y) < 96
            : off(whole, x, y) < 26 || (a.kind === "lines" && b.x > x && off(b, x, y) < 200 && b.x + b.w > L.width - 190);
          if (near || joined) beside++;
          else bad.push(`${tag}: "${a.note.text}" is ${Math.round(off(whole, x, y))} from its point`);
        });
    is(
      `1. a note stands by its own point (${beside}), or under the graph with its row's name (${below})`,
      !bad.length && beside > 400,
      `${bad.length}: ${bad.slice(0, 8).join("\n     ")}`,
    );
  }

  /* 2. Two strong rows: both dark, both with their value large, and nobody else's row picked out. Two strong lines are never the same shade: the first one is dark and the other light. */
  {
    const bad: string[] = [];
    for (const [id, vals] of [
      ["s07", ["34", "33"]],
      ["s08", ["24.1", "17.9"]],
      ["s12", ["600+", "600+"]],
      ["s26", ["0", "0"]],
      ["s27", ["5", "6"]],
    ] as [string, string[]][])
      for (const w of [340, 720]) {
        const a = SMALL[id]!,
          L = at(G[id]!, w),
          T = words(L),
          big = large(T).map(digits),
          marks = L.hits.x.map((_, i) => ({
            t: flat([L.hits.read(i).title, ...L.hits.read(i).rows.map((r) => r.text)].join(", ")),
            sh: L.hits.shade[i],
          }));
        for (const v of vals) if (!big.includes(digits(v))) bad.push(`${id} at ${w}: ${v} isn't large (${big.join(", ")})`);
        if (vals[0] === vals[1] && big.filter((t) => t === digits(vals[0]!)).length < 2) bad.push(`${id} at ${w}: ${vals[0]} is large only once`);
        for (const n of a.strong) {
          const own = marks.filter((m) => m.t.includes(flat(n)));
          if (!own.length || !own.some((m) => m.sh === (a.kind === "lines" && n !== a.strong[0] ? "soft" : "strong")))
            bad.push(`${id} at ${w}: ${n} isn't picked out`);
          if (a.kind === "lines" && n !== a.strong[0] && own.some((m) => m.sh === "strong"))
            bad.push(`${id} at ${w}: ${n} is the same shade as ${a.strong[0]}`);
        }
        // The second mark of every pair is in the strong shade, as its column's key says, so there the bar between them tells the rows apart.
        if (a.kind !== "pairs")
          for (const r of a.rows)
            if (!a.strong.includes(r.name) && r.name !== a.note.on && marks.some((m) => m.t.includes(flat(r.name)) && m.sh === "strong"))
              bad.push(`${id} at ${w}: ${r.name} is picked out and shouldn't be`);
      }
    const d = at(G.d02!, 720),
      n = large(words(d));
    if (n.length < 2) bad.push(`d02: two averages large, not ${n.join(", ")}`);
    is(
      "2. two strong rows are both dark, two strong lines have a shade each, and both values are large",
      !bad.length,
      bad.slice(0, 6).join("\n     "),
    );
  }

  /* 3. A limit on the scale along the bottom is an upright line at its own step, with its name at its head. */
  {
    const bad: string[] = [],
      tickAt = (T: Word[], t: string) => {
        const q = T.filter((k) => k.t === t && /gx-tk/.test(k.cls)).sort((a, b) => b.y - a.y)[0];
        return q ? q.x + q.w / 2 : NaN;
      };
    for (const [id, lo, hi, name] of [
      ["s08", "12", "12", "Packet advice"],
      ["s15", "3", "4", "New keel fitted"],
    ] as const)
      for (const w of [320, 340, 640, 720]) {
        const L = at(G[id]!, w),
          T = words(L),
          up = linesOf(L.svg)
            .filter((q) => /gx-guide/.test(q.cls))
            .flatMap((q) => q.at)
            .filter((s) => Math.abs(s[0] - s[2]) < 0.1 && Math.abs(s[1] - s[3]) > 20),
          a = tickAt(T, lo),
          b = tickAt(T, hi),
          x = up[0]?.[0],
          p = phrase(T, name);
        if (x === undefined || Math.abs(x - (a + b) / 2) > 1.5)
          bad.push(`${id} at ${w}: the line is at ${x}, and ${lo} to ${hi} is ${Math.round(a)} to ${Math.round(b)}`);
        else if (
          !p ||
          Math.min(Math.abs(p.x - x), Math.abs(p.x + p.w - x), Math.abs(p.x + p.w / 2 - x)) > 14 ||
          p.y > Math.min(...up.map((s) => Math.min(s[1], s[3]))) + 30
        )
          bad.push(`${id} at ${w}: its name isn't at its head`);
      }
    is("3. an upright limit stands at its own step on a run, with its name at its head", !bad.length, bad.join("\n     "));
  }

  /* 4. Log scales, when the largest is more than 100 times the smallest or the steps multiply, said once. */
  {
    const bad: string[] = [],
      even = (v: number[]) => {
        const d = v.slice(1).map((q, i) => q - v[i]!);
        return d.length > 1 && Math.max(...d) - Math.min(...d) < 2;
      },
      once = (L: Laid) => ([...L.said, ...L.more].join(". ").match(/\b\d+ times (?:more|as|the)|doubles|log/gi) ?? []).length;
    for (const w of [340, 720]) {
      const up = at(G.s09!, w),
        T = words(up),
        ys = ["100", "1,000", "10,000", "100,000"].map((t) => T.find((k) => k.t === t)?.y ?? NaN);
      if (!even(ys) || once(up) !== 1) bad.push(`s09 at ${w}: ${ys.map(Math.round)}, said ${once(up)} times: ${up.said.join(". ")}`);
      const x = at(G.s10!, w),
        X = words(x),
        xs = ["0.1", "1", "10", "100", "1,000"].map((t) => {
          const q = X.filter((k) => k.t === t && /gx-tk/.test(k.cls)).sort((a, b) => b.y - a.y)[0];
          return q ? q.x + q.w / 2 : NaN;
        });
      if (!even(xs.slice(1, -1)) || once(x) !== 1) bad.push(`s10 at ${w}: ${xs.map(Math.round)}, said ${once(x)} times`);
      const many = small({
          kind: "lines",
          measure: "Time to sort, ms",
          across: ["32", "128", "512", "2048", "8192"],
          acrossName: "Cards in the pile",
          rows: rowsOf([
            ["Merge", "3", "7", "16", "39", "88"],
            ["Insertion", "2", "9", "31", "70", "96"],
          ]),
          strong: ["Merge"],
          title: "Merging stayed quick as the pile grew",
        }),
        m = at(many, w),
        M = words(m),
        ms = ["32", "128", "512", "2048", "8192"]
          .map((t) => {
            const q = M.find((k) => k.t.replace(",", "") === t);
            return q ? q.x + q.w / 2 : NaN;
          })
          .filter((v) => !Number.isNaN(v));
      if (ms.length < 3 || !even(ms)) bad.push(`steps that multiply, at ${w}: ${ms.map(Math.round)}`);
      const nil = small({
          kind: "lines",
          measure: "Beetles in a trap",
          across: ["1", "2", "3", "4"],
          acrossName: "Week",
          rows: rowsOf([
            ["Hedge", "0", "12", "160", "910"],
            ["Field", "1", "3", "2", "5"],
          ]),
          strong: ["Hedge"],
          title: "Beetles took to the hedge",
        }),
        z = at(nil, w);
      if (once(z)) bad.push(`a value of nothing has no place on a log scale, at ${w}`);
    }
    is("4. a log scale has ticks people can read and is said once, and never holds a value of nothing", !bad.length, bad.join("\n     "));
  }

  /* 5. A gap is a gap. */
  {
    const bad: string[] = [];
    for (const w of [340, 720]) {
      const L = at(G.s11!, w),
        T = words(L),
        x = (t: string) => {
          const q = T.find((k) => k.t === t && /gx-tk/.test(k.cls));
          return q ? q.x + q.w / 2 : NaN;
        },
        june = x("Jun");
      if (
        linesOf(L.svg)
          .filter((q) => /gx-run/.test(q.cls))
          .some((q) => q.at.some((s) => Math.min(s[0], s[2]) < june - 1 && Math.max(s[0], s[2]) > june + 1))
      )
        bad.push(`a line crosses June at ${w}`);
      if (!L.said.some((t) => /^No figures in June?$/.test(t))) bad.push(`June isn't said to be blank at ${w}: ${L.said.join(". ")}`);
    }
    const m = at(
      small({
        kind: "lines",
        measure: "River level, m",
        across: ["Jan", "Feb", "Mar", "Apr"],
        acrossName: "Month",
        rows: rowsOf([["River level", "1.2", "", "2.4", "1.9"]]),
        title: "The river was highest in March",
      }),
      340,
    );
    if (!m.said.includes("No readings in February")) bad.push(`a measured month: ${m.said.join(". ")}`);
    is("5. no line across a month with no figure, and it is said in words", !bad.length, bad.join("\n     "));
  }

  /* 6. Every value as its source writes it. */
  {
    const bad: string[] = [],
      has = (id: string, w: number, want: string[], not?: RegExp) => {
        const T = words(at(G[id]!, w)).map((t) => t.t),
          left = [...T];
        for (const v of want) {
          const k = left.indexOf(v);
          if (k < 0) bad.push(`${id} at ${w}: no "${v}" in ${T.join(" | ")}`);
          else left.splice(k, 1);
        }
        if (not && T.some((t) => not.test(t))) bad.push(`${id} at ${w}: ${T.find((t) => not.test(t))}`);
      };
    for (const w of [340, 720]) {
      has("s12", w, ["600+ N", "600+ N", "<0.1", "95.5", "480"]);
      has("s05", w, ["3.1", "8.6", "4,120", "5.0"]);
      has("s13", w, ["\u22121.8%", "\u22123.0%", "\u221212.4%", "6.5%"], /(?<!\u2212)\b12\.4%/);
      has("s14", w, ["9.1%", "4.0%", "1.8%"], /[\u2212-]\d/);
    }
    is(
      "6. values are printed as the source writes them, with a minus only where the measure doesn't already say loss",
      !bad.length,
      bad.slice(0, 5).join("\n     "),
    );
  }

  /* 7. Upside down where less is more, and the scale says so. */
  {
    const bad: string[] = [],
      star = small({
        kind: "lines",
        measure: "Magnitude",
        across: ["1", "2", "3", "4", "5"],
        acrossName: "Night",
        rows: rowsOf([["Star", "8.1", "8.4", "9.2", "8.5", "8.1"]]),
        strong: ["Star"],
        title: "The star dimmed on the third night",
      });
    for (const w of [340, 720])
      for (const [g, top, foot, say] of [
        [G.s15!, "1", "9", /first at the top/],
        [star, "", "", /brightest at the top/],
      ] as const) {
        const L = at(g, w),
          T = words(L),
          y = (t: string) => T.filter((k) => k.t === t && k.x < 40).sort((a, b) => a.y - b.y)[0]?.y ?? NaN,
          axis = flat(
            T.slice(0, 3)
              .map((t) => t.t)
              .join(" "),
          );
        if (!say.test(axis)) bad.push(`at ${w} the scale says "${axis}"`);
        if (top && !(y(top) < y(foot))) bad.push(`at ${w} ${top} isn't above ${foot}`);
        if (!top) {
          const hi = markOf(L, "8.1"),
            lo = markOf(L, "9.2");
          if (!(L.hits.y[hi]! < L.hits.y[lo]!)) bad.push(`at ${w} the brightest night isn't at the top`);
        }
      }
    is("7. a scale where less is more is drawn upside down and says so", !bad.length, bad.join("\n     "));
  }

  /* 8. Shares: the count beside the percentage, a scale that ends near the largest, and no circle for each case where the wholes differ (12, 12 and 11 testers), since the longer row of circles would then be no larger share. */
  {
    const bad: string[] = [];
    for (const w of [340, 640, 720]) {
      const L = at(G.s16!, w),
        T = words(L).map((t) => t.t),
        ticks1 = T.filter((t) => /^\d+%$/.test(t)).map((t) => parseFloat(t));
      for (const c of ["96 of 3,204", "71 of 6,480", "22 of 1,130", "4 of 5,012"]) if (!T.join(" ").includes(c)) bad.push(`s16 at ${w}: no "${c}"`);
      /* The axis prints its own end, so no line under the graph says it a second time. */ if (
        ![4, 5].includes(Math.max(...ticks1)) ||
        L.said.some((t) => /scale ends/.test(t))
      )
        bad.push(`s16 at ${w}: the scale runs to ${Math.max(...ticks1)}%: ${L.said.join(". ")}`);
      const each = at(G.s17!, w),
        open = (each.svg.match(/<circle class="gx-open"/g) ?? []).length;
      if (each.hits.x.length !== 3 || open !== 0)
        bad.push(`s17 at ${w}: ${each.hits.x.length} dots, ${open} of them open, for 12, 12 and 11 testers`);
      const t17 = acrossPage(words(each));
      if (!/\b9 of 12\b/.test(t17) || !/\b3 of 12\b/.test(t17) || !/\b6 of 11\b/.test(t17)) bad.push(`s17 at ${w}: ${t17}`);
    }
    is(
      "8. shares print their counts, end their scale near the largest and are drawn by their share where the wholes differ",
      !bad.length,
      bad.slice(0, 5).join("\n     "),
    );
  }

  /* 9 is the sweep at the top. One more: the tightest words there are, at every step of a face's width. */
  {
    const bad: string[] = [],
      tight = [G.s16!, G.s20!, G.s23!, G.s24!, G.d03!, G.d13!],
      base = LOOKS[0]!.look;
    for (const w of [320, 390])
      for (let k = 0; k <= 28; k += 4)
        for (const [i, g] of tight.entries()) {
          const L = layout(g, w, { look: { ...base, wide: 1 + k / 100 } });
          for (const t of faults(L, 1 + k / 100)) bad.push(`${i} at ${w}, ${1 + k / 100} wide: ${t}`);
        }
    is(
      "9. nothing touches at any width of face, and a scale's name keeps room for both its lines",
      !bad.length,
      `${bad.length}: ${bad.slice(0, 5).join("\n     ")}`,
    );
  }

  /* 10. Titles break well. */
  {
    const bad: string[] = [],
      head = (title: string) =>
        /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(figure({ ...G.s06!, recipe: { ...G.s06!.recipe, title } }, [340], { id: "t" }).html)![1]!;
    for (const [t, whole] of [
      ["Setting glue for a 28-day test cost 3 days", ["28-day", "3 days"]],
      ["Loaves kept for 4 days lost 11 g of water each", ["4 days", "11 g"]],
      ["Only 5 of 9 buses ran inside 12 minutes", ["5 of 9", "12 minutes"]],
      ["The rope held 46 kN before it gave", ["46 kN"]],
      ["Boiling took two minutes longer at 1,400 m", ["two minutes", "1,400 m"]],
      ["Prices rose by £3.20 in a week", ["£3.20"]],
      ["A 7-point lead became 2 by May", ["7-point"]],
      ["Rents fell 4.6% in Room 12", ["Room 12"]],
    ] as [string, string[]][]) {
      const h = head(t),
        keep = [...h.matchAll(/<span class="gx-keep">([^<]*)<\/span>/g)].map((q) => q[1]!),
        text = h.replace(/<[^>]+>/g, "").replace(/&#39;/g, "'");
      for (const q of whole)
        if (!(q.includes(" ") ? text.includes(q.replace(/ /g, "\u00a0")) : q.includes("-") ? keep.includes(q) : text.includes(q)))
          bad.push(`"${q}" can be broken in "${text}"`);
      const last = /([ \u00a0])(\S+)$/.exec(text)!;
      if (last[2]!.length <= 6 && last[1] !== "\u00a0") bad.push(`"${last[2]}" can stand alone at the end of "${text}"`);
    }
    if (!/\.gx-keep\{[^}]*white-space:nowrap/.test(GRAPH_CSS.replace(/\s*([{}:;,])\s*/g, "$1")))
      bad.push("the stylesheet doesn't keep a hyphened word whole");
    is("10. a title never breaks inside a number and its unit, and no short word stands alone on its last line", !bad.length, bad.join("\n     "));
  }

  /* 11. "Tested" is a whole phrase or it isn't there. */
  {
    const bad: string[] = [];
    let whole = 0,
      left = 0;
    const long = [
      "Weighed five times with 20 g masses, 2019 to 2024, in 14 rooms. Two people read each scale without seeing the other's number, and the scale was set to zero between readings.",
      "Rows 3, 7 and 12 of the plan, with 6 plants in each, watered at 8 am, 1 pm and 6 pm by whoever was on the rota that week, from March to the end of May.",
      "Six of each.",
    ];
    for (const g of Object.values(G))
      for (const tested of long) {
        const said = /<p data-tested>([\s\S]*?)<\/p>/
          .exec(figure({ ...g, recipe: { ...g.recipe, tested } }, [720], { id: "u" }).html)?.[1]
          ?.replace(/&#39;|\u2019/g, "'");
        if (!said) {
          left++;
          continue;
        }
        whole++;
        if (![tested, ...tested.split(/(?<=\.) /)].some((t) => flat(t) === flat(said))) bad.push(`"${said}"`);
      }
    is(
      `11. the test line is one of its own whole sentences (${whole}) or isn't there (${left})`,
      !bad.length && whole > 40,
      [...new Set(bad)].slice(0, 5).join("\n     "),
    );
  }

  /* 12. Rows keep the order of a scale, others go by size. Stems start at nothing, or there are none. */
  {
    const bad: string[] = [],
      down = (g: Checked, w: number, list: string[]) => {
        const T = words(at(g, w));
        return list
          .map((n) => ({ n, y: phrase(T, n)?.y ?? NaN }))
          .sort((a, b) => a.y - b.y)
          .map((q) => q.n);
      };
    for (const list of [
      ["0%", "1%", "2%", "5%"],
      ["20 s", "40 s", "60 s"],
      ["p50", "p75", "p90", "p99"],
      ["No salt", "5 g", "10 g", "20 g"],
    ])
      for (const w of [340, 720]) {
        const g = small({
            kind: "dots",
            measure: "Loaf height, mm",
            rows: rowsOf(list.map((n, i) => [n, String([84, 112, 97, 71][i])])),
            title: "The height peaked early",
          }),
          got = down(g, w, list);
        if (got.join() !== list.join()) bad.push(`${list.join(", ")} came as ${got.join(", ")} at ${w}`);
      }
    const free = [
      ["Kelp", "14"],
      ["Wrack", "52"],
      ["Dulse", "9"],
      ["Laver", "33"],
    ] as [string, string][];
    for (const w of [340, 720]) {
      const got = down(
        small({ kind: "dots", measure: "Shells", rows: rowsOf(free), title: "Wrack hid the most shells", strong: ["Wrack"] }),
        w,
        free.map((q) => q[0]),
      );
      if (got.join() !== "Wrack,Laver,Kelp,Dulse") bad.push(`rows with no order of their own came as ${got.join(", ")} at ${w}`);
    }
    const stems = (L: Laid) =>
      linesOf(L.svg)
        .filter((q) => /gx-hair/.test(q.cls))
        .flatMap((q) => q.at)
        .filter((s) => Math.abs(s[1] - s[3]) < 0.1 && Math.abs(s[0] - s[2]) > 6);
    for (const w of [340, 720]) {
      const L = at(small({ kind: "dots", measure: "Shells", rows: rowsOf(free), title: "Wrack hid the most shells" }), w),
        st = stems(L)
          .map((s) => [Math.min(s[0], s[2]), Math.abs(s[2] - s[0])] as const)
          .sort((a, b) => b[1] - a[1]),
        per = [52, 33, 14, 9].map((v, i) => (st[i]?.[1] ?? 0) / v);
      if (st.length !== 4 || Math.max(...st.map((q) => q[0])) - Math.min(...st.map((q) => q[0])) > 0.6 || Math.max(...per) / Math.min(...per) > 1.12)
        bad.push(`stems at ${w}: ${st.map((q) => q.map(Math.round)).join(" ")}`);
      const close = at(
        small({
          kind: "dots",
          measure: "Boiling point, °C",
          rows: rowsOf([
            ["Sea level", "99.9"],
            ["Village", "98.4"],
            ["Hut", "96.8"],
          ]),
          title: "Water boiled cooler at the hut",
        }),
        w,
      );
      if (stems(close).length || !close.said.some((t) => /starts (?:above zero|at)/.test(t)))
        bad.push(`a scale that starts above zero, at ${w}: ${stems(close).length} stems, "${close.said.join(". ")}"`);
    }
    is("12. a scale keeps its order, other rows go by size, and a stem starts at zero or isn't drawn", !bad.length, bad.slice(0, 6).join("\n     "));
  }

  /* 13. Long names: a second line before they are cut, codes only as the last resort, and the full name always within reach. */
  {
    const bad: string[] = [];
    for (const [id, a] of [
      ["s01", SMALL.s01!],
      ["s20", SMALL.s20!],
      ["s02", SMALL.s02!],
      ["s23", SMALL.s23!],
    ] as const)
      for (const w of [320, 340, 640, 720]) {
        const L = at(G[id]!, w),
          T = words(L),
          cut = T.filter((t) => t.t.endsWith("\u2026"));
        for (const t of cut)
          if (!T.some((o) => o !== t && Math.abs(o.x - t.x) < 40 && t.y - o.y > 5 && t.y - o.y < 24))
            bad.push(`${id} at ${w}: "${t.t}" is cut on its first line`);
        for (const r of a.rows)
          if (!phrase(T, r.name) && !cut.length && markOf(L, r.name) < 0 && !flat(L.more.join(" ")).includes(flat(r.name)))
            bad.push(`${id} at ${w}: ${r.name} is nowhere`);
          else if (!phrase(T, r.name) && markOf(L, r.name) < 0) bad.push(`${id} at ${w}: no press says ${r.name} whole`);
      }
    const T = words(at(G.s20!, 340));
    if (!phrase(T, "T3 Yard tank by the milking parlour")) bad.push("the picked-out tank has lost its name at 340");
    is("13. long names take a second line before they are cut, and a press says each one whole", !bad.length, bad.slice(0, 6).join("\n     "));
  }

  /* 14. Every reading with its average: the readings small, the average a clear mark with its number, each named once. */
  {
    const bad: string[] = [],
      size = (svg: string, shade: string) =>
        Math.max(
          0,
          ...[...svg.matchAll(/<use [^>]*class="([^"]*)"[^>]*style="--w:([\d.]+)px"/g)].filter((q) => q[1]!.includes(shade)).map((q) => Number(q[2])),
        );
    for (const [id, n] of [
      ["d01", 72],
      ["d03", 76],
      ["d04", 50],
      ["d05", 80],
      ["d10", 84],
    ] as const)
      for (const w of [340, 720]) {
        const L = at(G[id]!, w),
          T = words(L),
          all = T.map((t) => t.t).join(" | "),
          r = G[id]!.recipe,
          own = r.facts.filter((f) => f.kind === "mean"),
          told = [...L.said, ...L.more].join(". ");
        if (L.hits.x.length < n) bad.push(`${id} at ${w}: ${L.hits.x.length} of ${n} readings`);
        const times1 = (told.match(/\baverages?\b/gi) ?? []).length + T.filter((t) => t.t === "average").length;
        if (times1 !== 1) bad.push(`${id} at ${w}: averages are named ${times1} times: ${told}`);
        if (["d01", "d03", "d10"].includes(id))
          for (const f of own) {
            const v = digits(f.text),
              k = T.filter((t) => digits(t.t) === v && !/gx-tk/.test(t.cls)).length;
            if (k !== 1) bad.push(`${id} at ${w}: ${f.text} stands ${k} times in ${all}`);
          }
        if (size(L.svg, "gx-soft") > (w < 480 ? 7.5 : 8.5)) bad.push(`${id} at ${w}: a reading is ${size(L.svg, "gx-soft")} wide`);
        const bold = Math.max(...T.filter((t) => /gx-f|gx-b/.test(t.cls) && /\d/.test(t.t)).map((t) => t.size));
        if (bold < 20) bad.push(`${id} at ${w}: no average is large`);
      }
    is("14. every reading is drawn small with its group's average clear, numbered and named once", !bad.length, bad.slice(0, 6).join("\n     "));
  }

  /* What Part B hands over: averages of columns on years and days, stretches with names of their own, and columns on a scale where less is more. */
  {
    const bad: string[] = [],
      stray: string[] = [];
    let ends = 0,
      near = 0;
    for (const kind of ["deep dates", "deep columns", "deep stars"])
      for (let s = 1; s <= 24; s++)
        for (const w of [340, 720]) {
          const g = roll(kind, s)!,
            r = g.recipe,
            L = at(g, w),
            T = words(L),
            tag = `${kind} ${s} at ${w}`,
            A = [...L.hits.x].flatMap((x, i) => {
              const q = L.hits.read(i);
              return /^(?:Average|Median), /.test(q.rows[0]?.text ?? "")
                ? [{ x, y: L.hits.y[i]!, v: digits(q.title), who: q.rows[0]!.text.split(", ")[1]! }]
                : [];
            });
          if (!A.length) continue;
          const by = g.data!.cols.find((c) => c.name === r.by),
            right = Math.max(...A.map((a) => a.x)),
            joined = linesOf(L.svg)
              .filter((q) => /gx-lead/.test(q.cls))
              .flatMap((q) => q.at);
          // Every line says its last average, by its name.
          if (by?.levels)
            for (const n of by.levels) {
              const own = A.filter((a) => a.who === n || r.names[n] === a.who).sort((a, b) => b.x - a.x)[0];
              if (!own || own.x < right - 1) continue;
              ends++;
              if (!T.some((t) => digits(t.t) === own.v && t.x > right)) bad.push(`${tag}: ${n} ends at ${own.v}, which isn't printed`);
            }
          // A number in the plot stands nearer to its own average than to any other, or has a line to it.
          for (const t of T) {
            if (!/gx-b|gx-f/.test(t.cls) || t.x > right || !/^[\u2212\d.,]+$/.test(t.t)) continue;
            const all = A.map((a) => ({ ...a, d: off(t, a.x, a.y) })).sort((a, b) => a.d - b.d),
              own = all.find((a) => a.v === digits(t.t));
            if (!own) continue;
            near++;
            if (
              own.d > all[0]!.d + 0.5 &&
              !joined.some((q) => Math.min(Math.hypot(q[0] - own.x, q[1] - own.y), Math.hypot(q[2] - own.x, q[3] - own.y)) < 14)
            )
              stray.push(`${tag}: ${t.t} stands by ${all[0]!.v}, ${Math.round(all[0]!.d)} off, and its own mark is ${Math.round(own.d)} off`);
          }
          if (
            kind === "deep stars" &&
            !/brightest at the top/.test(
              flat(
                T.slice(0, 4)
                  .map((t) => t.t)
                  .join(" "),
              ),
            )
          )
            bad.push(`${tag}: the scale doesn't say which way up it is`);
        }
    is(
      `every line of averages says its last one by its name (${ends}), and a scale of magnitudes says which way up it is`,
      ends > 100 && !bad.length,
      bad.slice(0, 6).join("\n     "),
    );
    is(`a number stands by its own average (${near})`, near > 100 && !stray.length, `${stray.length}: ${stray.slice(0, 6).join("\n     ")}`);
    const nameless: string[] = [];
    for (let s = 1; s <= 24; s++)
      for (const w of [340, 720]) {
        const g = roll("deep stretches", s)!,
          r = g.recipe,
          L = at(g, w),
          T = words(L),
          all = flat([...T.map((t) => t.t), ...L.said].join(" "));
        for (const id of r.steps ?? []) {
          const f = r.facts.find((q) => q.id === id)!;
          if (!all.includes(flat(f.text)) || (r.names[id] && !all.includes(flat(r.names[id]!))))
            nameless.push(`stretches ${s} at ${w}: ${r.names[id] ?? id}, ${f.text}`);
        }
      }
    is(
      "every level line has its number and the name of its stretch",
      !nameless.length,
      `${nameless.length}: ${nameless.slice(0, 6).join("\n     ")}`,
    );
  }

  /* Long files: a scale turned over in every form, dates that say their year, a window that hides nothing, and marks that stay fine. */
  {
    const flipped: string[] = [],
      undated: string[] = [],
      under: string[] = [],
      thick: string[] = [];
    let turned = 0,
      dated = 0,
      moments = 0,
      windows = 0;
    for (const kind of ["deep curve", "deep field", "deep time", "deep hours", "deep calendar", "deep dated", "deep dates"])
      for (let s = 1; s <= (kind === "deep curve" ? 30 : 12); s++)
        for (const w of [340, 720]) {
          const g = roll(kind, s)!,
            r = g.recipe,
            L = at(g, w),
            T = words(L),
            tag = `${kind} ${s} at ${w}`,
            xc = g.data!.cols.find((c) => c.name === r.x),
            z = L.zoom,
            row = T.filter((q) => /gx-tk/.test(q.cls)),
            ticks = row
              .filter(
                (q) =>
                  q.x + q.w < 56 &&
                  row.filter((k) => Math.abs(k.y - q.y) < 3).length < 2 &&
                  /^[\u2212\d.,]+$/.test(q.t) &&
                  (!z || q.y > z.strip.y + z.strip.h),
              )
              .sort((a, b) => a.y - b.y)
              .map((q) => Number(q.t.replace("\u2212", "-").replace(/,/g, "")));
          if (r.flip) {
            turned++;
            if (
              !/brightest at the top/.test(
                flat(
                  T.filter((q) => !/gx-tk/.test(q.cls))
                    .map((q) => q.t)
                    .join(" "),
                ),
              )
            )
              flipped.push(`${tag}: it doesn't say which way up it is`);
            if (ticks.length > 1 && !ticks.every((v, i) => !i || v > ticks[i - 1]!)) flipped.push(`${tag}: ${ticks.join(", ")} down the page`);
          }
          if (xc?.type !== "date") continue;
          const v = xc.v!.filter((q): q is number => q !== null),
            days = v.reduce((a, b) => Math.max(a, b)) - v.reduce((a, b) => Math.min(a, b));
          dated++;
          if (!T.some((q) => /\b(?:1[5-9]|20)\d\d\b/.test(q.t))) undated.push(`${tag}: no year anywhere on the page`);
          if (days > 1 && v.some((q) => q % 1)) {
            moments++;
            const q = L.hits.read(L.hits.x.length >> 1),
              all = [q.title, ...q.rows.map((k) => k.text)].join(" ");
            if (!/\d{1,2} [A-Z][a-z]+ \d{4}, \d\d:\d\d/.test(all)) undated.push(`${tag}: a press says "${all}"`);
          }
          if (z) {
            windows++;
            const px = (q: number) => z.strip.x + ((q - z.lo) / (z.hi - z.lo)) * z.strip.w,
              mid = (px(z.window[0]) + px(z.window[1])) / 2,
              grip = { x: mid - 29, y: z.strip.y + z.strip.h - 15, w: 58, h: 34 };
            for (const q of T)
              if (q.x < grip.x + grip.w && q.x + q.w > grip.x && q.y < grip.y + grip.h && q.y + q.h > grip.y)
                under.push(`${tag}: "${q.t}" lies under the handle`);
          }
        }
    is(
      `a scale where less is more is turned over in long runs and clouds too (${turned})`,
      turned > 20 && !flipped.length,
      flipped.slice(0, 5).join("\n     "),
    );
    is(
      `a date scale says its year, and a press on a timed reading says its day (${dated}, ${moments} timed)`,
      dated > 60 && moments > 5 && !undated.length,
      undated.slice(0, 5).join("\n     "),
    );
    is(`no date lies under the handle of an opened window (${windows})`, windows > 5 && !under.length, under.slice(0, 5).join("\n     "));
    // Eighteen pixels across, and twenty-four on a wide page where twelve people or fewer in up to three rows are all there is.
    const few = (s: number) => {
      const g = roll("small shares", s)!,
        c = shareCells(new Graph(g.recipe, g.data!));
      return c.length <= 3 && Math.max(...c.map((q) => q.b)) <= 12;
    };
    let larger = 0;
    for (let s = 1; s <= 16; s++)
      for (const w of [320, 340, 640, 720]) {
        const L = at(roll("small shares", s)!, w);
        if (few(s) && w >= 640) larger++;
        for (const q of L.svg.matchAll(/<circle class="gx-open"[^>]* r="([\d.]+)"/g))
          if (Number(q[1]) > (few(s) && w >= 640 ? 12 : 9)) thick.push(`shares ${s} at ${w}: a dot ${2 * Number(q[1])} wide`);
      }
    is(
      `a person's dot in a share is never a blob (${larger} drawings of a few people)`,
      !thick.length && larger > 0,
      [...new Set(thick)].slice(0, 5).join("\n     "),
    );
  }

  /* ---------------- a gap, a jump and a name ---------------- */
  {
    const q = dice(907),
      each = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i)),
      mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length,
      leads = (L: Laid) =>
        linesOf(L.svg)
          .filter((p) => /gx-lead/.test(p.cls))
          .flatMap((p) => p.at),
      text1 = (g: Checked) => fill(g.recipe.note!, g.recipe);
    // Two averages that hardly differ: the words stand between the two rows, with no line to any one reading.
    const H = ["Quiet hall", "Loud hall"],
      soup = each(80, (i) => 312 + (i < 40 ? 0 : 3) + q.bell() * 38),
      A = rows(
        num("Soup", soup, 0, "g"),
        group(
          "Hall",
          soup.map((_, i) => H[i < 40 ? 0 : 1]!),
          H,
        ),
      ),
      apart = mean(A.cols[0]!.v!.slice(40) as number[]) - mean(A.cols[0]!.v!.slice(0, 40) as number[]);
    const between: Checked = {
        data: A,
        recipe: recipe({
          form: "nothing",
          y: ["Soup"],
          by: "Hall",
          centre: "mean",
          title: "Noise made no difference to how much soup people ate",
          mark: "F1",
          note: "{F1} g apart",
          names: { Soup: "Soup eaten, g", Hall: "Hall", row: "diner" },
          facts: [
            gap("F1", ["Soup", "Hall"], apart, String(Math.round(Math.abs(apart)))),
            fact(A, "F2", "mean", "Soup", `Hall = ${H[0]}`, { dp: 0 }),
            fact(A, "F3", "mean", "Soup", `Hall = ${H[1]}`, { dp: 0 }),
          ],
        }),
      },
      loose: string[] = [];
    for (const w of [320, 340, 390, 640, 720])
      LOOKS.forEach(({ name }, k) => {
        const L = at(between, w, k),
          b = phrase(words(L, k), text1(between)),
          of = (n: number) => [...L.hits.x.keys()].filter((i) => (i < 40 ? 0 : 1) === n).map((i) => L.hits.y[i]!);
        if (leads(L).length) loose.push(`${w} in ${name}: a line joins it to a reading`);
        if (!b) loose.push(`${w} in ${name}: not on the picture`);
        else if (b.y + b.h < Math.min(...of(0)) || b.y > Math.max(...of(1)))
          loose.push(`${w} in ${name}: at ${Math.round(b.y)}, outside the two rows`);
      });
    is("the words for a gap between two averages stand between them, joined to no one reading", !loose.length, loose.slice(0, 5).join("\n     "));
    // Two lines through time. A gap between them is joined after the change; a change along one of them at that line's end.
    const T1 = ["Lanes later", "Lanes now"],
      Q = each(16, (i) => new Date(Date.UTC(2019, i * 3, 1)).toISOString().slice(0, 10)),
      c = Q.flatMap((t, i) =>
        each(12, (j) => ({ t, g: T1[j % 2]!, v: 61 + (j % 2 ? -5 : 0) + (i > 7 && j % 2 ? 2 : 0) + Math.sin(i) * 3 + q.bell() * 6 })),
      ),
      B = rows(
        num(
          "Rides",
          c.map((r) => r.v),
          0,
        ),
        dates(
          "Quarter",
          c.map((r) => r.t),
        ),
        group(
          "Town",
          c.map((r) => r.g),
          T1,
        ),
      ),
      since = Date.UTC(2021, 0, 1) / 864e5;
    const through = (f: ReturnType<typeof gap>, note: string): Checked => ({
      data: B,
      recipe: recipe({
        form: "time",
        x: "Quarter",
        y: ["Rides"],
        by: "Town",
        centre: "mean",
        title: "Cycle lanes made no clear difference yet",
        mark: "F1",
        note,
        strong: T1[1]!,
        guide: { kind: "level", at: "S1", axis: "x", name: "Lanes open" },
        names: { Rides: "Rides past the counter each hour", Quarter: "Quarter", Town: "Town", row: "count" },
        facts: [f],
        stated: [says("S1", "2021", since)],
      }),
    });
    const gap1 = through(gap("F1", ["Rides", "Town"], 1.4, "1.4", undefined, `Town = ${T1[1]}`), "{F1} rides, too few to call"),
      along = through(gap("F1", ["Rides", "Town", "Quarter"], 2.1, "2.1", undefined, `Town = ${T1[1]}`), "{F1} rides more than at the start"),
      astray: string[] = [];
    for (const w of [340, 390, 640, 720])
      LOOKS.slice(0, 8).forEach(({ name }, k) => {
        for (const [g, end1] of [
          [gap1, false],
          [along, true],
        ] as const) {
          const L = at(g, w, k),
            T = words(L, k),
            b = phrase(T, text1(g)),
            runs = linesOf(L.svg)
              .filter((p) => /gx-run/.test(p.cls))
              .map((p) => p.at),
            bar = linesOf(L.svg)
              .filter((p) => /gx-guide/.test(p.cls))
              .flatMap((p) => p.at)[0]![0],
            tag = `${end1 ? "a change" : "a gap"} at ${w} in ${name}`;
          if (!b) {
            if (w > 480 || !flat(L.said.join(" ")).includes(flat(`${T1[1]}: ${text1(g)}`)))
              astray.push(`${tag}: neither on the picture nor under it by its line's name`);
            continue;
          }
          const own = leads(L)
            .map((s) => [s[2], s[3]] as const)
            .filter(([x, y]) => runs.some((r) => r.some((s) => Math.min(Math.hypot(s[0] - x, s[1] - y), Math.hypot(s[2] - x, s[3] - y)) < 9)));
          const near = (x: number, y: number) => off(b, x, y) < 26 || own.some(([a, c]) => Math.hypot(a - x, c - y) < 9),
            last = runs.map((r) => r.at(-1)!),
            pts = runs.flat().filter((s) => s[2] > bar + 1);
          if (end1 ? !last.some((s) => near(s[2], s[3])) : !pts.some((s) => near(s[2], s[3])))
            astray.push(`${tag}: it stands ${Math.round(Math.min(...(end1 ? last : pts).map((s) => off(b, s[2], s[3]))))} px off with no line`);
          if (!end1 && own.some(([x]) => x < bar - 1)) astray.push(`${tag}: its line ends before the change`);
        }
      });
    is(
      "a gap between two lines is joined after the change, and a change along one line at that line's end",
      !astray.length,
      `${astray.length}: ${astray.slice(0, 5).join("\n     ")}`,
    );
    // A jump with an upright line across its middle: the words join it from their own side of the line.
    const D = each(14, (i) => i * 20),
      s = D.flatMap((d) => each(9, () => ({ d, v: 0.9 - (d % 141) * 0.004 + (d > 130 ? 0.05 : 0) + q.bell() * 0.07 }))),
      C = rows(
        num(
          "Speed",
          s.map((r) => r.v),
          2,
          "m/s",
        ),
        num(
          "Distance",
          s.map((r) => r.d),
          0,
          "m",
        ),
      ),
      v = (d: number) => mean(C.cols[0]!.v!.filter((_, i) => s[i]!.d === d) as number[]) / 100;
    const jump: Checked = {
        data: C,
        recipe: recipe({
          form: "cloud",
          x: "Distance",
          y: ["Speed"],
          centre: "mean",
          title: "The stream slowed along its length, then sped up at the weir",
          mark: "F1",
          note: "{F1} faster just past the weir",
          guide: { kind: "level", at: "S1", axis: "x", name: "Weir" },
          names: { Speed: "Speed of the water, m/s", Distance: "Distance downstream, m", row: "reading" },
          facts: [
            gap(
              "F1",
              ["Speed", "Distance"],
              v(160) - v(140),
              `${(v(160) - v(140)).toFixed(2)} m/s`,
              undefined,
              "Distance >= 140 and Distance <= 160",
            ),
            fact(C, "F2", "mean", "Speed", "Distance = 140", { dp: 2, extra: ["Distance"] }),
            fact(C, "F3", "mean", "Speed", "Distance = 160", { dp: 2, extra: ["Distance"] }),
          ],
          stated: [says("S1", "150 m", 150)],
        }),
      },
      over: string[] = [];
    for (const w of [340, 390, 640, 720])
      LOOKS.forEach(({ name }, k) => {
        const L = at(jump, w, k),
          b = phrase(words(L, k), text1(jump)),
          bars = linesOf(L.svg)
            .filter((p) => /gx-guide/.test(p.cls))
            .flatMap((p) => p.at);
        if (!b) {
          over.push(`${w} in ${name}: not on the picture`);
          return;
        }
        if (!bars.length) over.push(`${w} in ${name}: no upright line`);
        for (const a of leads(L))
          if (bars.some((c) => Math.min(a[0], a[2]) < c[0] - 0.6 && Math.max(a[0], a[2]) > c[0] + 0.6))
            over.push(`${w} in ${name}: its line crosses the weir`);
      });
    is(
      "the words for a jump never reach across the upright line that stands in it",
      !over.length,
      `${over.length}: ${over.slice(0, 5).join("\n     ")}`,
    );
    // Whole numbers lie in rows. Between two rows there is room for the number of an average, so it stands on its own line, joined by nothing.
    const kept: string[] = [];
    let onLine = 0,
      tight = 0;
    for (let n = 1; n <= 6; n++) {
      const r = dice(1200 + n),
        km = each(180, () => Math.round(r.next() * 190) / 10).sort((a, b) => a - b),
        days = km.map((x) => Math.max(1, Math.min(6, Math.round(1.7 + x * 0.13 + r.bell() * 0.9)))),
        P = rows(num("Days", days, 0), num("Miles", km, 1)),
        cut = [0, 6, 12, 19],
        F = [0, 1, 2].map((j) =>
          fact(P, `F${j + 1}`, "mean", "Days", `Miles >= ${cut[j]} and Miles <= ${j < 2 ? cut[j + 1]! - 0.1 : cut[3]}`, { dp: 2 }),
        );
      const g: Checked = {
        data: P,
        recipe: recipe({
          form: "time",
          x: "Miles",
          y: ["Days"],
          centre: "mean",
          title: "The further the parcel went, the longer it took",
          steps: F.map((f) => f.id),
          names: { Days: "Days on the road", Miles: "Distance, miles", row: "parcel" },
          facts: F,
        }),
      };
      for (const w of [340, 390, 640, 720])
        LOOKS.forEach(({ name }, k) => {
          const L = at(g, w, k),
            T = words(L, k),
            flats = linesOf(L.svg)
              .filter((s) => s.cls.trim().endsWith("gx-level"))
              .flatMap((s) => s.at),
            tag = `${n} at ${w} in ${name}`;
          for (const [j, f] of F.entries()) {
            const own = flats[j]!,
              near = [...L.hits.x.keys()].filter((i) => L.hits.x[i]! >= own[0] && L.hits.x[i]! <= own[2]).map((i) => L.hits.y[i]! - own[1]),
              room = Math.max(Math.min(...near.filter((q) => q > 2.5)), -Math.max(...near.filter((q) => q < -2.5))),
              b = T.find((q) => q.t === f.text);
            if (room < 34) {
              tight++;
              continue;
            }
            if (!b) {
              if (!flat([...L.said, ...L.more].join(" ")).includes(f.text)) kept.push(`${tag}: ${f.text} is nowhere`);
              continue;
            }
            onLine++;
            const d = off(b, Math.max(own[0], Math.min(own[2], b.x + b.w / 2)), own[1]);
            if (!(d < 10)) kept.push(`${tag}: ${f.text} stands ${Math.round(d)} px off its line, with ${Math.round(room)} px clear`);
          }
        });
    }
    is(
      `among rows of whole numbers the number of an average stands on its own line (${onLine}, ${tight} with no room there)`,
      onLine > 500 && !kept.length,
      `${kept.length}: ${kept.slice(0, 6).join("\n     ")}`,
    );
    // In the plot every mark is a reading. A name stands by a mark of its own, with no mark beside itself.
    const extra: string[] = [];
    let named1 = 0;
    const drawn1 = (svg: string) =>
      [...svg.matchAll(/<path id="[^"]*" d="([^"]*)"/g)].flatMap((m) =>
        [...m[1]!.matchAll(/M(-?[\d.]+) (-?[\d.]+)h\.01/g)].map((p) => [Number(p[1]), Number(p[2])] as const),
      );
    const look = (tag: string, g: Checked) => {
      for (const w of [340, 720]) {
        const L = at(g, w),
          grid = linesOf(L.svg)
            .filter((p) => /gx-grid/.test(p.cls))
            .flatMap((p) => p.at)
            .flatMap((p) => [p[1], p[3]]);
        if (!grid.length) continue;
        const [t, f] = [Math.min(...grid) - 1, Math.max(...grid) + 1],
          T = words(L).filter((q) => /gx-b/.test(q.cls));
        named1 += T.length;
        for (const [x, y] of drawn1(L.svg))
          if (
            y > t &&
            y < f &&
            !L.hits.x.some((a, i) => Math.abs(a - x) < 1.2 && Math.abs(L.hits.y[i]! - y) < 1.2) &&
            T.some((q) => x < q.x && q.x - x < 16 && Math.abs(q.y + q.h / 2 - y) < 9)
          )
            extra.push(`${tag} at ${w}: a mark at ${Math.round(x)},${Math.round(y)} is no reading`);
      }
    };
    for (const kind of KINDS.filter((k) => /field|cloud|time|weeks|sides/.test(k)))
      for (let n = 1; n <= 12; n++) {
        const g = roll(kind, n);
        if (g) look(`${kind} ${n}`, g);
      }
    for (const [id, g] of Object.entries(G)) if (/^(?:cloud|time|shares)$/.test(g.recipe.form)) look(id, g);
    is(
      `no name in a plot has a mark beside it that could be read as one more reading (${named1})`,
      named1 > 200 && !extra.length,
      `${extra.length}: ${extra.slice(0, 5).join("\n     ")}`,
    );
  }

  /* ---------------- what the themes showed ---------------- */
  {
    const css = GRAPH_CSS.replace(/\s*([{}:;,>])\s*/g, "$1");
    const fills = (size: string, most: number) =>
        css.includes(`.gx-figure:not([data-live]) .gx-plot>[data-size=${size}]:not(:only-child)>.gx{width:min(100%,${most}px)}`),
      from = (under: number, size: string) =>
        new RegExp(`@container \\(max-width:${under}px\\)\\{(?:[^{}]*\\{[^{}]*\\})*[^{}]*\\[data-size=${size}\\][^{]*\\{display:block\\}`).test(css),
      sizes = css.match(/[^}]*data-size[^}]*\}/g)?.join(" ");
    is(
      "a box up to 449 wide is filled by the phone's drawing, one up to 624 by the next and a wider one by the widest",
      fills("phone", 425) && fills("mid", 624) && fills("wide", 864) && from(449, "phone") && from(624, "mid"),
      sizes,
    );
    const plain = figure(G.s10!, [340, 520, 720]).html,
      live = figure(G.s10!, [340, 520, 720], { live: true }).html;
    is(
      "a figure the script will redraw says so, keeps its drawing's own size and shows the phone's up to 479",
      !plain.includes("data-live") &&
        live.includes('id="g" data-live>') &&
        live.replace(" data-live", "") === plain &&
        /@container \(max-width:479px\)\{\[data-live\][^{}]*\{display:none\}\[data-live\][^{}]*\[data-size=phone\][^{}]*\{display:block\}\}/.test(
          css,
        ) &&
        !/\[data-live\][^{}]*\{[^{}]*width/.test(css.replaceAll(":not([data-live])", "")),
      sizes,
    );
    const bad: string[] = [];
    let far = 0;
    for (const id of ["s10", "s21", "d19"])
      for (const w of [320, 340, 390, 640])
        LOOKS.forEach(({ name }, k) => {
          const g = G[id]!,
            L = at(g, w, k),
            T = words(L, k),
            note = fill(g.recipe.note!, g.recipe),
            b = phrase(T, note),
            on = id === "d19" ? "Old Tom" : SMALL[id]!.note.on,
            i = markOf(L, on);
          if (!b || i < 0) {
            bad.push(`${id} at ${w} in ${name}: no note or no mark`);
            return;
          }
          const d = off(b, L.hits.x[i]!, L.hits.y[i]!);
          far = Math.max(far, d);
          if (d > 70) bad.push(`${id} at ${w} in ${name}: the note is ${Math.round(d)} from its point`);
        });
    is(
      `in every theme the note stands beside its own point (never more than ${Math.round(far)} px off)`,
      !bad.length,
      bad.slice(0, 6).join("\n     "),
    );
  }
});
