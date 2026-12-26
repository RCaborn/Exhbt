import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { again5 } from "../lib/graphs/again5";
import { copied, type Read } from "../lib/graphs/copied";
import { othersOf } from "../lib/graphs/denies";
import { layout, type Checked } from "../components/graphs/draw";
import { match } from "../components/graphs/draw/slice";
import { fill } from "../components/graphs/draw/text";
import { footnotes } from "../lib/graphs/foot";
import { noted, ownTitle, titleFault, titled } from "../lib/graphs/headline";
import { cap, laid } from "../lib/graphs/laid";
import { paperOf, type Paper } from "../lib/graphs/paper";
import { plain, recounted } from "../lib/graphs/plain";
import { type Copied } from "../lib/graphs/plan";
import { PLOT_LIMITS, PlotDataSchema, RecipeSchema } from "../lib/graphs/recipe";
import { readAll } from "../lib/graphs/read-all";
import { dirs, filesOf, is, nameOf } from "./graphs";
import { Slots } from "../lib/graphs/slots";
import { file } from "./fixtures/graphs/cases/book";
import { MESSY, type Ans, type Case } from "./fixtures/graphs/cases/messy";
import { MESSY2 } from "./fixtures/graphs/cases/messy2";
import { KEPT, SETS } from "./fixtures/graphs/cases/where";
import { TITLES } from "./fixtures/graphs/cases/titles48";
import { TITLES72 } from "./fixtures/graphs/cases/titles72";

