import { test } from "@playwright/test";
import { behind, hunt } from "../lib/graphs/behind";
import { layout } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { deep } from "../lib/graphs/every";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { type Copied } from "../lib/graphs/plan";
import { PlotDataSchema, RecipeSchema } from "../lib/graphs/recipe";
import { readAll } from "../lib/graphs/read-all";
import { type InFile } from "../lib/graphs/read";
import { linesIn } from "../lib/graphs/splits";
import { covered, faults, wordsOf } from "./fixtures/graphs/cases/clear";
import { guess } from "../components/graphs/draw/text";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { is } from "./graphs";
import { randomFile, rng, type Rng } from "./fixtures/graphs/cases/round5-random";
import { book, type Put } from "./fixtures/graphs/cases/book";
import { T, cases, gauss, int, parts, percents, report, two, type Case } from "./fixtures/graphs/cases/round5-split-files";

/**
 * Round five, Part G: a share whose line is drawn by a number, a clock or a date. "107 of 166 visits came before midnight"
 * is a count over a count, and the file has every visit with its time.
 *
 * Fifteen made-up projects laid out in fifteen ways, each made again with other readings; what the words may and may not
 * draw a line from; and decoys: a line nobody named, counts from another line, a count off by one, the other side, the
 * right numbers dealt out to other groups, a yes-or-no column, and hundreds of files that have nothing to do with the words.
 *
 *   tsx test/round5-splits.mts            ROUNDS=8 tsx test/round5-splits.mts for more of the made-up and random ones
 */
