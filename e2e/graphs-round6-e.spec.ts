import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { type Checked } from "../components/graphs/draw";
import { countAlone } from "../components/graphs/draw/counted";
import { CAUTION } from "../components/graphs/draw/doubt";
import { countWords, figure } from "../components/graphs/draw/figure";
import { guess, type Measure } from "../components/graphs/draw/text";
import { linesOf, type Word, wordsOf } from "./fixtures/graphs/cases/clear";
import { dice, fact, group, made, num, order, recipe, rows, says } from "./fixtures/graphs/cases/made";
import { KINDS, roll } from "./fixtures/graphs/cases/random";

/**
 * What the last fresh reader found in the drawings of round six, each settled as a rule and held to what a reader sees.
 * Every project here is made up for this file. Each rule has cases that must change and cases that must not.
 */
test("what the last fresh reader found in the drawings of round six, each settled as a rule and held to what a reader sees", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 900));
  type Seg = readonly [number, number, number, number];
  const PHONES = [320, 340, 390] as const,
    r0 = Math.round;
  /** Letters as the server takes them to be, and a little narrower, as they are on the page. */
  const letters =
    (k = 1): Measure =>
    (t, s, f) =>
      guess(1)(t, s, f) * k;
  const plain = (t: string) =>
    t
      .replace(/\u00a0/g, " ")
      .replace(/\u2019/g, "'")
      .toLowerCase();
  /** The level line of a limit, drawn whole or as a run of short pieces. */
  const levelOf = (svg: string) =>
    linesOf(svg)
      .filter((q) => /gx-guide\b/.test(q.cls))
      .map((q) => q.at.filter((s) => Math.abs(s[1] - s[3]) < 0.6))
      .filter((f) => f.length)
      .map((f): Seg => [Math.min(...f.map((s) => Math.min(s[0], s[2]))), f[0]![1], Math.max(...f.map((s) => Math.max(s[0], s[2]))), f[0]![1]])
      .filter((s) => s[2] - s[0] > 60)
      .at(-1);
  /** How far a point is from some words. */
  const away = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
    Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));

  type D = ReturnType<typeof figure>["drawings"][number];
  const kept = new WeakMap<Checked, Map<string, D>>();
  /** One drawing of a page, with letters of a certain width. Kept, for the sections that look at the same one. */
  function draw(g: Checked, w: number, k: number): D {
    const of = kept.get(g) ?? new Map<string, D>(),
      key = `${w} ${k}`,
      d = of.get(key) ?? figure(g, [w], { measure: letters(k) }).drawings[0]!;
    kept.set(g, of.set(key, d));
    return d;
  }
  /** Where a limit's name stands at one size: at its line or off it with a pointer, how far from the nearest dot and the nearest other level line, and how close other words come on a row of its own. */
  function named(g: Checked, w: number, k = 1) {
    const m = letters(k),
      d = draw(g, w, k),
      name = plain(g.recipe.guide!.name!),
      val = g.recipe.stated.find((f) => f.id === g.recipe.guide!.at)!.text.replace(/\u00a0/g, " "),
      own = levelOf(d.svg),
      T = wordsOf(d.svg, m).filter((q) => !/gx-tk/.test(q.cls));
    let mine: Word[] = [];
    T.forEach((_, i) => {
      for (let n = 1; n <= 5 && !mine.length; n++) {
        const t = plain(
          T.slice(i, i + n)
            .map((q) => q.t)
            .join(" "),
        );
        if (t.startsWith(name) && t.includes(val.toLowerCase())) mine = T.slice(i, i + n);
      }
    });
    if (!own || !mine.length) return { at: "off the picture" as const, say: `${w}: off the picture` };
    const x = Math.min(...mine.map((q) => q.x)),
      y = Math.min(...mine.map((q) => q.y)),
      b = { x, y, w: Math.max(...mine.map((q) => q.x + q.w)) - x, h: Math.max(...mine.map((q) => q.y + q.h)) - y },
      line = own[1],
      near = (px: number, py: number) => away(b, px, py) < 9;
    const lead = linesOf(d.svg)
        .filter((q) => /gx-lead\b/.test(q.cls))
        .flatMap((q) => q.at)
        .map((s): Seg => (near(s[0], s[1]) ? s : [s[2], s[3], s[0], s[1]]))
        .find((s) => near(s[0], s[1]) && Math.abs(s[3] - line) < 5),
      dots = d.hits.x.map((q, i) => [q, d.hits.y[i]!] as const);
    const dot = Math.min(...dots.map(([p, q]) => away(b, p, q))),
      rule = Math.min(
        99,
        ...linesOf(d.svg)
          .filter((q) => /gx-(?:grid|axis)\b/.test(q.cls))
          .flatMap((q) => q.at)
          .filter((s) => Math.abs(s[1] - s[3]) < 0.6 && Math.abs(s[1] - line) > 1 && Math.min(s[0], s[2]) < b.x + b.w && Math.max(s[0], s[2]) > b.x)
          .map((s) => Math.max(b.y - s[1], s[1] - b.y - b.h, 0)),
      );
    const row = Math.min(
        99,
        ...mine.flatMap((q) =>
          T.filter((o) => !mine.includes(o) && Math.min(q.y + q.h, o.y + o.h) - Math.max(q.y, o.y) > Math.min(q.h, o.h) * 0.3).map((o) =>
            Math.max(o.x - q.x - q.w, q.x - o.x - o.w),
          ),
        ),
      ),
      alone = lead ? Math.min(...dots.map(([p, q]) => Math.hypot(p - lead[2], q - lead[3]))) : 99,
      at = lead ? ("pointer" as const) : ("line" as const);
    return {
      at,
      b,
      dot,
      rule,
      row,
      alone,
      lean: lead ? Math.abs(lead[0] - lead[2]) : 0,
      away: Math.max(line - b.y - b.h, b.y - line),
      say: `${w}: ${at}, ${r0(dot)} from a dot, ${r0(rule)} from a grid line, ${r0(row)} along its row${lead ? `, the pointer leans ${r0(Math.abs(lead[0] - lead[2]))} and ends ${r0(alone)} from a dot` : ""}`,
    };
  }
  type Named = ReturnType<typeof named>;
  const tell = (l: readonly { id: string; q: Named }[]) => [l.length, l.slice(0, 8).map((p) => `${p.id} at ${p.q.say}`)];

  /** Twelve weeks of late buses, six before a new timetable and six after it, with a ceiling between the two averages. */
  const buses = (limit: string, late: readonly number[]): Checked => {
    const D = rows(
      num("Late", [...late], 1),
      order(
        "Week",
        late.map((_, i) => i + 1),
      ),
    );
    return {
      recipe: recipe({
        form: "time",
        x: "Week",
        y: ["Late"],
        centre: "mean",
        title: "Fewer buses ran late under the new timetable",
        mark: "F2",
        steps: ["F1", "F2"],
        note: "The new timetable ran by day only",
        noteOn: "Week >= 7",
        guide: { kind: "level", at: "S1", axis: "y", name: limit },
        stated: [says("S1", "6.5", 6.5)],
        names: { Late: "Late buses in every 1,000", Week: "Week", row: "week", F1: "Old timetable", F2: "New timetable" },
        facts: [fact(D, "F1", "mean", "Late", "Week <= 6", { dp: 1 }), fact(D, "F2", "mean", "Late", "Week >= 7", { dp: 1 })],
      }),
      data: D,
    };
  };
  const bent = new Map<number, { g: Checked; mid: number[]; limit: number; dp: number }>();
  const bends = (i: number) => bent.get(i) ?? (bent.set(i, bendsOf(i)), bent.get(i)!);
  /** Four to nine blocks of rising weight and how far a frame bent under each, copied from a report's table so that every number is printed, with a limit somewhere among them. */
  function bendsOf(i: number): { g: Checked; mid: number[]; limit: number; dp: number } {
    const D = dice(i * 7919 + 11),
      n = D.int(4, 9),
      shape = D.pick(["fall", "rise", "hump", "dip", "line", "flat"]),
      top = D.pick([1, 8, 40, 900]),
      dp = top < 5 ? 2 : top < 100 ? 1 : 0,
      u = D.pick(["mm", "\u00b0C", "%", "", "minutes"]);
    const mid = Array.from({ length: n }, (_, k) => {
      const t = k / (n - 1),
        j = D.bell() * 0.05;
      return Number(
        (
          top *
          (j +
            (shape === "fall"
              ? 0.3 + 0.7 * Math.exp(-3.2 * t)
              : shape === "rise"
                ? 1 - 0.7 * Math.exp(-3.2 * t)
                : shape === "hump"
                  ? 0.35 + 0.6 * Math.sin(Math.PI * t)
                  : shape === "dip"
                    ? 0.95 - 0.6 * Math.sin(Math.PI * t)
                    : shape === "flat"
                      ? 0.6 + 0.09 * D.bell()
                      : 0.3 + 0.6 * t))
        ).toFixed(dp),
      );
    });
    const sorted = [...mid].sort((a, b) => a - b),
      j = D.int(1, n - 1),
      limit = Number(((sorted[j - 1]! + sorted[j]!) / 2).toFixed(dp)),
      first = Math.max(
        0,
        mid.findIndex((v, k) => k && v < limit !== mid[0]! < limit),
      ),
      names = mid.map((_, k) => `${k * 20} g`),
      data = rows(
        { name: "Block", type: "order", levels: names, v: names.map((_, k) => k), at: names.map((_, k) => k * 20), unit: "g" } as Parameters<
          typeof rows
        >[0],
        num("Bend", mid, dp, u || undefined),
      );
    return {
      mid,
      limit,
      dp,
      g: {
        recipe: recipe({
          form: "time",
          small: "run",
          from: { kind: "doc-table", file: "report.md", part: "table 1" },
          x: "Block",
          y: ["Bend"],
          title: "A heavier block brought the bend past the limit",
          mark: "F1",
          guide: {
            kind: "level",
            at: "S1",
            axis: "y",
            name: D.pick([
              "Limit in the rules",
              "Safe limit",
              "Target",
              "Level the club promised in 2019",
              "Lowest pass mark for the frame",
              "Most the council allows",
            ]),
          },
          stated: [says("S1", `${limit.toFixed(dp)}${u ? `${u === "%" ? "" : " "}${u}` : ""}`, limit, u || undefined)],
          facts: [fact(data, "F1", "value", "Bend", `Block = ${names[first]}`, { dp })],
          names: { row: "block", Block: "Weight of the block", Bend: "Bend of the frame" },
        }),
        data,
      },
    };
  }

  /** Sixty such frames at four widths, with letters as wide as they are on the page. */
  const FRAMES = Array.from({ length: 60 }, (_, k) => k + 1).flatMap((i) => [...PHONES, 720].map((w) => ({ i, w }))),
    PAGE = 0.98;

  /* ================ 1. a limit's name that can't sit at its line is still read as that line's name ================ */
  {
    const LIMS = [
        "Most the council allows 6.5",
        "Council\u2019s late-bus ceiling 6.5",
        "Limit in the rules 6.5",
        "Level the club promised in 2019, 6.5",
        "Trust ceiling 6.5",
      ],
      pages: { id: string; q: Named }[] = [];
    for (let i = 1; i <= 24; i++) {
      const D = dice(i * 4409 + 3),
        limit = D.pick(LIMS),
        g = buses(
          limit,
          Array.from({ length: 12 }, (_, k) => Math.max(0.4, Math.round((k < 6 ? 8.8 : 5) * 10 + D.bell() * 26) / 10)),
        );
      for (const w of PHONES) pages.push({ id: `buses ${i}`, q: named(g, w) });
    }
    const led = pages.filter(({ q }) => q.at === "pointer"),
      bad = (f: (q: Extract<Named, { b: unknown }>) => boolean) => led.filter(({ q }) => "b" in q && f(q as Extract<Named, { b: unknown }>));
    is("1: some of these names do need a pointer", led.length >= 20, tell(led));
    is("1 must: the pointer stands upright, which can only be followed one way", !bad((q) => q.lean > 3).length, tell(bad((q) => q.lean > 3)));
    is(
      "1 must: the words are clear of every dot, where their number would be taken for that dot\u2019s, on all but one of the 24",
      new Set(bad((q) => q.dot < 20).map((p) => p.id)).size <= 1,
      tell(bad((q) => q.dot < 20)),
    );
    is("1 must: and of every line of the grid, whose name they would seem to be", bad((q) => q.rule < 10).length <= 1, tell(bad((q) => q.rule < 10)));
    is("1 must: the pointer ends where no dot stands", !bad((q) => q.alone < 14).length, tell(bad((q) => q.alone < 14)));
    is(
      "1 must not: a name that leaves the picture",
      !pages.some(({ q }) => q.at === "off the picture"),
      tell(pages.filter(({ q }) => q.at === "off the picture")),
    );
    // The words of an average stand over the only free part of the line. From under it the pointer meets nothing else.
    const under = buses("Council\u2019s late-bus ceiling 6.5", [11.9, 9.1, 9.6, 9.2, 9.1, 5.2, 6.3, 1.3, 3.1, 3.6, 2.7, 5.2]);
    for (const w of [320, 340] as const) {
      const q = named(under, w);
      is(
        `1 must: with other words over the free part of its line, the name hangs under it, ${w} wide`,
        q.at === "pointer" && q.lean <= 3 && q.alone >= 14 && q.dot >= 20,
        q.say,
      );
    }
    // Where every number of a line is printed, a pointer could end at a point of that line.
    const lines = FRAMES.filter(({ w }) => w < 500).map(({ i, w }) => ({ id: `frame ${i}`, q: named(bends(i).g, w, PAGE) })),
      ends = lines.filter(({ q }) => q.at === "pointer" && q.alone < 12);
    is("1 must: among printed numbers too, no pointer ends at a point of the line", !ends.length, tell(ends));
  }

  /* ================ 2. a number printed by its point stands on that point's side of a limit ================ */
  {
    /** Every number of a printed line that can be found by its own point, and those on the other side of the limit from it. */
    const numbers = (own: ReturnType<typeof bends>, w: number) => {
      const m = letters(PAGE),
        d = draw(own.g, w, PAGE),
        line = levelOf(d.svg)?.[1] ?? NaN,
        T = wordsOf(d.svg, m).filter((q) => !/gx-tk/.test(q.cls)),
        over: string[] = [];
      let found = 0,
        far = 0;
      own.mid.forEach((v, k) => {
        const t = v.toFixed(own.dp),
          x = d.hits.x[k]!,
          y = d.hits.y[k]!,
          q = T.filter((p) => plain(p.t).replace(/,/g, "").startsWith(t) && !/[a-z]{4}/.test(plain(p.t).replace("minutes", "")))
            .map((p) => ({ p, far: away(p, x, y) }))
            .sort((a, b) => a.far - b.far)[0];
        if (!q || q.far > 70) return;
        found++;
        far = Math.max(far, q.far);
        const c = q.p.y + q.p.h / 2;
        if (Math.abs(y - line) > 0.5 && c < line !== y < line) over.push(`${t}, ${v > own.limit ? "over" : "under"} ${own.limit}`);
      });
      return { all: own.mid.length, found, far, over };
    };
    type Page = { id: string } & ReturnType<typeof numbers>;
    const wrong = (l: Page[]) => l.filter((p) => p.over.length),
      sum = (l: Page[], f: (p: Page) => number) => l.reduce((n, p) => n + f(p), 0),
      list = (l: Page[]) => [l.length, l.slice(0, 12).map((p) => `${p.id}: ${p.over.join(", ")}`)];
    const pages = FRAMES.map(({ i, w }): Page => ({ id: `frame ${i} at ${w}`, ...numbers(bends(i), w) })),
      found = sum(pages, (p) => p.found);
    is(
      `2 must: of ${found} numbers printed along these lines, not one in fifty stands across the limit from its own point`,
      sum(pages, (p) => p.over.length) * 50 < found,
      list(wrong(pages)),
    );
    is("2 must not: a number is lost for it", pages.filter((p) => p.found === p.all).length >= 199 && found >= 1385, [
      pages.filter((p) => p.found === p.all).length,
      found,
    ]);
    // Three pads and up bring the fan under its limit, and the line levels off there. Printed over the limit, their numbers would say that it still shook too much.
    const pads = ["0", "2", "4", "6", "8", "10", "12"],
      shake = [52.6, 37.1, 24.9, 18.4, 17.5, 17.9, 19.1],
      desk = rows(
        { name: "Foam", type: "order", levels: pads, v: pads.map((_, k) => k), at: pads.map(Number), unit: "mm" } as Parameters<typeof rows>[0],
        num("Shake", shake, 1, "mm/s"),
      );
    const fan = {
      mid: shake,
      limit: 20,
      dp: 1,
      g: {
        recipe: recipe({
          form: "time",
          small: "run",
          from: { kind: "doc-table", file: "report.md", part: "table 1" },
          x: "Foam",
          y: ["Shake"],
          title: "Six millimetres of foam brought the fan inside the limit",
          mark: "F1",
          guide: { kind: "level", at: "S1", axis: "y", name: "Most the library allows" },
          stated: [says("S1", "20 mm/s", 20, "mm/s")],
          facts: [fact(desk, "F1", "value", "Shake", "Foam = 6", { dp: 1 })],
          names: { row: "pad", Foam: "Foam under the fan, mm", Shake: "How fast the desk shook" },
        }),
        data: desk,
      } satisfies Checked,
    };
    for (const w of [...PHONES, 720]) {
      const p = numbers(fan, w);
      is(
        `2 must: 18.4, 17.5, 17.9 and 19.1 stand under the line at 20 and the other three over it, ${w} wide`,
        p.found === 7 && !p.over.length && p.far < 26,
        p,
      );
    }
    // A long run, where only the reading picked out has its number. Its dot sits so near the limit that the line runs through it.
    const lone = (i: number) => {
      const D = dice(i * 3571 + 17),
        n = D.int(14, 30),
        limit = D.int(30, 70),
        side = D.some(0.5) ? 1 : -1,
        at = D.int(2, n - 3),
        off = D.int(4, 18) / 10,
        v = Array.from(
          { length: n },
          (_, k) => Math.round((k === at ? limit + side * off : Math.max(1, limit + (k < at ? -1 : 1) * side * (4 + D.next() * 22))) * 10) / 10,
        ),
        days = v.map((_, k) => String(k + 1));
      const data = rows(
        { name: "Day", type: "order", levels: days, v: v.map((_, k) => k), at: days.map(Number) } as Parameters<typeof rows>[0],
        num("Dust", v, 1, "mg"),
      );
      return {
        v,
        at,
        limit,
        g: {
          recipe: recipe({
            form: "time",
            small: "run",
            from: { kind: "doc-table", file: "report.md", part: "table 1" },
            x: "Day",
            y: ["Dust"],
            title: "Dust crossed the line on the day the filter came out",
            mark: "F1",
            guide: { kind: "level", at: "S1", axis: "y", name: D.pick(["Safe limit", "Limit in the rules", "Most the shop allows"]) },
            stated: [says("S1", `${limit} mg`, limit, "mg")],
            facts: [fact(data, "F1", "value", "Dust", `Day = ${at + 1}`, { dp: 1 })],
            names: { row: "day", Day: "Day", Dust: "Dust in the air" },
          }),
          data,
        } satisfies Checked,
      };
    };
    const runs = Array.from({ length: 40 }, (_, k) => k + 1).flatMap((i) => {
      const { v, at, limit, g } = lone(i);
      return ([320, 520, 720] as const).map((w) => {
        const m = letters(PAGE),
          d = draw(g, w, PAGE),
          line = levelOf(d.svg)![1],
          q = wordsOf(d.svg, m)
            .filter((p) => plain(p.t).startsWith(v[at]!.toFixed(1)) && !/gx-tk/.test(p.cls))
            .sort((a, b) => b.size - a.size)[0],
          x = d.hits.x[at]!,
          y = d.hits.y[at]!;
        return {
          id: `run ${i} at ${w}: ${v[at]!.toFixed(1)} against ${limit}`,
          there: !!q,
          far: q ? away(q, x, y) : 99,
          wrong: !!q && q.y + q.h / 2 < line !== y < line,
        };
      });
    });
    is("2 must: a number picked out just over or just under a limit stands on that side of it too", runs.filter((r) => r.wrong).length <= 1, [
      runs.filter((r) => r.wrong).length,
      runs
        .filter((r) => r.wrong)
        .slice(0, 8)
        .map((r) => r.id),
    ]);
    is(
      "2 must not: such a number is lost, or stands far from its dot",
      runs.every((r) => r.there && r.far < 60) && runs.filter((r) => r.far > 30).length <= 5,
      runs.filter((r) => !r.there || r.far > 30).map((r) => `${r.id}, ${r0(r.far)} away`),
    );
    // A joining line may cross a grey line of data to get to its own point, as it always could. Only a limit has two sides that mean something.
    for (const [i, w] of [
      [4, 720],
      [10, 720],
      [20, 340],
      [30, 520],
      [49, 720],
      [59, 720],
    ] as const) {
      const D = dice(i * 6151 + 5),
        n = D.int(4, 6),
        top = D.pick([900, 3000, 60, 400]),
        sign = D.pick([-1, -1, 1]),
        steps = Array.from({ length: n }, (_, k) => String(k + 1)),
        own = D.int(25, 60) / 100,
        a0 = D.int(8, 20) / 100,
        b0 = a0 + D.int(4, 16) / 100,
        mine = steps.map((_, k) => Math.round(sign * top * (a0 + (own - a0) * (k / (n - 1)) + D.bell() * 0.015))),
        book = steps.map((_, k) => Math.round(sign * top * (b0 + (1 - b0) * (k / (n - 1)))));
      const data = rows(
        group("Line", [...steps.map(() => "My flask"), ...steps.map(() => "Handbook")], ["My flask", "Handbook"]),
        { name: "Turns", type: "order", levels: steps, v: [...steps.keys(), ...steps.keys()], at: steps.map(Number) } as Parameters<typeof rows>[0],
        num("Heat", [...mine, ...book], 0, "kJ"),
      );
      const g: Checked = {
        recipe: recipe({
          form: "time",
          small: "run",
          from: { kind: "doc-table", file: "report.md", part: "table 1" },
          x: "Turns",
          y: ["Heat"],
          by: "Line",
          strong: "My flask",
          flip: sign < 0,
          title: "Each extra turn of the coil gave out more heat",
          mark: "F1",
          facts: [fact(data, "F1", "value", "Heat", `Line = My flask and Turns = ${n}`)],
          names: { row: "line", rows: "lines", Line: "Line", Turns: "Turns of the coil", Heat: "Heat given out" },
        }),
        data,
      };
      const T = wordsOf(draw(g, w, PAGE).svg, letters(PAGE))
          .filter((q) => !/gx-tk/.test(q.cls))
          .map((q) => q.t.replace(/\u2212/g, "-").replace(/[,\u00a0]/g, "")),
        ends = [mine[0]!, mine[n - 1]!, book[0]!, book[n - 1]!].map(String);
      is(
        `2 must not: the ends of a grey line and of a strong one lose their numbers, pair ${i} at ${w}`,
        ends.every((v) => T.some((t) => t.startsWith(v))),
        [ends, T],
      );
    }
  }

  /* ================ 3. a limit's name keeps well away from other words on its own row ================ */
  {
    const pages = FRAMES.map(({ i, w }) => ({ id: `frame ${i}`, q: named(bends(i).g, w, PAGE) })),
      at = pages.filter(({ q }) => q.at === "line"),
      close = at.filter(({ q }) => q.at !== "off the picture" && q.row < 30);
    is(
      `3 must: of ${at.length} names at their line, not one in eight has other words within 30 px on its row`,
      close.length * 8 < at.length,
      tell(close),
    );
    for (const [i, w] of [
      [24, 390],
      [33, 320],
      [40, 340],
      [43, 320],
      [60, 720],
    ] as const) {
      const q = named(bends(i).g, w, PAGE);
      is(
        `3 must: the line has room, so its name moves along it, clear of the number beside it, frame ${i} at ${w}`,
        q.at === "line" && q.row >= 30,
        q.say,
      );
    }
    // Where there is no such room, a name beside a number is still better than one with a pointer.
    for (const [i, w] of [
      [9, 340],
      [11, 390],
      [1, 390],
    ] as const) {
      const q = named(bends(i).g, w, PAGE);
      is(`3 must not: a name leaves its line for it, frame ${i} at ${w}`, q.at === "line" && q.row < 30, q.say);
    }
    is("3 must not: nor do the rest", at.length >= 230, at.length);
  }

  /* ---- the words of a page: in view, behind the press, and heard ---- */
  const clean = (t: string) =>
    t
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&rsquo;/g, "\u2019")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  function page(g: Checked, w: number) {
    const { html, drawings } = figure(g, [w]),
      part = (re: RegExp) =>
        [...html.matchAll(re)]
          .map((m) => clean(m[1]!))
          .filter(Boolean)
          .join(" "),
      on = [
        ...drawings
          .map((d) => d.svg)
          .join(" ")
          .matchAll(/<text\b(?![^>]*gx-tk)[^>]*>([\s\S]*?)<\/text>/g),
      ]
        .map((m) => clean(m[1]!))
        .join(" ");
    const head = part(/(<h3[\s\S]*?<\/h3>)/g),
      over = part(/<p class="gx-each">([\s\S]*?)<\/p>/g),
      tested = part(/<p data-tested>([\s\S]*?)<\/p>/g),
      told = part(/<p class="gx-told">([\s\S]*?)<\/p>/g),
      press = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => clean(m[1]!));
    return {
      over,
      on,
      tested,
      told,
      press,
      shown: [head, over, on, tested, told].join(" "),
      label: [...drawings[0]!.svg.matchAll(/aria-label="([^"]*)"/g)].map((m) => clean(m[1]!)).join(" "),
      count: countWords([head, over, tested, told, "How the data was read"].join(" ") + drawings.map((d) => d.svg).join(" ")),
    };
  }
  const both = (what: string, good: (p: ReturnType<typeof page>) => boolean, g: Checked) => {
      for (const w of [340, 720]) {
        const p = page(g, w);
        is(`${what}, ${w} wide`, good(p), p);
      }
    },
    times = (t: string, words: string) => t.toLowerCase().split(words.toLowerCase()).length - 1;

  /* ================ 4. a page that says a gap could be chance says how many there were ================ */
  {
    /** Two averages copied from a write-up, 50p apart, with a line they never reach. `more` makes the title longer, a word at a time. */
    const van = (tested: string, more = "", over: Partial<Checked["recipe"]> = {}): Checked => {
      const data = rows(group("Name", ["Before the stamps", "With the stamps"]), num("Average spend at the van", [6.1, 6.6], 2, "\u00a3"));
      return {
        recipe: recipe({
          form: "marks",
          small: "names",
          from: { kind: "typed", file: "report.md" },
          y: ["Average spend at the van"],
          by: "Name",
          each: "average",
          unclear: true,
          strong: "With the stamps",
          title: `A stamp card lifted spend 8%${more}`,
          tested,
          guide: { kind: "level", at: "S1", axis: "y", name: "Free cake line" },
          stated: [says("S1", "\u00a38", 8, "\u00a3")],
          names: { Name: "Name", "Average spend at the van": "Average spend at the van" },
          ...over,
        }),
        data,
      };
    };
    const line = "412 cups over six weeks before and after; no second van to compare it with",
      FILL = "but each of the cards took a while to print out at the shop".split(" "),
      upTo = (n: number) => (n ? `, ${FILL.slice(0, n).join(" ")}` : "");
    // From a page with room for the whole line to one with room for nothing, a word at a time.
    const steps = FILL.map((_, n) => ({ n, all: van(line, upTo(n)), none: van("", upTo(n)) })),
      full = steps.filter(({ none }) => page(none, 720).count + countWords(line) > 40 && page(none, 720).count < 40);
    is(
      "4: some of these pages are too full for the line and have a word to spare",
      full.length >= 3,
      steps.map(({ none }) => page(none, 720).count),
    );
    for (const { n, all } of full)
      both(
        `4 must: ${n} words more in the title: the count stays, and so does the caution, in forty words`,
        (p) => times(p.shown, "412 cups") === 1 && times(p.shown, CAUTION) === 1 && p.count <= 40,
        all,
      );
    {
      const { all } = full[full.length - 1]!;
      both(
        "4 must: the count stands alone, and what is left of the line waits behind the press",
        (p) => p.tested === "412 cups." && p.press.includes("Over six weeks before and after; no second van to compare it with."),
        all,
      );
    }
    // The same where the line itself says the doubt.
    {
      const own = "412 cups over six weeks before and after; the gap could be chance",
        short = steps.filter(({ n }) => {
          const p = page(van("The gap could be chance", upTo(n)), 720);
          return p.count < 40 && p.count + countWords("412 cups over six weeks before and after") > 40;
        });
      is("4: some pages have no room for the whole of that line, and a word to spare", short.length >= 3, short.length);
      for (const { n } of short)
        both(
          `4 must: ${n} words more in the title: the count comes before the line\u2019s own doubt`,
          (p) =>
            p.tested === "412 cups; the gap could be chance." &&
            p.press.includes("Over six weeks before and after.") &&
            !p.shown.includes(CAUTION) &&
            p.count <= 40,
          van(own, upTo(n)),
        );
    }
    const last = upTo(full[full.length - 1]!.n);
    for (const part of [
      "35 evenings before, 28 after",
      "40 cups on day one, 35 on day two after that",
      "11 cups on wet days against 8 on dry ones",
      "206 cups before and 206 cups after the change, all of them on weekdays",
    ])
      both(
        `4 must not: \u201c${part}\u201d opens with a part, which would read as the whole`,
        (p) => !p.tested && p.press.includes(`${part}.`),
        van(part, last),
      );
    both(
      "4 must not: weeks aren\u2019t what was counted",
      (p) => !p.tested,
      van("Six weeks before and after, with no second van to compare it with", last),
    );
    both(
      "4 must not: a page that says no such thing gives the whole line up, as it did",
      (p) => !p.tested && !p.shown.includes(CAUTION) && p.press.includes(`${line}.`),
      van(line, `${upTo(FILL.length)} over in the next town`, { unclear: undefined }),
    );
    both(
      "4 must not: with room for it the whole line stays",
      (p) => p.tested === "412 cups, one van." && times(p.shown, CAUTION) === 1,
      van("412 cups, one van"),
    );
    // The line over the graph has counted them, so the line under it needn't.
    {
      const pots: Checked = {
        recipe: recipe({
          form: "marks",
          y: ["Height"],
          by: "Lamp",
          centre: "mean",
          unclear: true,
          title: "A red lamp over the kitchen shelf made no difference to the height of the basil in the end",
          tested: "40 pots, one lamp against the other on two shelves; the gap could be chance",
          names: { row: "pot", rows: "pots", Height: "Height after three weeks", Lamp: "Lamp" },
        }),
        data: rows(
          group(
            "Lamp",
            Array.from({ length: 40 }, (_, i) => (i < 20 ? "White lamp" : "Red lamp")),
          ),
          num(
            "Height",
            Array.from({ length: 40 }, (_, i) => 20 + ((i * 7) % 11)),
            0,
            "cm",
          ),
        ),
      };
      both("4 must not: a count over the graph moves under it", (p) => /^40 pots\b/.test(p.over) && p.tested === "The gap could be chance.", pots);
    }
    for (const [t, of, want] of [
      ["603 orders over four weeks before and after; no control group", "order", "603 orders"],
      ["24 pots, 12 a lamp", "pot", "24 pots"],
      ["62 students, 31 per group: phone on desk or in another room", "student", "62 students"],
      ["Forty-two children in one school", "child", "Forty-two children"],
      ["301 night readings on 43 nights", "reading", "301 night readings"],
      ["412 births in 2023", "birth", "412 births"],
      ["40 runs at 20 \u00b0C", "run", "40 runs"],
      ["Two weeks in May", "week", "Two weeks"],
      ["Two weeks in May", "order", ""],
      ["412 births in 2023 and 398 in 2024", "birth", ""],
      ["40 runs on day 1, 35 on day 2", "run", ""],
      ["79 personal against 80 service calls", "call", ""],
      ["18 plants in the tunnel, 17 outside", "plant", ""],
      ["Three punctures at each of 30 workshops", "workshop", ""],
      ["30 springs; the others broke", "spring", ""],
      ["96 seeds in one tray; no other tray to compare them with", "seed", "96 seeds"],
      ["96 seeds in one tray, half of them in the dark", "seed", "96 seeds"],
      ["20 people twice each", "person", ""],
      ["5 of 6 springs held", "spring", ""],
      ["300 ms per call", "call", ""],
      ["Paired t-test, p = 0.4", "row", ""],
      ["", "row", ""],
    ] as const)
      is(`4: the count of \u201c${t}\u201d, rows called ${of}, is \u201c${want}\u201d`, countAlone(t, [of]) === want, countAlone(t, [of]));
  }

  /* ================ 5. someone who listens to the page hears the caution once, as someone who looks sees it once ================ */
  {
    const up = "The new way lifted the average by 8% in the end",
      all: [string, Checked][] = [
        ...Object.entries(made()),
        ...KINDS.flatMap((k) =>
          [1, 2, 3].flatMap((n): [string, Checked][] => {
            const g = roll(k, n);
            return g ? [[`${k} ${n}`, g]] : [];
          }),
        ),
      ],
      bad: string[] = [],
      quiet: string[] = [];
    let written = 0,
      under = 0;
    for (const [name, g] of all)
      for (const w of [340, 720]) {
        const p = page({ ...g, recipe: { ...g.recipe, title: up, unclear: true, tested: "" } } as Checked, w),
          drawn = times(p.on, CAUTION),
          heard = times([p.label, p.over, p.tested, p.told].join(" "), CAUTION);
        if (drawn) written++;
        else under++;
        if (heard !== 1 || times(p.label, CAUTION) !== drawn) bad.push(`${name} at ${w}: heard ${heard} times, written on the picture ${drawn}`);
        const c = page({ ...g, recipe: { ...g.recipe, title: up, unclear: undefined, tested: "" } } as Checked, w);
        if (times(c.label, CAUTION)) quiet.push(`${name} at ${w}`);
      }
    is(
      `5 must: of ${written + under} drawings of every form, each says it once to a listener: in the picture\u2019s label where it is written on the picture, and as a line of its own where it stands under it`,
      written > 100 && !bad.length,
      [written, under, bad.slice(0, 8)],
    );
    is("5 must not: a picture with nothing to doubt says it", !quiet.length, quiet.slice(0, 8));
  }
});
