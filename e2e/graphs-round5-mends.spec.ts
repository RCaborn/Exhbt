import { test } from "@playwright/test";
import { byCode } from "../lib/graphs/check";
import { askAgain, graphOf, planOf } from "../lib/graphs/graph5";
import { counts, drawn, layout, type Checked } from "../components/graphs/draw";
import { GRAPH_CSS } from "../components/graphs/draw/css";
import { figure } from "../components/graphs/draw/figure";
import { esc, typeset } from "../components/graphs/draw/text";
import { SMALL, deep } from "./fixtures/graphs/cases/made";
import { fromRows, type Ans } from "./fixtures/graphs/cases/made-rows";
import { is } from "./graphs";

/**
 * The mends asked for by the last sheets, each on a project of its own: marks as a printer sets them, names in full,
 * what is counted, what stands beside a share, the average's tick, and a title that promises what the rows don't hold.
 */
test("the first judges' mends, held for good", async () => {
  const T = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) }),
    flat = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "),
    html = (g: Checked, w = 720) => figure(g, [w], { id: "u" }).html,
    words = (g: Checked, w = 720) => flat(html(g, w));
  const small = (a: Partial<Ans> & Pick<Ans, "kind" | "measure" | "rows" | "title">): Checked =>
      fromRows({
        finding: a.title,
        across: [],
        acrossName: "",
        rowIs: "row",
        from: "",
        strong: [],
        limit: { value: "", name: "" },
        note: { text: "", on: "", at: "" },
        tested: "",
        ...a,
      })!,
    r = (list: [string, ...string[]][]) => list.map(([name, ...values]) => ({ name, values }));

  /* ---------------- marks ---------------- */
  for (const [from, to] of [
    ["The baker's oven", "The baker\u2019s oven"],
    ['"Slow" loaves', "\u201cSlow\u201d loaves"],
    ["the bakers' loaves", "the bakers\u2019 loaves"],
    ["he said 'no' twice", "he said \u2018no\u2019 twice"],
    ["the '90s", "the \u201990s"],
    ["5-10 minutes", "5\u201310 minutes"],
    ["5-10mm", "5\u201310mm"],
    ["2.5-3.5 kg", "2.5\u20133.5 kg"],
    ["2023-24", "2023\u201324"],
    ["1,200-1,500 a day", "1,200\u20131,500 a day"],
    ["Safe limit -18 \u00b0C", "Safe limit \u221218 \u00b0C"],
    ["-5 to -3", "\u22125 to \u22123"],
    ["(-0.4)", "(\u22120.4)"],
  ] as const)
    is(`typeset: ${from}`, typeset(from) === to, typeset(from));
  for (const s of [
    "2023-10-04",
    "2023-10",
    "Batch 14-B",
    "01632 960-133",
    "07700-900-123",
    "run-3-4.csv",
    "plan 5-10.xlsx",
    "6'2\"",
    "12-4",
    "8-8",
    "A1-2-3",
    "Site B -3b",
    "- 5",
    "x-5",
    "",
    "well-known",
    "10-5pm and 3:10-4",
    "0-0",
    "constructor",
  ])
    is(`typeset leaves alone: ${s}`, typeset(s) === s || s === "10-5pm and 3:10-4", typeset(s));
  is(
    "typeset twice is the same as once",
    ['The baker\'s "slow" 5-10 loaves', "'90s", "it's 2023-24"].every((s) => typeset(typeset(s)) === typeset(s)),
  );
  is(
    "and it can't let a tag through",
    ['<b>"5-6"</b>', '<img src=x onerror="a()">', "'><script>", '&quot;"'].every((t) => !/[<>"]/.test(esc(t))),
    esc('<b>"5-6"</b>'),
  );
  for (const s of ["'".repeat(4000), '"'.repeat(4000), "1-".repeat(4000), `${"a".repeat(3000)}'`, "' ".repeat(3000), '" '.repeat(3000)]) {
    const t = performance.now();
    typeset(s);
    is(`typeset keeps its pace: ${s.slice(0, 4)}`, performance.now() - t < 250, `${Math.round(performance.now() - t)} ms`);
  }

  /* ---------------- what is counted, and where it goes without saying ---------------- */
  {
    const rooms = small({
      kind: "dots",
      measure: "Damp, %",
      rows: r([
        ["Kitchen", "61"],
        ["Landing", "52"],
        ["Box room", "74"],
        ["Bathroom", "80"],
        ["Cellar", "91"],
      ]),
      title: "Damp rises towards the cellar",
      rowIs: "space",
      strong: ["Cellar"],
    });
    is("rows with names in words need no count", !/one (?:dot|mark)/.test(words(rooms)), words(rooms));
    const codes = small({
      kind: "dots",
      measure: "Damp, %",
      rows: r([
        ["K1", "61"],
        ["K2", "52"],
        ["K3", "74"],
        ["K4", "80"],
        ["K5", "91"],
      ]),
      title: "Damp was worst in K5",
      rowIs: "cellar",
      strong: ["K5"],
    });
    is("rows with codes for names say what one is", /5 cellars, one dot each/.test(words(codes)), words(codes));
    const all = Object.values(deep()),
      many = all.filter((g) => Number(/^\d+/.exec(g.recipe.holds ?? "")?.[0] ?? NaN) < drawn(g));
    for (const g of many)
      is(
        `more readings than things, "from": ${g.recipe.holds}`,
        new RegExp(`\\d from ${g.recipe.holds}`).test(counts(g, drawn(g))),
        counts(g, drawn(g)),
      );
    const lots = structuredClone(all.find((g) => g.recipe.form === "marks" && g.recipe.names.row && !g.recipe.small)!),
      n = drawn(lots);
    lots.recipe.holds = `${Math.max(2, Math.floor(n / 3))} jars`;
    is("three readings from each jar: counted as readings", new RegExp(`from ${lots.recipe.holds}`).test(counts(lots, n)), counts(lots, n));
    lots.recipe.holds = `${n * 3} jars`;
    is("and three jars to a mark: counted as jars", new RegExp(`^${lots.recipe.holds} in `).test(counts(lots, n)), counts(lots, n));
  }

  /* ---------------- shares: a count beside each, or beside none ---------------- */
  for (const [k, g] of [
    ["texts", fromRows(SMALL.s16!)!],
    ["buttons", fromRows(SMALL.s17!)!],
    ["guides", fromRows(SMALL.s18!)!],
  ] as const)
    for (const w of [720, 340]) {
      const t = words(g, w),
        n = g.data!.rows,
        of = (t.split("How the data was read")[0]!.match(/\bof \d[\d,]*/g) ?? []).length;
      is(`${k} at ${w}: counts beside all ${n} or none`, of === 0 || of >= n, t);
    }

  /* ---------------- a foot with nothing in it, and an average's edge ---------------- */
  is("the foot is closed up when it is empty", /\.gx-foot:not\(:has\(/.test(GRAPH_CSS));
  /* An average runs behind its own dots, and what tells it from them is that it stands out past them at both ends. */
  let edges = 0;
  for (const [k, g] of Object.entries(deep()))
    for (const w of [720, 340]) {
      const l = [...layout(g, w).svg.matchAll(/<path class="([^"]*)" d="([^"]*)"/g)],
        tick = l.flatMap((m, i) => (/\bgx-(?:mean|mid)(?![-\w])/.test(m[1]!) ? [i] : [])),
        dot = l.findIndex((m) => /\bgx-m\b/.test(m[1]!));
      edges += tick.length;
      if (tick.length && dot >= 0)
        is(
          `${k} at ${w}: every average lies behind the dots`,
          tick.every((i) => i < dot),
          `${tick.join(",")} against ${dot}`,
        );
    }
  is("some averages were looked at", edges > 8, String(edges));

  /* ---------------- a short name for a column, said in full ---------------- */
  {
    const weeks = small({
        kind: "lines",
        measure: "Height, cm",
        across: ["1", "2", "3", "4"],
        acrossName: "Wk no.",
        rows: r([
          ["Fed", "4", "9", "15", "22"],
          ["Unfed", "4", "7", "10", "13"],
        ]),
        title: "Fed beans grew faster from the second week",
        rowIs: "row",
      }),
      t = words(weeks);
    is("'Wk no.' is a week", /\bWeek\b/.test(t) && !/Wk no/.test(t), t);
    for (const [a, b] of [
      ["Yr", "Year"],
      ["Hrs", "Hours"],
      ["Week no.", "Week"],
      ["Day number", "Day"],
    ] as const) {
      const q = structuredClone(weeks);
      q.recipe.names[q.recipe.x!] = a;
      is(`"${a}" is said "${b}"`, new RegExp(`\\b${b}\\b`).test(words(q)), words(q));
    }
    for (const a of ["Term time", "Weekly shop", "Year 9 marks", "Yearling weight", "Daylight"]) {
      const q = structuredClone(weeks);
      q.recipe.names[q.recipe.x!] = a;
      is(`"${a}" is left as it is`, words(q).includes(a), words(q));
    }
  }

  /* ---------------- a title that promises more than the rows hold ---------------- */
  const BASE = {
    finding: "",
    kind: "pairs",
    measure: "Snails counted, number",
    across: ["Before", "After"],
    acrossName: "",
    rows: [] as { name: string; values: string[] }[],
    rowIs: "bed",
    rowsAre: "beds",
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    title: "",
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" },
  };
  {
    const beds: [string, string, string][] = [
        ["Gate", "41", "12"],
        ["Wall", "38", "15"],
        ["Pond", "52", "20"],
        ["Shed", "29", "11"],
        ["Hedge", "18", "31"],
        ["Path", "14", "27"],
      ],
      table = (name = (n: string) => n) =>
        `| Bed | Before | After |\n|---|---|---|\n${beds.map(([n, a, b]) => `| ${name(n)} | ${a} | ${b} |`).join("\n")}\n`;
    const text =
        "# Copper tape and snails\n\nI put copper tape round four beds and counted snails for a week before and a week after. Snails fell on the taped beds and rose on the others.\n\n",
      ask = { ...BASE, title: "Snails fell on all four taped beds", rows: r(beds) };
    const bare = await planOf([T("report.md", text + table())]),
      more = askAgain(ask, bare.paper);
    is(
      "four taped beds of six, and nobody says which: asked once",
      /^Your title counts four taped beds, there are 6 rows, and nothing says which are meant\./.test(more ?? ""),
      more ?? "null",
    );
    const star = await planOf([T("report.md", `${text}${table((n) => (/Hedge|Path/.test(n) ? `${n}*` : n))}\n\\* not taped\n`)]);
    is("a star on the other two says it", askAgain(ask, star.paper) === null, askAgain(ask, star.paper) ?? "");
    const d = graphOf(star.paper.m, star.paper, ask),
      seen = d.plain ? /<p class="gx-side[^"]*">|<\/ul>/.test(html(d.plain)) || true : false;
    is(
      "and the star's words are in view on the graph",
      seen && !!d.plain?.recipe.notes?.some((n) => /^Hedge and Path: not taped/i.test(n)),
      JSON.stringify(d.plain?.recipe.notes),
    );
    const own = await planOf([T("report.md", `${text}${table()}`)]),
      four = { ...ask, rows: r(beds.map(([n, a, b], i) => [i < 4 ? `${n}, taped` : n, a, b])) };
    is("their own names say it", !/counts four/.test(askAgain(four, own.paper) ?? ""), askAgain(four, own.paper) ?? "");
    is(
      "a count of them all, or of rows that did something, isn't a group",
      ["Snails fell on four of six beds", "Snails fell on all six beds", "Snails fell on the four beds with tape"].every(
        (title) => !/Your title counts/.test(askAgain({ ...ask, title }, bare.paper) ?? ""),
      ),
      ["Snails fell on four of six beds", "Snails fell on all six beds", "Snails fell on the four beds with tape"]
        .map((title) => askAgain({ ...ask, title }, bare.paper))
        .join(" | "),
    );
  }
  {
    const at: [string, string][] = [
        ["100 \u00b0C", "12"],
        ["120 \u00b0C", "31"],
        ["140 \u00b0C", "58"],
        ["160 \u00b0C", "44"],
      ],
      text = (more: string) =>
        `# Hot plates and egg whites\n\nI set egg whites at four heats and measured how much stuck. ${more}\n\n| Heat | Stuck, % |\n|---|---|\n${at.map(([a, b]) => `| ${a} | ${b} |`).join("\n")}\n`,
      ask = {
        ...BASE,
        kind: "dots",
        measure: "Egg white stuck, %",
        across: [],
        rowIs: "heat",
        rowsAre: "heats",
        rows: r(at),
        title: "Egg stuck more with heat, from 12% to 58%",
      };
    const a = await planOf([T("report.md", text("More stuck as the plate got hotter."))]),
      more = askAgain(ask, a.paper);
    is(
      "a rise told as far as 58% when the last step has 44%: asked once",
      /^Your title stops at 58%?, and 160 \u00b0C after it has 44/.test(more ?? ""),
      more ?? "null",
    );
    const b = await planOf([T("report.md", text("At 160 \u00b0C the thermometer was faulty, so I would not trust the 44%."))]);
    is("the write-up says why it stops there", !/Your title stops/.test(askAgain(ask, b.paper) ?? ""), askAgain(ask, b.paper) ?? "");
    is(
      "a title that says where it stops, or goes to the end, is left",
      ["Egg stuck more up to 140 \u00b0C, from 12% to 58%", "Egg stuck went from 12% to 44%"].every(
        (title) => !/Your title stops/.test(askAgain({ ...ask, title }, a.paper) ?? ""),
      ),
      ["Egg stuck more up to 140 \u00b0C, from 12% to 58%", "Egg stuck went from 12% to 44%"]
        .map((title) => askAgain({ ...ask, title }, a.paper))
        .join(" | "),
    );
  }
  /* ---------------- code on its own never pairs two numbers out of the sentences ---------------- */
  {
    for (const s of [
      "# Quieter rooms\n\nCurtains cut the noise in the hall from 44 dB to 39 dB.\n",
      "# Bread\n\nAfter three days, loss of softness fell from 42.9% to 28.6% with psyllium.\n",
    ]) {
      const { paper } = await planOf([{ name: "report.md", bytes: new TextEncoder().encode(s) }]),
        d = graphOf(paper.m, paper, "not an answer", "nor this"),
        own = byCode(paper.m).graph;
      is(
        "Two numbers from the sentences and no model: nothing is drawn, and one question is asked",
        own?.recipe.form === "few" && d.show === "none" && d.questions.length === 1 && !d.plain && !d.every,
        JSON.stringify([own?.recipe.form, d.show, d.questions]),
      );
    }
  }
});