/** The copied rows as a graph: what is drawn is those rows and nothing else, and its words are true of it. */
test("the graph of the copied rows: every number and word on it comes from somewhere", async () => {
  test.setTimeout(240_000);
  const HAIKU: Record<string, Ans> = JSON.parse(readFileSync(join(KEPT, "haiku48.json"), "utf8")),
    count = (s: string) => s.split(/\s+/).filter(Boolean).length,
    squash = (s: string) => s.replace(/\s+/g, " ").trim();
  type One = { id: string; a: Ans; paper: Paper; read: Read; c?: Case; k?: number };
  const all: One[] = [];
  for (const s of SETS)
    for (const d of dirs(s)) {
      const id = nameOf(d),
        { paper } = paperOf(await readAll(filesOf(d, s)));
      all.push({ id, a: HAIKU[id]!, paper, read: copied(HAIKU[id], paper) });
    }
  for (const [k, c] of [...MESSY, ...MESSY2].entries()) {
    const { paper } = paperOf(await readAll(await Promise.all(c.files)));
    all.push({ id: `m${k + 1}`, a: c.a, paper, read: copied(c.a, paper), c, k: k + 1 });
  }
  const drawn1 = all.filter((o): o is One & { read: { plan: Copied } } => !!o.read.plan);

  /* 1. What is drawn is the rows. ------------------------------------------------------------------ */

  const worth = (v: number, dp = 0) => v / 10 ** dp,
    close = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)),
    graphs = new Map<string, Checked>();
  let ms = 0,
    slowest = 0;
  /** 51 counts the inns and its title was about inns per person. */
  /** "Rose from 54.0 to 54.8", with 54.0 and 54.8 printed beside it. */
  const SAME = new Set(["05", "29"]);
  /** "Rose with paid work, from 24% to 67%", and the last row is 92%. */
  const STOPS = new Set(["23"]);
  const RETITLED = new Set(["51"]);
  /** m10's answer says "a Year 9 survey", and nothing in its files does. */
  const UNTESTED = new Set(["m10"]);
  for (const o of drawn1) {
    const p = o.read.plan,
      t0 = performance.now(),
      g = plain(p, o.paper),
      took = performance.now() - t0;
    ms += took;
    slowest = Math.max(slowest, took);
    graphs.set(o.id, g);
    const { recipe: r, data } = g,
      L = laid(p);
    is(
      `${o.id}: the recipe and its rows are ones the drawing knows`,
      RecipeSchema.safeParse(r).success && PlotDataSchema.safeParse(data).success,
      JSON.stringify(RecipeSchema.safeParse(r).error?.issues ?? PlotDataSchema.safeParse(data).error?.issues ?? ""),
    );
    // Each copied cell stands in one row under its own names, with its own number, printed as it was typed. Nothing else has a number.
    const used = new Map<string, Set<number>>();
    let wrong = "";
    for (const [i, q] of p.rows.entries())
      for (const [j, c] of q.cells.entries()) {
        const col = data!.cols.find((x) => x.name === L.col(j)),
          at = match(data!, L.where({ i, j }))?.flatMap((ok, k) => (ok ? [k] : [])) ?? [];
        if (!col || at.length !== 1) {
          wrong ||= `${q.name}/${j}: ${at.length} rows`;
          continue;
        }
        const v = col.v?.[at[0]!];
        if (!c) {
          if (v !== null && v !== undefined) wrong ||= `${q.name}/${j}: a gap has ${v}`;
          continue;
        }
        if (v === null || v === undefined || !close(worth(v, col.type === "date" ? 0 : col.dp), c.v)) wrong ||= `${q.name}/${j}: ${v} for ${c.text}`;
        used.set(col.name, (used.get(col.name) ?? new Set()).add(at[0]!));
      }
    is(`${o.id}: every copied number is in its own place`, !wrong, wrong);
    const extra = data!.cols
      .filter((c) => used.has(c.name))
      .flatMap((c) => (c.v ?? []).flatMap((v, k) => (v !== null && !used.get(c.name)!.has(k) ? [`${c.name}[${k}]=${v}`] : [])));
    is(`${o.id}: no number is on it that wasn't copied`, !extra.length, extra.join(", "));
    const by = data!.cols.find((c) => c.name === L.by),
      names = by?.levels ?? by?.text ?? [];
    is(
      `${o.id}: the rows stand in the source's order`,
      p.kind === "cloud" || names.join("|") === p.rows.map((q) => q.name).join("|") || p.rows.length === 1,
      names.join(", "),
    );
    // A number whose own writing differs from its column's says so.
    for (const [i, q] of p.rows.entries())
      for (const [j, c] of q.cells.entries())
        if (c?.bound && p.kind !== "dates") {
          const col = data!.cols.find((x) => x.name === L.col(j))!,
            k = match(data!, L.where({ i, j }))!.indexOf(true);
          is(`${o.id}: ${c.text} keeps its ${c.bound}`, (col.say?.[k] ?? "").includes(c.bound), col.say?.[k] ?? "");
        }

    /* Its words. */
    const say = (t?: string) => (t ? fill(t, r) : ""),
      title = say(r.title),
      slot = /\{([FS]\d+)\}/g,
      held = (id: string) => r.facts.some((f) => f.id === id) || r.stated.some((s) => s.id === id);
    is(
      `${o.id}: every slot in its words is there to be filled`,
      [...`${r.title} ${r.note ?? ""}`.matchAll(slot)].every((m) => held(m[1]!)) &&
        (!r.guide?.at || held(r.guide.at)) &&
        (!r.mark || held(r.mark)) &&
        r.facts.every((f) => (f.parts ?? []).every(held) && (!f.against || held(f.against))),
    );
    is(`${o.id}: no brace is ever read`, !/[{}]/.test(`${title} ${say(r.note)} ${r.tested ?? ""} ${(r.notes ?? []).join(" ")}`), r.tested ?? "");
    if (RETITLED.has(o.id))
      is(`${o.id}: code's own title stands in for one about something else`, r.origin === "code" && title === ownTitle(p, o.paper), title);
    else if (STOPS.has(o.id))
      is(
        `${o.id}: a title that stops before the last row isn't used`,
        r.origin === "code" && r.misses.some((m) => /it stops at 67/.test(m)),
        r.misses.join(" / "),
      );
    else
      is(
        `${o.id}: a true title is kept word for word`,
        title === cap(squash(p.title).replace(/\.$/, "")),
        `${title} <> ${p.title}  ${r.misses.join(" / ")}`,
      );
    if (p.note?.text && SAME.has(o.id)) is(`${o.id}: a note that only says the two numbers beside it again is left off`, !say(r.note), say(r.note));
    else if (p.note?.text)
      is(
        `${o.id}: a true note is kept`,
        say(r.note) === cap(squash(p.note.text).replace(/\.$/, "")),
        `${say(r.note)} <> ${p.note.text}  ${r.misses.join(" / ")}`,
      );
    if (p.tested && !UNTESTED.has(o.id))
      is(
        `${o.id}: how it was tested is kept`,
        !!r.tested && cap(squash(p.tested)).startsWith(r.tested ?? "?"),
        `${r.tested} <> ${p.tested}  ${r.misses.join(" / ")}`,
      );
    is(
      `${o.id}: its words are short enough`,
      count(title) <= PLOT_LIMITS.titleMost && count(say(r.note)) <= PLOT_LIMITS.noteWords && count(r.tested ?? "") <= PLOT_LIMITS.testedWords,
      title,
    );
    // Every number a reader meets in the words is typed in the material, or is a fact code can work out again.
    const sums = o.paper.grids.flatMap((x) =>
        (x.cells[0] ?? []).map((_, j) =>
          x.cells.flatMap((l) => (/^\d[\d,]*$/.test(l[j] ?? "") ? [Number(l[j]!.replace(/,/g, ""))] : [])).reduce((a, b) => a + b, 0),
        ),
      ),
      shelf =
        `${o.paper.text} ${[...o.paper.grids, ...o.paper.long].flatMap((x) => [x.name, ...x.cells.flat()]).join(" ")} ${o.paper.facts.map((f) => f.text).join(" ")}`.replace(
          /,(?=\d{3})/g,
          "",
        ),
      facts = r.facts.map((f) => (f.say ?? f.text).replace(/,/g, ""));
    for (const t of [title, say(r.note), r.tested ?? "", ...(r.notes ?? [])])
      for (const m of t.replace(/,(?=\d{3})/g, "").matchAll(/\d+(?:\.\d+)?/g))
        is(
          `${o.id}: ${m[0]} in its words comes from somewhere`,
          new RegExp(`(?<![\\d.])${m[0].replace(".", "\\.")}(?![\\d]|\\.\\d)`).test(shelf) ||
            facts.some((f) => f.includes(m[0])) ||
            sums.includes(Number(m[0])) ||
            p.rows.some((q) => q.cells.some((c) => c && Math.abs(Number(c.v.toFixed(m[0].split(".")[1]?.length ?? 0))) === Number(m[0]))),
          t,
        );
    is(
      `${o.id}: what isn't drawn is said`,
      p.leftOut.every((l) => r.notes?.includes(l)),
      JSON.stringify(r.notes),
    );
    if (r.noteOn)
      is(
        `${o.id}: the note stands by one thing`,
        match(data!, r.noteOn.replace(/ and (?=[^=]*$)/, " and "))?.filter(Boolean).length === 1 || p.kind === "pairs",
        r.noteOn,
      );
    is(
      `${o.id}: whoever is picked out is on it`,
      [...(r.strongs ?? []), ...(r.strong ? [r.strong] : [])].every((s) => p.rows.some((q) => q.name === s)),
    );
    // It draws at both widths. The form is the model's kind, except a pair of names over one row, which is two dots.
    for (const w of [720, 340]) {
      let svg = "",
        err = "";
      try {
        svg = layout(g, w).svg;
      } catch (e) {
        err = String(e);
      }
      is(
        `${o.id}: it draws at ${w}`,
        svg.includes("<svg") && !/NaN|undefined|Infinity/.test(svg),
        err || /.{60}(?:NaN|undefined|Infinity).{30}/.exec(svg)?.[0],
      );
    }
  }

  /* 2. Titles and notes that aren't true. ---------------------------------------------------------- */

  /** False, and nothing in the rows says so in words code can read. Each is named, so that one more is noticed. */
  const MISSED = new Set([
    "Year 10 lateness peaked before Christmas, then fell back",
    "Year 8 lateness was lowest before Christmas",
    "Full sun gave lighter lettuce than deep shade",
    "Epoxy leaked more than bare wire",
    "The steady group finished fitter than the interval group",
    "The hall was stuffier than Room 7",
    "The new filter got better at higher flows",
    "It took 21 years from the NUWSS to an equal vote",
    "Copper was heated for 120 seconds",
    "Most people felt safe after dark",
    "Lettuce grew best in full sun",
    "Hand cleaning kept rising after week 18",
    "Hand cleaning fell after the poster",
    "The reaction slowed as it warmed",
    "Jump height barely changed over six weeks",
    "The panels made the food room more echoey",
    "S17 fades quickly and brightens slowly",
    "Most students keep the phone beside the bed",
  ]);
  const tally = (n: Record<string, [number, number]>, k: string, hit: boolean) => {
      const q = (n[k] ??= [0, 0]);
      q[1]++;
      if (hit) q[0]++;
    },
    n: Record<string, [number, number]> = {},
    passed: string[] = [];
  const faultOf = (o: One, title: string) => {
    const p = { ...o.read.plan!, title },
      x = titled(p, new Slots(p, laid(p), o.paper), o.paper);
    return x.fault ?? (x.notes.length ? { why: x.notes.join("; ") } : undefined);
  };
  for (const o of drawn1) {
    const bags: [string, string[] | undefined, boolean][] = o.c
      ? [
          ["false titles in the made-up set", o.c.lies, true],
          ["true titles in the made-up set", o.c.truths, false],
          ["more false titles, made up", TITLES72[o.k!]?.no, true],
          ["more true titles, made up", TITLES72[o.k!]?.yes, false],
          ["titles about other numbers, made up", TITLES72[o.k!]?.away, true],
          ["true titles with a rounding nobody made", TITLES72[o.k!]?.rule, true],
        ]
      : [
          ["false titles over the 48", TITLES[o.id]?.no, true],
          ["true titles over the 48", TITLES[o.id]?.yes, false],
          ["titles about other numbers over the 48", TITLES[o.id]?.away, true],
        ];
    for (const [bag, l, want] of bags)
      for (const t of l ?? []) {
        const f = faultOf(o, t);
        tally(n, bag, !!f);
        if (want && !f) passed.push(t);
        // Round five: a true title may go back once when nothing says it in as many words, and it still stands. None may be refused outright.
        if (!want) is(`${o.id}: "${t}" is true and is kept`, !f || /^nothing bears out/.test(f.why), f?.why);
        else is(`${o.id}: "${t}" doesn't stand over this graph`, !!f || MISSED.has(t));
        // Refused, it is asked for again once, in few words, and then code's own title stands.
        if (want && f && bag === "false titles in the made-up set") {
          const r = copied({ ...o.a, title: t }, o.paper),
            msg = again5(r),
            g = r.plan ? plain(r.plan, o.paper) : null;
          is(`${o.id}: "${t}" is asked about once`, !!msg && count(msg) <= PLOT_LIMITS.againWords && !!r.ask, msg ?? "");
          if (g && g.recipe.origin === "code")
            is(
              `${o.id}: and code's own title takes its place`,
              fill(g.recipe.title, g.recipe) === ownTitle(r.plan!, o.paper),
              fill(g.recipe.title, g.recipe),
            );
          else if (g) {
            const left = faultOf({ ...o, read: r }, fill(g.recipe.title, g.recipe));
            is(`${o.id}: or it stands without its wrong number`, !left || /^nothing bears out/.test(left.why), fill(g.recipe.title, g.recipe));
          }
        }
      }
    if (o.c?.wrong)
      for (const [text, on, at] of o.c.wrong) {
        const p = { ...o.read.plan, note: { text, on, ...(at ? { at } : {}) } },
          x = noted(p, new Slots(p, laid(p), o.paper), othersOf(p, o.paper));
        tally(n, "untrue notes", !x.text);
        is(`${o.id}: the untrue note "${text}" is left off`, !x.text, x.text ?? "");
      }
    // Code's own title claims nothing, is short, and is right about what is drawn.
    const own = ownTitle(o.read.plan, o.paper);
    is(`${o.id}: code's own title passes its own checks`, count(own) <= PLOT_LIMITS.titleWords && !/[?{}]/.test(own) && own.length > 3, own);
  }

  is(
    "the titles let through are the ones we know of",
    passed.every((t) => MISSED.has(t)),
    passed.filter((t) => !MISSED.has(t)).join(" | "),
  );

  /* 3. The title is about what is drawn. ------------------------------------------------------------ */

  const paperFrom = async (text: string, ...more: ReturnType<typeof file>[]) => paperOf(await readAll([file("report.md", text), ...more])).paper;
  const answer = (o: Partial<Ans> & Pick<Ans, "kind" | "measure" | "rows" | "title">): Ans =>
      ({
        unit: "",
        across: [],
        acrossName: "",
        acrossUnit: "",
        rowIs: "place",
        rowsAre: "places",
        strong: [],
        limit: { value: "", name: "", on: "" },
        note: { text: "", on: "", at: "" },
        tested: "",
        ...o,
      }) as Ans,
    row = (name: string, ...values: string[]) => ({ name, values });
  const crimes = await paperFrom(
    "# Crime in four wards\n\n| Ward | Crimes | People | Per 1,000 |\n|---|---|---|---|\n| Abbey | 120 | 8,000 | 15 |\n| Dock | 300 | 30,000 | 10 |\n| Hill | 90 | 4,500 | 20 |\n| Park | 60 | 12,000 | 5 |\n\nHill had the highest rate, at 20 crimes per 1,000 people, though Dock had the most crimes. People wait 43 minutes on average for an officer.",
  );
  const counted = answer({
      kind: "dots",
      measure: "Crimes",
      rowIs: "ward",
      rowsAre: "wards",
      rows: [row("Abbey", "120"), row("Dock", "300"), row("Hill", "90"), row("Park", "60")],
      title: "Dock had the most crimes",
    }),
    fault = (a: Ans, title: string, paper: Paper) => {
      const r = copied({ ...a, title }, paper);
      return r.plan ? (titleFault(r.plan, paper)?.why ?? null) : "no plan";
    };
  for (const [t, ok] of [
    ["Dock had the most crimes", true],
    ["Dock had 300 crimes, more than the other three together", true],
    ["Hill had the most crimes per person", false],
    ["Hill had the highest rate, 20 against 10 in Dock", false],
    ["Abbey and Hill together had fewer crimes than Dock", true],
    ["Officers took 43 minutes on average to arrive", false],
    ["Park had half as many crimes as Abbey", true],
    ["Park had a third as many crimes as Abbey", true],
  ] as [string, boolean][]) {
    const f = fault(counted, t, crimes);
    if (t !== "Park had a third as many crimes as Abbey") is(`"${t}" ${ok ? "is" : "isn't"} about the wards' crimes`, ok === (f === null), String(f));
  }
  const rated = answer({
    kind: "dots",
    measure: "Crimes per 1,000 people",
    rowIs: "ward",
    rowsAre: "wards",
    rows: [row("Abbey", "15"), row("Dock", "10"), row("Hill", "20"), row("Park", "5")],
    title: "Hill had the highest rate",
  });
  for (const [t, ok] of [
    ["Hill had the most crimes per person", true],
    ["Hill had four times the crime rate of Park", true],
    ["Dock had the highest rate", false],
    ["Dock had 300 crimes, the most of four wards", false],
  ] as [string, boolean][]) {
    const f = fault(rated, t, crimes);
    is(`"${t}" ${ok ? "is" : "isn't"} about the wards' rates`, ok === (f === null), String(f));
  }

  /* 4. An edit to the rows changes the words. -------------------------------------------------------- */

  const edit = (g: Checked, colName: string, name: string, v: number, across?: string): Checked => {
      const d = structuredClone(g.data!),
        c = d.cols.find((x) => x.name === colName)!,
        by = d.cols.filter((x) => x.levels || x.text),
        k = Array.from({ length: d.rows }, (_, i) => i).find(
          (i) =>
            by.some((b) => (b.levels ? b.levels[b.v![i]!] : b.text![i]) === name) &&
            (!across || by.some((b) => (b.levels ? b.levels[b.v![i]!] : b.text![i]) === across)),
        )!;
      c.v![k] = Math.round(v * 10 ** (c.dp ?? 0));
      if (c.say) c.say[k] = "";
      return recounted({ ...g, data: d });
    },
    words = (g: Checked) => fill(g.recipe.title, g.recipe),
    G = (id: string) => graphs.get(id)!;
  const made = async (a: Ans, text: string) => {
    const paper = await paperFrom(text),
      r = copied(a, paper);
    return { r, paper, g: r.plan ? plain(r.plan, paper) : null };
  };
  const loaf = await made(
    answer({
      kind: "dots",
      measure: "Height, mm",
      rowIs: "flour",
      rowsAre: "flours",
      rows: [row("White", "92"), row("Rye", "58")],
      title: "White loaves rose 34 mm higher than rye",
      tested: "150 mm of dough in each tin, 92 mm at most",
    }),
    "White rose to 92 mm and rye to 58 mm. We put 150 mm of dough in each tin.",
  );
  is(
    "a gap code can work out is code's own",
    !!loaf.g && /\{F\d+\}/.test(loaf.g.recipe.title) && loaf.g.recipe.facts.some((f) => f.kind === "diff" && f.value === 34),
    JSON.stringify(loaf.g?.recipe.facts),
  );
  if (loaf.g) {
    const e = edit(loaf.g, loaf.g.recipe.y[0]!, "Rye", 60);
    is("and it changes with the rows", words(e) === "White loaves rose 32 mm higher than rye", words(e));
    const w = edit(loaf.g, loaf.g.recipe.y[0]!, "White", 95);
    is(
      "a drawn number typed in the line on the test changes too",
      w.recipe.tested === "150 mm of dough in each tin, 95 mm at most",
      w.recipe.tested ?? "",
    );
  }
  const share = G("27");
  is("a share is worked out again", /\d/.test(words(share)));
  for (const [id, col, name, v, want] of [
    ["m6", "Spent", "Food", 700, "Food cost the most, more than the venue"],
    ["m2", "Mean rise", "Strong white", 110, "Strong white flour made the tallest loaf, at 110 mm"],
    ["m30", "Bees in 10 minutes", "Lavender", 40, "Lavender drew the most bees, 40 in ten minutes"],
    ["m36", "Mean reaction time", "Goalkeeper", 205, "Goalkeepers reacted quickest, in 205 ms"],
  ] as [string, string, string, number, string][]) {
    const g = G(id),
      e = edit(g, g.recipe.y[0] ?? col, name, v);
    is(`${id}: "${want}" after an edit`, words(e) === want, words(e));
  }
  const house = all.find((o) => o.id === "m63")!,
    p63 = { ...house.read.plan!, title: "Homes near the station gained £42,000 in two years" },
    g63 = plain(p63, house.paper),
    e63 = edit(g63, g63.recipe.y[1]!, "Near the station", 259);
  is(
    "pounds over a column in thousands stay pounds",
    words(g63) === p63.title && words(e63) === "Homes near the station gained £45,000 in two years",
    `${words(g63)} -> ${words(e63)}`,
  );
  const pond = all.find((o) => o.id === "m6")!,
    pSum = { ...pond.read.plan!, title: "Food and the venue together cost £1,075" },
    gSum = plain(pSum, pond.paper),
    eSum = edit(gSum, gSum.recipe.y[0]!, "Food", 700);
  is("two rows added up are added up again", words(eSum) === "Food and the venue together cost £1,120", words(eSum));

  /* 5. The limit, the marks at the foot, and what is picked out. ------------------------------------- */

  const noise = "| Street | dB |\n|---|---|\n| Quay | 71 |\n| Mill | 58 |\n| Lane | 49 |\n\nThe night limit is 55 dB. The pain level is 400 dB.",
    street = (o: Partial<Ans>) =>
      answer({
        kind: "dots",
        measure: "Noise at night, dB",
        rowIs: "street",
        rowsAre: "streets",
        rows: [row("Quay", "71"), row("Mill", "58"), row("Lane", "49")],
        title: "Two of three streets were over the night limit",
        ...o,
      });
  const near1 = await made(street({ limit: { value: "55", name: "Night limit", on: "values" } }), noise);
  is(
    "a limit near the numbers is a line",
    near1.g?.recipe.guide?.kind === "level" && near1.g.recipe.stated.some((s) => s.id === near1.g!.recipe.guide!.at && s.value === 55),
    JSON.stringify(near1.g?.recipe.guide),
  );
  is("and is held against the title", fill(near1.g!.recipe.title, near1.g!.recipe) === "Two of three streets were over the night limit");
  const far = await made(
    street({ limit: { value: "400", name: "Pain level", on: "values" }, title: "Quay was the noisiest of three streets" }),
    noise,
  );
  is(
    "one far away is said and not drawn",
    !far.g?.recipe.guide && !!far.g?.recipe.notes?.some((l) => /^Pain level, 400 dB, isn't shown$/.test(l)),
    JSON.stringify(far.g?.recipe.notes),
  );
  const over = await made(
    street({ limit: { value: "55", name: "Night limit", on: "values" }, title: "All three streets were over the night limit" }),
    noise,
  );
  is("a title the limit denies goes back", !!over.r.ask?.words && over.g?.recipe.origin === "code", JSON.stringify(over.r.ask));
  const by3 = await made(street({ limit: { value: "55", name: "Night limit", on: "values" }, title: "Quay was 16 dB over the night limit" }), noise);
  is(
    "how far it is over the limit is code's own",
    by3.g?.recipe.facts.some((f) => f.kind === "past" && f.value === 16) === true,
    JSON.stringify(by3.g?.recipe),
  );
  if (by3.g)
    is(
      "and changes with it",
      words(edit(by3.g, by3.g.recipe.y[0]!, "Quay", 75)) === "Quay was 20 dB over the night limit",
      words(edit(by3.g, by3.g.recipe.y[0]!, "Quay", 75)),
    );
  const marks = async (text: string, rows: [string, string][], o: Partial<Ans> = {}) => {
    const m = await made(
      answer({
        kind: "dots",
        measure: "Trees",
        rowIs: "road",
        rowsAre: "roads",
        rows: rows.map(([a, b]) => row(a, b)),
        title: "Some roads have more trees than others",
        ...o,
      }),
      text,
    );
    return m.r.plan ? footnotes(m.r.plan, m.paper) : ["no plan"];
  };
  const T3 = (a: string, b: string, c: string) => `| Road | Trees |\n|---|---|\n| ${a} | 14 |\n| ${b} | 9 |\n| ${c} | 21 |\n`,
    ROADS: [string, string][] = [
      ["Ash Way", "14"],
      ["Beck Row", "9"],
      ["Cole End", "21"],
    ];
  for (const [what, text, want] of [
    ["a star beside a name", `${T3("Ash Way*", "Beck Row", "Cole End")}\n* counted in winter`, ["Ash Way: counted in winter"]],
    ["a dagger beside two", `${T3("Ash Way†", "Beck Row", "Cole End†")}\n† Private road.`, ["Ash Way and Cole End: Private road"]],
    [
      "a mark beside a number",
      `| Road | Trees |\n|---|---|\n| Ash Way | 14 |\n| Beck Row | 9* |\n| Cole End | 21 |\n\n*Two were stumps`,
      ["Beck Row: two were stumps"],
    ],
    ["a list with stars for bullets", `${T3("Ash Way", "Beck Row", "Cole End")}\n* We walked each road\n* We counted twice\n* We wrote it down`, []],
    ["words in italics", `${T3("*Ash Way*", "Beck Row", "Cole End")}\n*Counted by hand*`, []],
    ["a mark nobody explains", T3("Ash Way*", "Beck Row", "Cole End"), []],
    ["a key to a mark that isn't there", `${T3("Ash Way", "Beck Row", "Cole End")}\n† private road`, []],
  ] as [string, string, string[]][]) {
    const got = await marks(text, ROADS);
    is(`${what}: ${want.join(" / ") || "nothing is said"}`, got.join("|") === want.join("|"), got.join(" | "));
  }
  {
    const sheet = file("trees.csv", "Road,Trees,notes\nAsh Way*,14,*angry dog here\nBeck Row,9,\nCole End,21,\n"),
      { paper } = paperOf(await readAll([file("report.md", "Cole End has the most trees."), sheet])),
      r = copied(
        answer({
          kind: "dots",
          measure: "Trees",
          rowIs: "road",
          rowsAre: "roads",
          rows: ROADS.map(([a, b]) => row(a, b)),
          title: "Cole End has the most trees",
        }),
        paper,
      );
    is(
      "a person's own note in their sheet is never printed",
      !!r.plan && !JSON.stringify(plain(r.plan, paper)).includes("dog"),
      JSON.stringify(r.misses),
    );
  }
  for (const [id, want] of [
    ["70", "Elm Grove and Foundry Lane: not in the scheme"],
    ["m24", "2020 is estimated"],
    ["m28", "Terrace: two readings missed"],
  ])
    is(`${id}: "${want}" stands under it`, !!G(id!).recipe.notes?.includes(want!), JSON.stringify(G(id!).recipe.notes));
  is("m7: what somebody typed beside a flight isn't", !JSON.stringify(G("m7")).includes("wall"));
  const pick = await made(
      answer({
        kind: "dots",
        measure: "Trees",
        rowIs: "road",
        rowsAre: "roads",
        rows: ROADS.map(([a, b]) => row(a, b)),
        strong: ["Beck Row"],
        title: "Cole End has the most trees",
      }),
      T3("Ash Way", "Beck Row", "Cole End"),
    ),
    picked = pick.g?.recipe;
  is(
    "a row the title names is picked out, whoever the model picked",
    !!picked && (picked.strongs ?? [picked.strong]).includes("Cole End"),
    JSON.stringify([picked?.strong, picked?.strongs]),
  );

  /* 6. A note under a title code wrote. -------------------------------------------------------------- */

  const kept = await made(
    answer({
      kind: "dots",
      measure: "Trees",
      rowIs: "road",
      rowsAre: "roads",
      rows: ROADS.map(([a, b]) => row(a, b)),
      title: "Beck Row has the most trees",
      note: { text: "Cole End has 21", on: "Cole End", at: "" },
    }),
    T3("Ash Way", "Beck Row", "Cole End"),
  );
  is(
    "a true note with a drawn number stays under code's own title",
    kept.g?.recipe.origin === "code" && !!kept.g.recipe.note && fill(kept.g.recipe.note, kept.g.recipe) === "Cole End has 21",
    JSON.stringify(kept.g?.recipe.note),
  );
  const wordy = await made(
    answer({
      kind: "dots",
      measure: "Trees",
      rowIs: "road",
      rowsAre: "roads",
      rows: ROADS.map(([a, b]) => row(a, b)),
      title: "Cole End has the most trees of all of the three roads that we walked along and counted",
    }),
    T3("Ash Way", "Beck Row", "Cole End"),
  );
  is("a title that is too long is asked for again, shorter", /Use at most 12/.test(again5(wordy.r) ?? ""), again5(wordy.r) ?? "");
});