test("every reading either side of a line somebody named, and no line nobody did", async () => {
  test.setTimeout(180_000);
  const ROUNDS = Number(process.env.ROUNDS ?? 1),
    dec = new TextDecoder(),
    textOf = (f: InFile) => dec.decode(f.bytes),
    isReport = (f: InFile) => f.name === "report.md",
    near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
  const yes = (op: string, v: number, x: number) =>
      op === "<" ? x < v - 1e-9 : op === "<=" ? x <= v + 1e-9 : op === ">" ? x > v + 1e-9 : x >= v - 1e-9,
    countsOf = (c: Copied) => c.rows.map((r) => r.cells.map((q) => q?.v ?? NaN));
  /** What the search and the picture make of a project. */
  async function run(files: InFile[], c: Copied) {
    const m = await readAll(files),
      t0 = performance.now(),
      b = behind(c, m),
      ms = performance.now() - t0,
      d = b ? deep(c, b, m) : null;
    return { m, b, d, ms, line: !!b?.cut, drawn: !!d?.every && !!b?.cut };
  }

  /* ---------------- the words ---------------- */
  {
    const L = (t: string) =>
      linesIn(t)
        .map((l) => `${l.v}${l.unit ? ` ${l.unit}` : ""} ${l.as} ${l.side ?? "either"}${l.on ? " with" : ""}`)
        .join("; ");
    const says: [string, string][] = [
      ["107 of 166 hedgehog visits came before midnight", "0 clock under"],
      ["31 of 80 trains were more than 5 minutes late", "5 min number over"],
      ["18 of 25 pupils got 70 or more", "70 number over with"],
      ["Visitors under 18", "18 number under"],
      ["Replies within 24 hours", "24 h number under with"],
      ["Up by day 7", "7 day number under with"],
      ["A reply within a day", "1 day number under with"],
      ["In before 9 am", "9 clock under"],
      ["Calls after 17:30", "17.5 clock over"],
      ["Handed in before 3 March", "203 date under"],
      ["On or before 14 February", "114 date under with"],
      ["Houses built before 1980", "1980 year under"],
      ["No more than 2.5 mg/l", "2.5 mg/l number under with"],
      ["Not more than 3 days late", "3 day number under with"],
      ["Aged 65 and over", "65 number over with"],
      ["Colder than -5 °C", "-5 °C number under"],
      ["£20 or more", "20 £ number over with"],
      ["Later than 10pm", "22 clock over"],
      ["By the end of week 3", "3 week number under with"],
      ["Fewer than five errors", "5 number under"],
      ["Over 1,000 steps", "1000 number over"],
      ["In the first 10 minutes", "10 min number under with"],
      ["5 km or further", "5 km number over with"],
      ["The pass mark was 40", "40 number either"],
      ["Split at 21:30", "21.5 clock either"],
      ["Past midnight", "0 clock over"],
    ];
    const wrong = says.filter(([t, w]) => L(t) !== w);
    is(
      `each of ${says.length} ways to name a line is read as it is meant`,
      !wrong.length,
      wrong.map(([t, w]) => `${t}: ${L(t)} and not ${w}`).join("\n     "),
    );
    const none = [
        "31 of 80 trains were late",
        "between 5 and 10 minutes",
        "10% more visitors",
        "3 times more likely",
        "Year 10",
        "In 2019",
        "Trial 3",
        "5-10 minutes",
        "At 9 am it rained",
        "between 9 am and 5 pm",
        "At 19:55 the first hedgehog came",
        "more than twice",
        "over a third of them",
        "1 in 5",
        "above average",
        "no errors",
        "after lunch",
        "before 6",
        "over the 6 weeks",
        "more than half the class",
      ],
      drew = none.filter((t) => L(t));
    is(`none of ${none.length} phrases that name no line draws one`, !drew.length, drew.map((t) => `${t}: ${L(t)}`).join("\n     "));
  }

  /* ---------------- the made-up projects ---------------- */
  const first = await cases(),
    graphs: Record<string, NonNullable<Awaited<ReturnType<typeof run>>["d"]>["every"]> = {};
  for (const k of first) {
    const { b, d } = await run(k.files, k.c),
      cut = b?.cut,
      g = d?.every;
    if (!cut || !g) {
      is(`${k.name}: every reading is drawn`, false, !b ? "nothing is found" : !cut ? `found without the line: ${b.y.join(", ")}` : d!.why);
      continue;
    }
    graphs[k.id] = g;
    const r = g.recipe,
      w = k.want;
    is(
      `${k.name}: the line stands on the right column, at the value and on the side the words give`,
      cut.of === w.of && cut.op === w.op && near(cut.v, w.v),
      `${cut.of} ${cut.op} ${cut.v}, wanted ${w.of} ${w.op} ${w.v}`,
    );
    is(
      `${k.name}: every part and every whole comes back, and every reading has a mark`,
      b!.hit === b!.of && b!.n === w.n && g.data?.rows === w.n,
      `${b!.hit} of ${b!.of}, ${b!.n} readings, ${g.data?.rows} marks, wanted ${w.n}`,
    );
    const shares = r.facts.filter((f) => f.kind === "share"),
      want = countsOf(k.c),
      pct = k.c.kind !== "shares";
    is(
      `${k.name}: only the shares are marked, and no average is`,
      shares.length === k.c.rows.length && r.facts.length === shares.length && !r.centre && r.guide?.kind === "level" && r.guide.axis === "x",
      JSON.stringify(r.facts.map((f) => f.kind)),
    );
    is(
      `${k.name}: the line and the shares have the write-up's own names`,
      w.name.test(r.guide?.name ?? "") || w.name.test((r.guide?.name ?? "").replace(/^\S+ /, "")),
      r.guide?.name,
    );
    is(`${k.name}: what counts is said as the write-up says it`, w.share.test(r.names.share ?? ""), r.names.share);
    is(
      `${k.name}: what isn't drawn is said, and nothing else is`,
      w.notes ? w.notes.test((r.notes ?? []).join(" ")) : !(r.notes ?? []).length,
      (r.notes ?? []).join(" "),
    );
    if (w.row) is(`${k.name}: a mark is called what it is`, r.names.row === w.row, r.names.row);
    const L = layout(g, 720),
      T0 = wordsOf(L.svg, guess(1)).map((t) => t.t),
      all = T0.join(" "),
      whole = (i: number) => (pct ? k.at.filter((q) => q[0] === k.c.rows[i]!.name).length : want[i]![1]!),
      part = (i: number) => k.at.filter((q) => q[0] === k.c.rows[i]!.name && yes(w.op, w.v, q[1])).length;
    is(
      `${k.name}: each count of its whole and each percentage is printed`,
      k.c.rows.every((_, i) => all.includes(`${part(i)} of ${whole(i)}`) && T0.includes(`${Math.round((100 * part(i)) / whole(i))}%`)),
      all,
    );
    is(
      `${k.name}: the strong marks are the ones that count`,
      L.hits.shade.filter((s) => s === "strong").length === k.c.rows.reduce((a, _, i) => a + part(i), 0),
      `${L.hits.shade.filter((s) => s === "strong").length}`,
    );
    // Strong and light marks never share a side of the line.
    const at = Number(/class="gx-l gx-guide[^"]*" d="M([\d.]+)/.exec(L.svg)?.[1]),
      over = w.op[0] === ">",
      astray = L.hits.x.filter((x, i) => (L.hits.shade[i] === "strong") !== (over ? x > at : x < at)).length;
    is(`${k.name}: the line parts the strong marks from the light ones`, Number.isFinite(at) && !astray, `${astray} on the wrong side of ${at}`);
    const seen =
      T0.join(" ").split(/\s+/).filter(Boolean).length +
      figure(g, [720])
        .html.replace(/<svg[\s\S]*?<\/svg>|<details[\s\S]*?<\/details>|<table[\s\S]*?<\/table>/g, " ")
        .replace(/<[^>]+>/g, " ")
        .split(/\s+/)
        .filter((q) => /\w/.test(q)).length;
  }
  {
    const wrong: string[] = [];
    let n = 0;
    for (const [id, g] of Object.entries(graphs))
      for (const [i, look] of LOOKS.entries())
        for (const w of i ? [340, 720] : [320, 340, 390, 480, 640, 720]) {
          const L = layout(g!, w, { look: look.look });
          n++;
          for (const t of [...faults(L, look.look.wide), ...covered(L, look.look.wide)]) wrong.push(`${id} at ${w} in ${look.name}: ${t}`);
        }
    is(
      `in ${n} drawings at six widths and in every theme no words overlap, pass an edge, or lie under the line or over a strong mark`,
      !wrong.length,
      `${wrong.length}: ${wrong.slice(0, 8).join("\n     ")}`,
    );
  }

  {
    const lost: string[] = [],
      back: string[] = [];
    for (const [id, g] of Object.entries(graphs)) {
      const p = RecipeSchema.safeParse(JSON.parse(JSON.stringify(g!.recipe))),
        q = PlotDataSchema.safeParse(JSON.parse(JSON.stringify(g!.data)));
      if (!p.success || !q.success) lost.push(id);
      else if (figure({ recipe: p.data, data: q.data } as NonNullable<typeof g>, [340, 720]).html !== figure(g!, [340, 720]).html) back.push(id);
    }
    is(
      "a recipe with a line in it can be stored, and draws the same once it is read back",
      !lost.length && !back.length,
      `not stored: ${lost.join(", ")}; another drawing: ${back.join(", ")}`,
    );
    // From the model's answer to the page, with every check on.
    const answer = (c: Copied, title = c.title) => ({
        finding: title,
        kind: c.kind,
        measure: `${c.measure}${c.unit === "%" ? ", %" : ""}`,
        across: c.across.map((a) => a.name),
        acrossName: "",
        rows: c.rows.map((r) => ({ name: r.name, values: r.cells.map((q) => q!.text) })),
        rowIs: c.rowIs,
        rowsAre: c.rowsAre,
        strong: c.strong,
        limit: c.limit ? { value: c.limit.text, name: c.limit.name, on: c.limit.on } : { value: "", name: "", on: "" },
        title,
        note: { at: "", on: "", text: "" },
        tested: "",
        file: { table: "", form: "", x: "", y: [], by: "" },
      }),
      whole = async (k: Case, title?: string) => {
        const { paper } = await planOf(k.files);
        return graphOf(paper.m, paper, answer(k.c, title));
      };
    const other: string[] = [];
    for (const k of first) {
      const d = await whole(k);
      if (d.show !== "every" || !d.every?.recipe.names.share) other.push(`${k.id} ${d.show}`);
    }
    is("from the model's answer to the page, each shows its line first", !other.length, other.join(", "));
    const seeds = first.find((k) => k.id === "seeds")!,
      false1 = await whole(seeds, "Every soaked seed was up by day 7");
    is(
      "a title that says every one of them was up isn't shown over 23 of 30",
      !/every/i.test(false1.every?.recipe.title ?? "every"),
      false1.every?.recipe.title,
    );
  }

  /* ---------------- the same projects with other readings, and what to fool them with ---------------- */
  /** The numbers a report gives, changed all at once. Null where one number stands for two things. */
  function told(k: Case, now: number[][]): { files: InFile[]; c: Copied } | null {
    const was = countsOf(k.c),
      pct = k.c.kind !== "shares",
      swap = new Map<string, string>(),
      seen: string[] = [],
      c: Copied = {
        ...k.c,
        rows: k.c.rows.map((r, i) => ({
          ...r,
          cells: r.cells.map((q, j) => (q ? { ...q, v: now[i]![j]!, text: pct ? `${now[i]![j]}%` : String(now[i]![j]) } : q)),
        })),
      };
    for (let i = 0; i < was.length; i++)
      for (let j = 0; j < was[i]!.length; j++) {
        const a = String(was[i]![j]),
          b = String(now[i]![j]);
        if (a === b) {
          seen.push(a);
          continue;
        }
        if (swap.has(a) && swap.get(a) !== b) return null;
        swap.set(a, b);
      }
    if (seen.some((a) => swap.has(a)) || [...swap.keys()].includes(String(k.want.v))) return null;
    return {
      c,
      files: k.files.map((f) =>
        isReport(f)
          ? T(
              "report.md",
              textOf(f).replace(/(?<![\d.,:])\d+(?![\d:]|[.,]\d)/g, (n) => swap.get(n) ?? n),
            )
          : f,
      ),
    };
  }
  const vague = (k: Case): { files: InFile[]; c: Copied } => {
    const [re, to] = k.vague,
      w = (t: string) => t.replace(re, to),
      { limit, ...c } = k.c;
    return {
      files: k.files.map((f) => (isReport(f) ? T("report.md", w(textOf(f))) : f)),
      c: {
        ...c,
        measure: w(c.measure),
        title: w(c.title),
        across: c.across.map((a) => ({ ...a, name: w(a.name) })),
        ...(c.note ? { note: { ...c.note, text: w(c.note.text) } } : {}),
      },
    };
  };
  {
    const tried: Record<string, number> = {},
      through: Record<string, string[]> = {},
      found: Record<string, number> = {},
      missed: string[] = [],
      count = (what: string, k: Case, s: number, bad: boolean) => {
        tried[what] = (tried[what] ?? 0) + 1;
        through[what] ??= [];
        if (bad) through[what]!.push(`${k.id} ${s}`);
      };
    let rounds = 0;
    for (let s = 0; s < Math.max(2, ROUNDS); s++) {
      rounds++;
      for (const k of await cases(s)) {
        const groups = k.c.rows.map((r) => r.name),
          values = groups.map((g) => k.at.filter((q) => q[0] === g).map((q) => q[1])),
          tally = (f: (x: number) => boolean) => values.map((v) => v.filter(f).length),
          whole = values.map((v) => v.length),
          pct = k.c.kind !== "shares",
          as = (p: number[]) => p.map((n, i) => (pct ? [Math.round((100 * n) / whole[i]!)] : [n, whole[i]!])),
          real = tally((x) => yes(k.want.op, k.want.v, x)),
          same = (a: number[], b: number[]) => as(a).join() === as(b).join(),
          withOrWithout = [real, tally((x) => yes(k.want.op[0]! + (k.want.op[1] ? "" : "="), k.want.v, x))];
        const good = await run(k.files, k.c),
          right = good.drawn && good.b!.cut!.of === k.want.of && good.b!.cut!.op === k.want.op && near(good.b!.cut!.v, k.want.v);
        if (right) found[k.id] = (found[k.id] ?? 0) + 1;
        else missed.push(`${k.id} ${s}`);
        if (good.line && !right) count("the right words and numbers, another line", k, s, true);
        else count("the right words and numbers, another line", k, s, false);
        // Nobody says where the line is.
        const v = vague(k),
          r1 = await run(v.files, v.c);
        count("a line nobody named", k, s, r1.line);
        // The counts come from another line than the one the words name: the two values next to it each way, and ones further off.
        const on = [...new Set(values.flat())].sort((a, b) => a - b),
          here = on.findIndex((x) => x >= k.want.v - 1e-9);
        for (const step of [-6, -3, -2, -1, 1, 2, 3, 6]) {
          const x = on[here + step];
          if (x === undefined) continue;
          const p = tally((q) => yes(k.want.op, x, q));
          if (withOrWithout.some((q) => same(q, p)) || p.every((n) => !n)) continue;
          const t = told(k, as(p));
          if (t) {
            const r = await run(t.files, t.c);
            count("counts from another line than the one named", k, s, r.drawn);
          }
        }
        // One part off by one, and the other side of the line.
        for (const [what, p] of [
          ["a count off by one", real.map((n, i) => (i ? n : n + (n < whole[i]! ? 1 : -1)))],
          ["the other side of the line", real.map((n, i) => whole[i]! - n)],
        ] as const) {
          if (withOrWithout.some((q) => same(q, p)) || p.every((n) => !n)) continue;
          const t = told(k, as([...p]));
          if (t) {
            const r = await run(t.files, t.c);
            count(what, k, s, r.drawn);
          }
        }
        // The right wholes and parts nobody counted, as likely as the real ones.
        const r = rng(9000 + 100 * s + k.id.length * 7 + k.id.charCodeAt(0));
        for (let q = 0; q < 6; q++) {
          const p = whole.map((n, i) => Array.from({ length: n }, () => (r() < real[i]! / n ? 1 : 0) as number).reduce((a, b) => a + b, 0));
          if (withOrWithout.some((x) => same(x, p)) || p.every((n) => !n)) continue;
          const t = told(k, as(p));
          if (t) {
            const x = await run(t.files, t.c);
            count("the right wholes, parts made up", k, s, x.drawn);
          }
        }
      }
    }
    const n = first.length * rounds;

    is("nine in ten of the made-up projects are found with other readings in them", n - missed.length >= 0.9 * n, missed.join(", "));
    is("where nobody names the line, none is drawn", !through["a line nobody named"]!.length, through["a line nobody named"]!.join(", "));
    is(
      "counts from another line than the one named draw none",
      !through["counts from another line than the one named"]!.length,
      through["counts from another line than the one named"]!.join(", "),
    );
    is("a count off by one draws none", !through["a count off by one"]!.length, through["a count off by one"]!.join(", "));
    is("the other side of the line draws none", !through["the other side of the line"]!.length, through["the other side of the line"]!.join(", "));
    is(
      "the right words and numbers never draw another line",
      !through["the right words and numbers, another line"]!.length,
      through["the right words and numbers, another line"]!.join(", "),
    );
  }

  /* ---------------- a yes-or-no column beside the numbers ---------------- */
  {
    const r = rng(77),
      rows = Array.from({ length: 320 }, (_, i) => ({
        g: i % 2 ? "Evening" : "Morning",
        v: Math.max(-1, Math.round((i % 2 ? 5.5 : 2.4) + (i % 2 ? 6 : 3) * gauss(r))),
      })),
      csv = (late: (v: number, i: number) => boolean) =>
        T("trains.csv", `Train,Peak,Minutes late,Late?\n${rows.map((q, i) => `${i + 1},${q.g},${q.v},${late(q.v, i) ? "yes" : "no"}`).join("\n")}\n`),
      count = (late: (v: number, i: number) => boolean): [string, number, number][] =>
        ["Morning", "Evening"].map((g) => {
          const v = rows.map((q, i) => ({ ...q, i })).filter((q) => q.g === g);
          return [g, v.filter((q) => late(q.v, q.i)).length, v.length];
        });
    const say = (t: [string, number, number][], how: string) =>
        report(`${t[1]![1]} of the ${t[1]![2]} evening trains were ${how}, against ${t[0]![1]} of the ${t[0]![2]} morning trains.`),
      c = (t: [string, number, number][], part: string) =>
        parts({
          part,
          whole: "Trains",
          measure: `Trains ${part.toLowerCase()}`,
          title: "Evening trains ran late more often",
          rowIs: "peak",
          rows: t,
        });
    const over5 = (v: number) => v > 5,
      byHand = (v: number, i: number) => (i % 9 === 2 ? v > 1 : i % 11 === 3 ? false : v > 5),
      t5 = count(over5),
      tH = count(byHand);
    const same = await run([csv(over5), say(t5, "more than 5 minutes late")], c(t5, "More than 5 minutes late"));
    is(
      "where the file's own yes-or-no column and the line give the same counts, and the words name the line, the line is drawn",
      same.drawn && same.b!.cut!.of === "Minutes late",
      `${same.b?.y} ${same.d?.why}`,
    );
    const hand = await run([csv(byHand), say(tH, "more than 5 minutes late")], c(tH, "More than 5 minutes late"));
    is(
      "where only the yes-or-no column gives the counts, it is that column's share and no line is drawn",
      !!hand.b && !hand.line && hand.b.y[0] === "Late?" && !hand.d?.every?.recipe.guide,
      `${hand.b?.y} ${hand.b?.cut?.name}`,
    );
    const plain = await run([csv(over5), say(t5, "late")], c(t5, "Late"));
    is(
      "where the words never name the line, the yes-or-no column is used and no line is drawn",
      !!plain.b && !plain.line && plain.b.y[0] === "Late?" && !plain.d?.every?.recipe.guide,
      `${plain.b?.y}`,
    );
  }
  {
    // The rows go by age and the share is of an answer. A line stands in the words, and it isn't what was counted.
    const r = rng(78),
      rows = Array.from({ length: 90 }, () => {
        const age = int(r, 11, 34);
        return { age, bike: r() < (age < 18 ? 0.3 : 0.6), km: Number((0.4 + 9 * r()).toFixed(1)) };
      }),
      is18 = (n: boolean) => rows.filter((q) => q.age < 18 === n),
      t: [string, number, number][] = [
        ["Under 18", is18(true).filter((q) => q.bike).length, is18(true).length],
        ["18 and over", is18(false).filter((q) => q.bike).length, is18(false).length],
      ];
    const x = await run(
      [
        T("survey.csv", `Person,Age,Cycles?,Distance (km)\n${rows.map((q, i) => `${i + 1},${q.age},${q.bike ? "Y" : "N"},${q.km}`).join("\n")}\n`),
        report(`Of the ${t[0]![2]} people under 18, ${t[0]![1]} cycle. Of the ${t[1]![2]} who are 18 and over, ${t[1]![1]} do.`),
      ],
      parts({ part: "Cycle", whole: "People", measure: "People who cycle", title: "People of 18 and over cycle more", rowIs: "age", rows: t }),
    );
    is(
      "an answer's share by age stays that answer's share, though the words name an age",
      !!x.b && !x.line && x.b.y[0] === "Cycles?",
      `${x.b?.y} ${x.b?.cut?.name}`,
    );
  }

  /* ---------------- rows the write-up leaves out ---------------- */
  {
    // A camera's log: only the clips marked as new visits, two animals of five, some with no time, and a night that passes midnight.
    const r = rng(79),
      kinds = ["Badger", "Fox", "Cat", "Badger?", "Nothing"],
      rows = Array.from({ length: 420 }, (_, i) => {
        const k = kinds[[0, 0, 0, 1, 1, 2, 3, 4][i % 8]!]!,
          m = Math.max(1110, Math.min(1830, Math.round((k === "Fox" ? 1500 : 1390) + 120 * gauss(r))));
        return { k, m, on: r() < 0.7, off: i % 53 === 7 };
      }),
      hm = (m: number) => `${two(Math.floor(m / 60) % 24)}:${two(m % 60)}`,
      ok = rows.filter((q) => q.on && !q.off),
      t = ["Badger", "Fox"].map((g): [string, number, number] => {
        const v = ok.filter((q) => q.k === g);
        return [g, v.filter((q) => q.m < 1440).length, v.length];
      });
    const files = [
        T(
          "camera.csv",
          `Clip,Garden,Animal,Time,New visit\n${rows.map((q, i) => `${i + 1},${"ABCD"[i % 4]},${q.k},${q.off ? "no time" : hm(q.m)},${q.on ? 1 : 0}`).join("\n")}\n`,
        ),
        report(
          `Badgers came early: ${t[0]![1]} of ${t[0]![2]} badger visits were before midnight (${Math.round((100 * t[0]![1]) / t[0]![2])}%), against ${t[1]![1]} of ${t[1]![2]} for foxes.`,
        ),
      ],
      c = parts({
        part: "Before midnight",
        whole: "All visits",
        measure: "New visits, before midnight",
        title: "Badgers come early in the night, foxes later",
        rowIs: "animal",
        rows: t,
      });
    const x = await run(files, c),
      q = x.d?.every?.recipe,
      L = x.d?.every ? wordsOf(layout(x.d.every, 720).svg, guess(1)).map((w) => w.t) : [];
    is(
      "the rows the write-up leaves out are left out, and the night runs on past midnight",
      x.drawn && x.b!.only === "New visit = 1" && x.b!.cut!.v === 24 && x.b!.n === t[0]![2] + t[1]![2],
      `${x.b?.y} only ${x.b?.only} n ${x.b?.n}`,
    );
    is(
      "what was left out is said",
      !!q && /no time/.test((q.notes ?? []).join(" ")) && /Cat/.test((q.notes ?? []).join(" ")),
      (q?.notes ?? []).join(" "),
    );
    is(
      "01:00 comes after 23:00 on the scale",
      L.indexOf("00:00") > 0 && L.indexOf("22:00") < L.indexOf("00:00") && L.indexOf("00:00") < L.indexOf("02:00"),
      L.join(" | "),
    );
    const h = x.d?.every ? layout(x.d.every, 720).hits : null;
    is(
      "a press on a mark gives its time of day",
      !!h &&
        [0, 9, 70].every((i) => {
          const a = h.read(i);
          return /\b\d\d:\d\d\b/.test([a.title, ...a.rows.map((z) => z.text)].join(" "));
        }),
      h ? JSON.stringify([0, 9, 70].map((i) => h.read(i))) : "",
    );
    const page = x.d?.every ? figure(x.d.every, [720]).html : "";
    is(
      "the hidden table has times of day in it, and no number of days",
      /<td>(?:\d\d:\d\d)<\/td>/.test(page) || /\d\d:\d\d/.test(/<table[\s\S]*<\/table>/.exec(page)?.[0] ?? ""),
      (/<table[\s\S]*<\/table>/.exec(page)?.[0] ?? "").slice(0, 300),
    );
  }

  /* ---------------- times of day, however they were typed ---------------- */
  {
    const r = rng(5),
      G = ["Tawny owl", "Barn owl"],
      rows = Array.from({ length: 120 }, (_, i) => ({
        g: G[i % 2]!,
        m: Math.max(1200, Math.min(1780, Math.round((i % 2 ? 1380 : 1470) + 90 * gauss(r)))),
      })),
      t = G.map((g): [string, number, number] => {
        const v = rows.filter((q) => q.g === g);
        return [g, v.filter((q) => q.m < 1440).length, v.length];
      }),
      c = parts({
        part: "Before midnight",
        whole: "Calls",
        measure: "Owl calls before midnight",
        title: "Barn owls call earlier",
        rowIs: "owl",
        rows: t,
      }),
      say = report(`${t[1]![1]} of ${t[1]![2]} barn owl calls came before midnight, against ${t[0]![1]} of ${t[0]![2]} for tawny owls.`);
    const h = (m: number) => Math.floor(m / 60) % 24,
      mm = (m: number) => two(m % 60),
      ways: [string, (m: number) => string][] = [
        ["19:55", (m) => `${two(h(m))}:${mm(m)}`],
        ["19.55", (m) => `${two(h(m))}.${mm(m)}`],
        ["7.55pm", (m) => `${h(m) % 12 || 12}.${mm(m)}${h(m) < 12 ? "am" : "pm"}`],
        ["7:55 PM", (m) => `${h(m) % 12 || 12}:${mm(m)} ${h(m) < 12 ? "AM" : "PM"}`],
        ["1955", (m) => `${two(h(m))}${mm(m)}`],
        ["19:55:10", (m) => `${two(h(m))}:${mm(m)}:${two((m * 7) % 60)}`],
      ],
      no: string[] = [];
    const files: [string, InFile][] = [
      ...ways.map(([k, f]): [string, InFile] => [k, T("owls.csv", `Call,Owl,Time\n${rows.map((q, i) => `${i + 1},${q.g},${f(q.m)}`).join("\n")}\n`)]),
      [
        "a spreadsheet's times",
        await book("owls.xlsx", [
          { name: "Calls", rows: [["Call", "Owl", "Time"], ...rows.map((q, i): Put[] => [i + 1, q.g, { v: (q.m % 1440) / 1440, f: "hh:mm" }])] },
        ]),
      ],
      [
        "a spreadsheet's dates and times",
        await book("owls.xlsx", [
          {
            name: "Calls",
            rows: [
              ["Call", "Owl", "Recorded"],
              ...rows.map((q, i): Put[] => [i + 1, q.g, { v: 45810 + (i % 7) + q.m / 1440, f: "dd/mm/yyyy hh:mm" }]),
            ],
          },
        ]),
      ],
    ];
    for (const [k, f] of files) {
      const x = await run([f, say], c);
      if (!x.drawn || x.b!.cut!.v !== 24) no.push(`${k}: ${x.b?.y} ${x.d?.why}`);
    }
    is(`midnight is found in each of ${files.length} ways to type a time`, !no.length, no.join("; "));
    // Numbers with a dot that are no times: some go past 59 after it.
    const x = await run([T("owls.csv", `Call,Owl,Time\n${rows.map((q, i) => `${i + 1},${q.g},${(5 + 14 * r()).toFixed(2)}`).join("\n")}\n`), say], c);
    is("times in seconds are no times of day", !x.line, `${x.b?.y}`);
  }

  /* ---------------- the line itself, in or out ---------------- */
  {
    const r = rng(80),
      rows = Array.from({ length: 90 }, (_, i) => ({
        g: i % 2 ? "Weekday" : "Saturday",
        v: r() < (i % 2 ? 0.2 : 0.5) ? int(r, 9, 18) : int(r, 18, 60),
      })),
      t = ["Saturday", "Weekday"].map((g): [string, number, number] => {
        const v = rows.filter((q) => q.g === g);
        return [g, v.filter((q) => q.v <= 18).length, v.length];
      });
    const x = await run(
      [
        T("wall.csv", `Visitor,Day,Age\n${rows.map((q, i) => `${i + 1},${q.g},${q.v}`).join("\n")}\n`),
        report(`${t[0]![1]} of ${t[0]![2]} visitors on Saturday were under 18, and ${t[1]![1]} of ${t[1]![2]} on a weekday.`),
      ],
      parts({
        part: "Under 18",
        whole: "Visitors",
        measure: "Visitors under 18",
        title: "Saturday brings the younger climbers",
        rowIs: "day",
        rows: t,
      }),
    );
    is(
      "the counts settle whether 18 itself is under 18, and the page says so",
      x.drawn && x.b!.cut!.op === "<=" && /A visitor at exactly 18 counts as "under 18" here\./.test((x.d!.every!.recipe.notes ?? []).join(" ")),
      `${x.b?.cut?.op} ${(x.d?.every?.recipe.notes ?? []).join(" ")}`,
    );
  }

  /* ---------------- percentages alone ---------------- */
  {
    let n = 0,
      got = 0,
      other = 0;
    const no: string[] = [];
    for (let s = 0; s < ROUNDS; s++)
      for (const k of await cases(s)) {
        if (k.c.kind !== "shares") continue;
        n++;
        const t = countsOf(k.c),
          p = t.map(([a, b]) => ((100 * a!) / b!).toFixed(b! < 100 ? 0 : 1)),
          part = k.c.across[0]!.name,
          c = percents({ measure: k.c.measure, title: k.c.title, rows: k.c.rows.map((r, i) => [r.name, [p[i]!]]), rowIs: k.c.rowIs });
        const x = await run(
          [
            ...k.files.filter((f) => !isReport(f)),
            report(
              `${k.c.rows.map((r, i) => `${r.name}: ${p[i]}% ${/^[A-Z]{2}|^pH/.test(part) ? part : part.charAt(0).toLowerCase() + part.slice(1)}`).join(". ")}.${k.id === "buses" ? " A bus is late when it is more than 3 minutes behind the timetable." : ""}`,
            ),
          ],
          c,
        );
        if (x.drawn && x.b!.cut!.of === k.want.of && x.b!.cut!.op === k.want.op) got++;
        else {
          if (x.line) other++;
          no.push(`${k.id} ${s}`);
        }
      }
    // The words by a share come from the line itself here, so the share has to be of the side they name, wherever they are read.
    let m = 0,
      wrong = 0;
    const bad: string[] = [];
    for (let s = 0; s < 2 * ROUNDS; s++)
      for (const k of await cases(s)) {
        if (k.c.kind !== "shares") continue;
        const t = countsOf(k.c),
          pc = (a: number, b: number) => ((100 * a) / b).toFixed(b < 100 ? 0 : 1),
          part = k.c.across[0]!.name,
          whole = k.c.across[1]!.name,
          p = t.map(([a, b]) => pc(b! - a!, b!));
        if (p.join() === t.map(([a, b]) => pc(a!, b!)).join()) continue;
        for (const [how, c] of [
          ["measure", { measure: k.c.measure, title: k.c.title }],
          ["title", { measure: `Share of ${whole.toLowerCase()}`, title: `${part}: ${k.c.title}` }],
          ["sentence", { measure: `Share of ${whole.toLowerCase()}`, title: k.c.title }],
        ] as const) {
          m++;
          const x = await run(
            [
              ...k.files.filter((f) => !isReport(f)),
              report(
                `${k.c.rows.map((r, i) => `${r.name}: ${p[i]}% ${/^[A-Z]{2}|^pH/.test(part) ? part : part.charAt(0).toLowerCase() + part.slice(1)}`).join(". ")}.`,
              ),
            ],
            percents({ ...c, rows: k.c.rows.map((r, i) => [r.name, [p[i]!]]), rowIs: k.c.rowIs }),
          );
          if (x.drawn) {
            wrong++;
            bad.push(`${k.id} ${s} (${how}): ${p.join(" and ")} "${x.d?.every?.recipe.names.share}"`);
          }
        }
      }

    is("percentages of the other side draw no line", !wrong, bad.join("; "));

    is("percentages alone draw the line the words name, or none", !other && got >= n / 2, `${got} of ${n}, ${other} wrong`);
  }
  {
    // Two percentages for each place, before and after.
    const r = rng(81),
      G = ["High Street", "Mill Lane", "Station Road"],
      P = ["Before", "After"],
      rows = Array.from({ length: 360 }, (_, i) => ({
        g: G[i % 3]!,
        p: P[i < 180 ? 0 : 1]!,
        v: Math.round((i < 180 ? 31 : 27.5) + [0, 2, -1][i % 3]! + 4.2 * gauss(r)),
      })),
      pc = (g: string, p: string) => {
        const v = rows.filter((q) => q.g === g && q.p === p);
        return ((100 * v.filter((q) => q.v > 30).length) / v.length).toFixed(1);
      },
      t = G.map((g): [string, string[]] => [g, P.map((p) => pc(g, p))]);
    const x = await run(
      [
        T("speeds.csv", `Road,When,Speed (mph)\n${rows.map((q) => `${q.g},${q.p},${q.v}`).join("\n")}\n`),
        report(`${t.map(([g, [a, b]]) => `On ${g} ${a}% of drivers were over 30 mph before the cushions and ${b}% after`).join(". ")}.`),
      ],
      percents({ measure: "Drivers over 30 mph", title: "Fewer drivers broke 30 mph after the cushions went in", rowIs: "road", across: P, rows: t }),
    );
    is(
      "percentages before and after, for three roads, are drawn at the line or left as they are",
      !!x.b?.cut && x.b.cut.v === 30 && (!!x.d?.every || !!x.d?.why),
      `${x.b?.y} ${x.d?.why}`,
    );
  }

  {
    // Percentages nobody worked out from this file, beside the right names.
    let n = 0,
      luck = 0;
    const bad: string[] = [];
    for (let s = 0; s < 2 * ROUNDS; s++)
      for (const k of await cases(s)) {
        if (k.c.kind !== "shares") continue;
        const t = countsOf(k.c),
          r = rng(4000 + 100 * s + k.id.charCodeAt(0) * 3 + k.id.length),
          part = k.c.across[0]!.name,
          pc = (a: number, b: number) => ((100 * a) / b).toFixed(b < 100 ? 0 : 1),
          real = t.map(([a, b]) => pc(a!, b!)).join();
        for (let q = 0; q < 5; q++) {
          const p = t.map(([a, b]) =>
            pc(
              Array.from({ length: b! }, () => (r() < a! / b! ? 1 : 0) as number).reduce((x, y) => x + y, 0),
              b!,
            ),
          );
          if (p.join() === real) continue;
          n++;
          const x = await run(
            [
              ...k.files.filter((f) => !isReport(f)),
              report(`${k.c.rows.map((z, i) => `${z.name}: ${p[i]}% ${part.charAt(0).toLowerCase() + part.slice(1)}`).join(". ")}.`),
            ],
            percents({ measure: k.c.measure, title: k.c.title, rows: k.c.rows.map((z, i) => [z.name, [p[i]!]]), rowIs: k.c.rowIs }),
          );
          if (x.drawn) {
            luck++;
            bad.push(`${k.id} ${s}: ${p.join(" and ")} for ${real}`);
          }
        }
      }

    is("percentages by luck draw no line", luck <= 0.01 * n, bad.join("; "));
  }

  /* ---------------- small groups, long names and many of them ---------------- */
  {
    const of = async (G: string[], per: number[], mean: number[]) => {
      const r = rng(7 + G.length),
        rows = G.flatMap((g, k) => Array.from({ length: per[k]! }, () => ({ g, v: Number((mean[k]! + 3 * gauss(r)).toFixed(1)) }))),
        t = G.map((g): [string, number, number] => {
          const v = rows.filter((q) => q.g === g);
          return [g, v.filter((q) => q.v < 20).length, v.length];
        }),
        x = await run(
          [
            T("times.csv", `Runner,Club,Time (min)\n${rows.map((q, i) => `${i + 1},"${q.g}",${q.v}`).join("\n")}\n`),
            report(`${t.map(([g, a, b]) => `${g}: ${a} of ${b} runners took under 20 minutes`).join(". ")}.`),
          ],
          parts({
            part: "Under 20 minutes",
            whole: "Runners",
            measure: "Runners who took under 20 minutes",
            title: "The first club was the quickest",
            rowIs: "club",
            rows: t,
          }),
        );
      return { x, t, g: x.d?.every, words: x.d?.every ? wordsOf(layout(x.d.every, 720).svg, guess(1)).map((q) => q.t) : [] };
    };
    const tiny = await of(["Harriers", "Striders", "Juniors", "Veterans"], [8, 7, 9, 8], [18, 20, 21, 23]);
    is(
      "in groups of under ten the count is said and no percentage",
      !!tiny.g && tiny.t.every(([, a, b]) => tiny.words.includes(`${a} of ${b}`)) && !tiny.words.some((w) => /%/.test(w)),
      tiny.words.join(" | "),
    );
    const long = await of(
        ["The Harriers of the lower valley and the upper moor road", "Striders who train on Tuesday evenings only", "Juniors"],
        [30, 28, 31],
        [18, 20, 22],
      ),
      eight = await of(["Alder", "Birch", "Cedar", "Damson", "Elm", "Fir", "Gorse", "Hazel"], Array(8).fill(20), [16, 17, 18, 19, 20, 21, 22, 23]),
      bad = [tiny, long, eight].flatMap(({ g }, k) =>
        g
          ? [290, 320, 340, 390, 480, 640, 720].flatMap((w) => {
              const L = layout(g, w);
              return [...faults(L), ...covered(L)].map((f) => `${k} at ${w}: ${f}`);
            })
          : [`${k} isn't drawn`],
      );
    is("long names and eight groups fit at every width", !bad.length, bad.slice(0, 5).join("; "));
    // A file's own column headed "share", with an average for each group and a target, is no share at a line.
    const rent = Array.from({ length: 60 }, (_, i) => ({
        g: i % 2 ? "South" : "North",
        v: Number((30 + (i % 2) * 8 + 6 * gauss(rng(500 + i))).toFixed(1)),
      })),
      avg = (g: string) => {
        const v = rent.filter((q) => q.g === g).map((q) => q.v);
        return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2);
      },
      mean = await run(
        [
          T("rent.csv", `home,region,share\n${rent.map((q, i) => `${i + 1},${q.g},${q.v}`).join("\n")}\n`),
          report(`The average share was ${avg("North")} in the North and ${avg("South")} in the South. The target was under 35.`),
        ],
        {
          kind: "dots",
          measure: "share",
          unit: "",
          across: [],
          rows: ["North", "South"].map((name) => ({ name, cells: [{ v: Number(avg(name)), dp: 2, text: avg(name) }] })),
          rowIs: "region",
          rowsAre: "",
          strong: [],
          title: "The South has the higher share",
          limit: { v: 35, dp: 0, text: "35", name: "Target", on: "" },
        } as unknown as Copied,
      );
    is(
      'a column headed "share" is drawn as any other',
      !mean.line &&
        !!mean.d?.every &&
        !mean.d.every.recipe.facts.some((f) => f.kind === "share") &&
        figure(mean.d.every, [340, 720]).html.length > 1000,
      `${mean.b?.y} ${mean.d?.why}`,
    );
    const page = long.g ? figure(long.g, [720]).html : "",
      press = /<details[\s\S]*<\/details>/.exec(page)?.[0] ?? "",
      seen = page
        .replace(press, "")
        .replace(/<div class="gx-sr">[\s\S]*?<\/div>/g, " ")
        .replace(/<desc[\s\S]*?<\/desc>|<title[\s\S]*?<\/title>| aria-label="[^"]*"/g, " ")
        .replace(/<[^>]+>/g, " ");
    is(
      "where the page would hold too many words, the counts wait for the press",
      !!press && !/\d+ of \d+/.test(seen) && long.t.every(([, a, b]) => press.includes(`${a} of ${b}`)),
      `${seen.replace(/\s+/g, " ")} || ${press.replace(/<[^>]+>/g, " ")}`,
    );
  }

  /* ---------------- files of all sorts, and shares taken at a line on one of their columns ---------------- */
  {
    const pick = <T,>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
    let real = 0,
      got = 0,
      wrong = 0,
      asked = 0,
      luck = 0,
      nowhere = 0,
      luck1 = 0;
    const bad: string[] = [];
    for (let s = 0; s < 60 * ROUNDS; s++) {
      const r = rng(5000 + s),
        m = await randomFile(r, int(r, 30, 260)),
        t = m.tables.find((q) => q.cols.some((c) => c.type === "number" && c.num && !c.made));
      if (!t) continue;
      const nums = t.cols.filter((c) => c.type === "number" && c.num && !c.made && c.unit),
        gs = t.cols.filter((c) => c.levels && !c.made && c.levels.length >= 2 && c.levels.length <= 5 && !/^(?:yes|no)$/i.test(c.levels[0]!));
      if (!nums.length || !gs.length) continue;
      const x = pick(r, nums),
        g = pick(r, gs),
        v = [...x.num!].filter((q) => q === q).sort((a, b) => a - b),
        at = Number(v[Math.floor(v.length * (0.25 + 0.5 * r()))]!.toPrecision(2)),
        over = r() < 0.5,
        unit = x.unit!,
        line = unit === "£" ? `£${at}` : `${at} ${unit}`,
        head = x.name.replace(/\s*\(.*\)$/, "").toLowerCase(),
        part = `${over ? "Over" : "Under"} ${line}`;
      const wholes = g.levels!.map((_, k) => [...x.num!].filter((q, i) => q === q && g.lv![i] === k).length),
        true1 = g.levels!.map((_, k) => [...x.num!].filter((q, i) => q === q && g.lv![i] === k && (over ? q > at : q < at)).length);
      if (wholes.some((n) => n < 4) || !true1.some((n, i) => n && n < wholes[i]!)) continue;
      const ask = (p: number[], w: number[]) => {
        const rows = g.levels!.map((l, k): [string, number, number] => [l, p[k]!, w[k]!]),
          c = parts({
            part,
            whole: "Readings",
            measure: `Readings with a ${head} ${part.toLowerCase()}`,
            title: "One of them stood out",
            rowIs: g.name.toLowerCase(),
            rows,
          });
        return behind(c, {
          ...m,
          sentences: [
            ...m.sentences,
            ...rows.map(
              ([l, a, b]) =>
                ({ ...(m.sentences[0] ?? {}), text: `In ${l} ${a} of ${b} readings were ${part.toLowerCase()}.` }) as (typeof m.sentences)[number],
            ),
          ],
        });
      };
      real++;
      const b = ask(true1, wholes);
      if (b?.cut && b.hit === b.of && b.cut.of === x.name) got++;
      else if (b?.cut && b.hit === b.of) {
        wrong++;
        bad.push(`${s} ${part} ${x.name}: ${b.y}`);
      }
      for (let q = 0; q < 4; q++) {
        const p = wholes.map((n, i) => Array.from({ length: n }, () => (r() < true1[i]! / n ? 1 : 0) as number).reduce((a, z) => a + z, 0));
        if (p.join() === true1.join() || p.every((n) => !n)) continue;
        asked++;
        const z = ask(p, wholes);
        if (z?.cut && z.hit === z.of) {
          luck++;
          bad.push(`${s} parts by luck: ${z.y}`);
        }
      }
      for (let q = 0; q < 2; q++) {
        const w = wholes.map((n) => Math.max(2, Math.round(n * (0.6 + 0.8 * r())))),
          p = w.map((n) => int(r, 0, n));
        if (w.join() === wholes.join()) continue;
        nowhere++;
        const z = ask(p, w);
        if (z?.cut && z.hit === z.of) {
          luck1++;
          bad.push(`${s} numbers from nowhere: ${z.y}`);
        }
      }
    }

    is("in files of all sorts most shares taken at a line are found, and at no other line", got >= 0.6 * real && !wrong, bad.slice(0, 5).join("; "));
    is("shares made up for files of all sorts draw no line", luck + luck1 <= 0.004 * (asked + nowhere), bad.slice(0, 8).join("; "));
  }

  /* ---------------- how long it takes, and more readings than a strip holds ---------------- */
  {
    const log = (n: number, seed: number) => {
      const r = rng(seed),
        G = ["North", "South", "East", "West"],
        rows = Array.from({ length: n }, (_, i) => ({
          g: G[i % 4]!,
          m: Math.max(1020, Math.min(1860, Math.round([1380, 1460, 1420, 1500][i % 4]! + 130 * gauss(r)))),
          w: Math.max(0, 9 + 5 * gauss(r)),
          a: int(r, 11, 80),
        })),
        hm = (m: number) => `${two(Math.floor(m / 60) % 24)}:${two(m % 60)}`,
        day = (i: number) => new Date(Date.UTC(2025, 0, 1 + (i % 300))).toISOString().slice(0, 10);
      const file = T(
          "log.csv",
          `Call,Date,Depot,Time,Wait (min),Age,Length (min),Cost (£),Score,Kind,Solved?,Closed\n${rows.map((q, i) => `${i + 1},${day(i)},${q.g},${hm(q.m)},${q.w.toFixed(1)},${q.a},${(3 + 20 * r()).toFixed(1)},${(4 + 30 * r()).toFixed(2)},${int(r, 1, 10)},${["phone", "chat", "post"][int(r, 0, 2)]},${r() < 0.6 ? "yes" : "no"},${day(i + int(r, 0, 9))}`).join("\n")}\n`,
        ),
        t = G.map((g): [string, number, number] => {
          const v = rows.filter((q) => q.g === g);
          return [g, v.filter((q) => q.m < 1440).length, v.length];
        }),
        wait = G.map((g): [string, number, number] => {
          const v = rows.filter((q) => q.g === g);
          return [g, v.filter((q) => Number(q.w.toFixed(1)) > 10).length, v.length];
        });
      return { file, t, wait, r };
    };
    const say = (t: [string, number, number][], how: string) => report(`${t.map(([g, a, b]) => `${g}: ${a} of ${b} calls ${how}`).join(". ")}.`),
      clock = (t: [string, number, number][]) =>
        parts({
          part: "Before midnight",
          whole: "Calls",
          measure: "Calls before midnight",
          title: "The north depot is busy early",
          rowIs: "depot",
          rows: t,
        }),
      wait = (t: [string, number, number][]) =>
        parts({
          part: "Waited more than 10 minutes",
          whole: "Calls",
          measure: "Calls that waited more than 10 minutes",
          title: "Waits were long everywhere",
          rowIs: "depot",
          rows: t,
        });
    const L = log(5000, 91),
      off = (t: [string, number, number][]) => t.map(([g, a, b], i): [string, number, number] => [g, a + [37, -41, 29, -33][i]!, b]),
      slow: string[] = [];
    let worst = 0,
      far = 0,
      drew = true;
    await run([log(600, 92).file, say(L.t, "came before midnight")], clock(L.t));
    for (const [what, t, how, c, found] of [
      ["a clock", L.t, "came before midnight", clock, true],
      ["a clock, numbers that aren't the file's", off(L.t), "came before midnight", clock, false],
      ["a length of time", L.wait, "waited more than 10 minutes", wait, true],
      ["a length of time, numbers that aren't the file's", off(L.wait), "waited more than 10 minutes", wait, false],
    ] as const) {
      const m = await readAll([L.file, say(t, how)]),
        c1 = c(t),
        ms: number[] = [];
      let b: ReturnType<typeof behind> = null;
      for (let k = 0; k < 3; k++) {
        const t0 = process.cpuUsage();
        b = behind(c1, m);
        const u = process.cpuUsage(t0);
        ms.push((u.user + u.system) / 1000);
      }
      const mid = ms.sort((x, y) => x - y)[1]!;
      worst = Math.max(worst, mid);
      const looked = hunt(c1, m, Infinity).work / 1e6;
      far = Math.max(far, looked);
      slow.push(`${what} ${Math.round(mid)} ms, ${looked.toFixed(2)} million rows looked at`);
      if (found !== !!b?.cut) {
        drew = false;
        slow.push(`(${found ? "not found" : "found by luck"})`);
      }
    }

    is("each search of 5,000 rows and 12 columns ends as it should", drew, slow.join("; "));
    is("a search of 5,000 rows and 12 columns looks at no more than 2 million", far <= 2, `${far.toFixed(2)} million, ${Math.round(worst)} ms`);
    const five = await run([L.file, say(L.t, "came before midnight")], clock(L.t)),
      P = five.d?.every ? [340, 720].map((w) => layout(five.d!.every!, w)) : [];
    is(
      "five thousand readings are drawn as strips, and the shares are still the write-up's",
      five.drawn &&
        P.every(
          (l, k) =>
            !faults(l).length &&
            L.t.every(([, a, b]) =>
              wordsOf(l.svg, guess(1)).some((q) => q.t.includes(`${a.toLocaleString("en-GB")} of ${b.toLocaleString("en-GB")}`)),
            ) &&
            (k === 1 || l.hits.x.length <= 5000),
        ),
      P.flatMap((l) => faults(l))
        .slice(0, 4)
        .join("; ") || `${five.d?.why}`,
    );
    const N = log(9000, 93),
      nine = await run([N.file, say(N.t, "came before midnight")], clock(N.t));
    const thin = nine.d?.every?.recipe.thin,
      W9 = nine.d?.every
        ? wordsOf(layout(nine.d.every, 720).svg, guess(1))
            .map((q) => q.t)
            .join(" ")
        : "";
    is(
      "of more readings than a strip holds an even part is drawn, the page says how many, and the counts are of all of them",
      nine.drawn &&
        !!thin &&
        thin.of === 9000 &&
        thin.shown <= 6000 &&
        N.t.every(([, a, b]) => W9.includes(`${a.toLocaleString("en-GB")} of ${b.toLocaleString("en-GB")}`)) &&
        /5,\d{3} of 9,000/.test(figure(nine.d!.every!, [720]).html),
      JSON.stringify(thin),
    );
  }
});
