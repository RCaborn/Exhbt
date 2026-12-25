import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { book } from "./fixtures/graphs/cases/book";
import { graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { countWords, figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { dayShown } from "../lib/graphs/shown";
import { textTables } from "../lib/graphs/text-tables";
import { tidied } from "../lib/graphs/measure";
import { clocked } from "../lib/graphs/written";
import { clockSaid } from "../lib/graphs/times";

/** What the judges tripped on in the sealed test's ten graphs, each as a rule. Two were wrong through faults nobody had thought of: tenths of a second, and a share of something measured. */
test("the sealed test's mends, held for good", async () => {
  test.setTimeout(120_000);
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 600));
  const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
  const base = {
    finding: "",
    acrossName: "",
    rowIs: "thing",
    rowsAre: "things",
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  };
  type D = ReturnType<typeof graphOf>;
  type G = NonNullable<D["plain"]>;
  type A = { answer?: string; wrong?: string; better?: string };
  const html = (g: G | undefined | null, w = 720) => (g ? figure(g, [w]).html : ""),
    texts = (g: G | undefined | null, w = 720) =>
      [...html(g, w).matchAll(/<text class="([^"]*)"[^>]*>([\s\S]*?)<\/text>/g)].map((m) =>
        m[2]!
          .replace(/<[^>]+>/g, "")
          .replace(/\u00a0/g, " ")
          .trim(),
      );
  /** The graph after a second look that found every line true but those in `over`, by part. */
  function looked(
    paper: Awaited<ReturnType<typeof planOf>>["paper"],
    answer: unknown,
    over: Record<string, A> = {},
  ): D & { lines: { part: string; text: string }[] } {
    paper.looks = true;
    const ask = lookAt(paper, answer);
    return {
      ...graphOf(
        paper.m,
        paper,
        answer,
        undefined,
        ask
          ? { lines: ask.lines.map((l, i) => ({ line: i + 1, check: "", answer: "true", wrong: "", better: "", ...(over[l.part] ?? {}) })) }
          : undefined,
      ),
      lines: ask?.lines ?? [],
    };
  }
  const table = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
  const paperOf = async (head: string[], rows: string[][], prose: string) => (await planOf([file("r.md", `${table(head, rows)}\n\n${prose}`)])).paper;
  const pairs = async (
    head: string[],
    rows: string[][],
    more: Record<string, unknown> & { title: string },
    prose = "",
    over: Record<string, A> = {},
    copied = rows,
  ) =>
    looked(
      await paperOf(head, rows, prose || more.title),
      {
        ...base,
        kind: "pairs",
        measure: "Score",
        across: head.slice(1, 3),
        rows: copied.map((r) => ({ name: r[0]!, values: r.slice(1, 3) })),
        ...more,
      },
      over,
    );
  const order = (g: G | undefined | null, names: string[]) => texts(g).filter((t) => names.includes(t));

  /* ---------------- tenths of a second ---------------- */
  {
    const at = "1899-12-30T00:07:20.4";
    is("a format with tenths shows them", dayShown(at, "mm:ss.0") === "07:20.4", dayShown(at, "mm:ss.0"));
    is(
      "one without rounds to the second",
      dayShown(at, "mm:ss") === "07:20" && dayShown("1899-12-30T00:07:59.7", "mm:ss") === "08:00",
      dayShown("1899-12-30T00:07:59.7", "mm:ss"),
    );
    is(
      "a whole number of seconds keeps its nought",
      dayShown("1899-12-30T00:07:17", "mm:ss.0") === "07:17.0",
      dayShown("1899-12-30T00:07:17", "mm:ss.0"),
    );
    is(
      "a date is as it was",
      dayShown("2025-03-04", "dd/mm/yyyy") === "04/03/2025" && dayShown("2025-03-04T09:30:00", "dd/mm/yyyy hh:mm") === "04/03/2025 09:30",
    );
    const n = clocked("7:20.4", "min"),
      m = clocked("07:20", "min");
    is("a tenth is counted", !!n && Math.abs(n.v - 440.4 / 60) < 1e-6 && n.dp === 3, n);
    is("whole seconds count as they did", !!m && m.dp === 2 && Math.abs(m.v - 7.3333) < 1e-9, m);
    is("an hour with tenths too", Math.abs((clocked("1:02:10.5", "h")?.v ?? 0) - 3730.5 / 3600) < 1e-6);
    is(
      "a time is written back with its tenth",
      clockSaid(440.4 / 60, "min", "7:08.8") === "7:20.4" &&
        clockSaid(440.4 / 60, "min", "7:08") === "7:20" &&
        clockSaid(440.4 / 60, "min", "7m 8.8s") === "7m 20.4s",
      clockSaid(440.4 / 60, "min", "7m 8.8s"),
    );
    // Six swimmers, 100 m front crawl with two kinds of turn, as a stopwatch app saves them.
    const s = (min: number, sec: number) => (min * 60 + sec) / 86400,
      T: [string, number, number][] = [
        ["Ada", s(1, 12.4), s(1, 9.8)],
        ["Ben", s(1, 20.7), s(1, 18.2)],
        ["Cai", s(1, 15.1), s(1, 15.6)],
        ["Dee", s(1, 30.2), s(1, 24.9)],
        ["Eli", s(1, 9.9), s(1, 9.1)],
        ["Fay", s(1, 18.3), s(1, 13.6)],
      ],
      mean = (k: 1 | 2) => T.reduce((a, r) => a + r[k], 0) / T.length;
    const time = (v: number) => ({ v, f: "mm:ss.0" }),
      wb = await book("swims.xlsx", [
        {
          name: "Swims",
          rows: [["Swimmer", "Open turn", "Tumble turn"], ...T.map((r) => [r[0], time(r[1]), time(r[2])]), ["Mean", time(mean(1)), time(mean(2))]],
        },
      ]);
    const { paper } = await planOf([
        file("report.md", "Six swimmers swam 100 m twice. Five of the six were faster with a tumble turn, by 2.6 s on average."),
        wb,
      ]),
      cell = (n: string, k: number) => paper.grids.flatMap((g) => g.cells).find((r) => r[0] === n)?.[k] ?? "";
    is("the model is shown the tenths", cell("Ada", 1) === "01:12.4" && cell("Fay", 2) === "01:13.6", [cell("Ada", 1), cell("Fay", 2)]);
    const names = T.map((r) => r[0]),
      d = looked(paper, {
        ...base,
        kind: "pairs",
        measure: "Time for 100 m, min:sec",
        across: ["Open turn", "Tumble turn"],
        rows: names.map((n) => ({ name: n, values: [cell(n, 1), cell(n, 2)] })),
        rowIs: "swimmer",
        rowsAre: "swimmers",
        title: "Five of six swimmers were faster with a tumble turn",
      }),
      t = texts(d.plain);
    is("the graph prints them, with no nought in front", t.includes("1:12.4") && t.includes("1:09.8") && !t.some((q) => /^0\d:/.test(q)), t);
    is("the table's own average has a row", t.includes("Average") && t.includes("1:17.8") && t.includes("1:15.2"), t);
    is("and it is written as the rest are", !t.some((q) => /min/.test(q) && /\d min/.test(q)), t);
  }
  /* ---------------- the average row is the average of these rows, or it isn't there ---------------- */
  {
    const H = ["Tomato plant", "May", "July"],
      R = [
        ["Plant 1", "12", "18"],
        ["Plant 2", "10", "15"],
        ["Plant 3", "14", "19"],
        ["Plant 4", "9", "16"],
      ],
      title = "Every plant was taller by July";
    const yes = await pairs(H, [...R, ["Mean", "11.3", "17.0"]], { title, measure: "Height, cm" }, "", {}, R);
    is("a mean of the rows is drawn", texts(yes.plain).includes("Average") && texts(yes.plain).some((q) => /^17\.0/.test(q)), texts(yes.plain));
    const no = await pairs(H, [...R, ["Mean of all 30", "13.9", "15.2"]], { title, measure: "Height, cm" }, "", {}, R);
    is("a mean of something else isn't", !texts(no.plain).includes("Average"), texts(no.plain));
    const sd = await pairs(H, [...R, ["Total", "45", "68"]], { title, measure: "Height, cm" }, "", {}, R);
    is("nor is a total", !texts(sd.plain).includes("Average"), texts(sd.plain));
    const one = await pairs(
      H,
      [...R, ["Mean", "11.3", "17.0"]],
      { title: "Plant 4 gained most by July", measure: "Height, cm", strong: ["Plant 4"] },
      "",
      {},
      R,
    );
    is("nor beside a row that is picked out", !texts(one.plain).includes("Average"), texts(one.plain));
  }
  /* ---------------- a share of something measured is two amounts ---------------- */
  {
    const H = ["Ball", "Drop height, m", "Bounce height, m"],
      R = [
        ["Tennis", "1.50", "0.81"],
        ["Golf", "1.50", "1.20"],
        ["Squash", "1.50", "0.45"],
      ],
      a = {
        kind: "shares",
        measure: "Height, m",
        across: ["Bounce height", "Drop height"],
        title: "A golf ball kept 80% of its height, a squash ball 30%",
      };
    const d = looked(await paperOf(H, R, "The golf ball kept 80% of its height and the squash ball 30%."), {
        ...base,
        ...a,
        rows: R.map((r) => ({ name: r[0]!, values: [r[2]!, r[1]!] })),
      }),
      t = texts(d.plain);
    is("amounts are never drawn as people counted", d.plain?.recipe.small === "sides" && t.some((q) => /^1\.20/.test(q)) && t.includes("1.50"), t);
    is("and a title with a share starts them at nothing", !/starts above zero/.test(html(d.plain)));
    const C = [
        ["Winter", "9", "40"],
        ["Summer", "3", "38"],
      ],
      c = looked(await paperOf(["Season", "Late", "Sailings"], C, "9 of 40 sailings were late in winter and 3 of 38 in summer."), {
        ...base,
        kind: "shares",
        measure: "Sailings that were late",
        across: ["Late", "Sailings"],
        title: "Fewer ferries ran late in summer",
        rows: C.map((r) => ({ name: r[0]!, values: [r[1]!, r[2]!] })),
      });
    is("a count of a count still is a share", c.plain?.recipe.form === "shares", c.plain?.recipe.form);
  }
  /* ---------------- a name in the model's own words goes to the second look ---------------- */
  {
    const H = ["Slip", "Mean guess"],
      R = [
        ["A small jar first", "210.4"],
        ["C blank", "300.7"],
        ["B large jar first", "402.9"],
      ],
      a = {
        ...base,
        kind: "dots",
        measure: "Mean guess, beans",
        across: [],
        title: "Seeing a small jar first made guesses smaller",
        rows: [
          ["Small jar first", "210.4"],
          ["Nothing shown first", "300.7"],
          ["Large jar first", "402.9"],
        ].map(([name, v]) => ({ name: name!, values: [v!] })),
      },
      prose = "People who saw a small jar first guessed fewer beans.";
    const yes = looked(await paperOf(H, R, prose), a);
    is(
      "the look is asked whether it is fair",
      yes.lines.some((l) => l.part === "name" && /Nothing shown first/.test(l.text) && /C blank/.test(l.text)),
      yes.lines,
    );
    is("and a fair one stands", texts(yes.plain).includes("Nothing shown first"), texts(yes.plain));
    const no = looked(await paperOf(H, R, prose), a, { name: { answer: "false", wrong: "the slip was blank" } });
    is(
      "an unfair one gives way to the table's own, without its code",
      texts(no.plain).includes("Blank") && !texts(no.plain).includes("Nothing shown first"),
      texts(no.plain),
    );
    is("and nobody is asked about it again", !no.questions.some((q) => /Nothing shown first/.test(q)), no.questions);
    const p = await paperOf(H, R, prose),
      alone = graphOf(p.m, p, a).plain;
    is("with nobody to ask, the table's own name is used", !texts(alone).includes("Nothing shown first"), texts(alone));
  }
  /* ---------------- the title says no more than the graph shows ---------------- */
  {
    const H = ["Queue", "Before", "After"],
      R = [
        ["Till 1", "9.1", "5.2"],
        ["Till 2", "8.4", "5.0"],
        ["Till 3", "7.9", "6.1"],
      ],
      title = "One shared queue cut the wait at every till and saved money",
      prose = "One shared queue cut the wait at every till, and saved money too.",
      less = "One shared queue cut the wait at every till",
      m = { title, measure: "Mean wait, minutes" },
      said = (d: D) => (d.plain ? fill(d.plain.recipe.title, d.plain.recipe) : "");
    const half = await pairs(H, R, m, prose, { shown: { answer: "false", wrong: "no money in the graph", better: less } });
    is("the half that can't be seen goes", said(half) === less, said(half));
    is(
      "asked last, so older looks still fit",
      half.lines.at(-2)?.part === "shown" && half.lines.at(-1)?.part === "meant" && half.lines[0]?.part === "title",
      half.lines,
    );
    is("a title that can all be seen stands", said(await pairs(H, R, m, prose)) === title);
    const odd = await pairs(H, R, m, prose, { shown: { answer: "false", wrong: "", better: "Customers were happier with one queue" } });
    is("words of the look's own aren't taken", said(odd) === title, said(odd));
    const cause = "The wait fell at every till once one queue served them all",
      keep = await pairs(H, R, { ...m, title: cause }, cause, {
        shown: { answer: "false", wrong: "no date in the graph", better: "The wait fell at every till" },
      });
    is("what was changed is never cut off", said(keep) === cause, said(keep));
    const mended = "One shared queue nearly halved the wait at Till 1, and saved money",
      both = await pairs(
        H,
        R,
        { ...m, title: "One shared queue ended the wait at Till 1, and saved money" },
        `${prose} One shared queue nearly halved the wait at Till 1.`,
        {
          title: { answer: "false", wrong: "people still waited", better: mended },
          shown: { answer: "false", wrong: "", better: "One shared queue ended the wait at Till 1" },
        },
      );
    is("a title the look has mended isn't cut by what was said of the old one", !/ended the wait/.test(said(both)), said(both));
  }
  /* ---------------- the row the finding is about doesn't come last ---------------- */
  {
    const H = ["Club", "Share of members", "Share of budget"],
      R = [
        ["Chess", "20%", "12%"],
        ["Drama", "30%", "18%"],
        ["Rowing", "15%", "48%"],
        ["Choir", "30%", "20%"],
      ],
      names = R.map((r) => r[0]!),
      m = { title: "Rowing had 48% of the budget and 15% of members", measure: "Share of members and share of budget, %", strong: ["Rowing"] };
    const d = await pairs(H, R, m),
      t = texts(d.plain);
    is("it comes first", order(d.plain, names)[0] === "Rowing", order(d.plain, names));
    is("a scale named by its two keys isn't named again", !t.some((q) => /Share of members and/.test(q)), t);
    // Round 7: shares that come to a hundred are two wholes, and the part the title is about leads in both.
    const full = await pairs(H, [...R.slice(0, 3), ["Choir", "35%", "22%"]], m);
    is(
      "shares that come to a hundred are drawn as their wholes",
      full.plain?.recipe.form === "whole" && full.plain.recipe.lead?.join() === "Rowing",
      full.plain?.recipe,
    );
    const steps = await pairs(
      ["Year", "Before", "After"],
      [
        ["Year 7", "40", "44"],
        ["Year 8", "41", "43"],
        ["Year 9", "42", "60"],
      ],
      { title: "Year 9 gained most", strong: ["Year 9"], measure: "Score" },
    );
    is(
      "steps of a scale keep their order",
      order(steps.plain, ["Year 7", "Year 8", "Year 9"]).join() === "Year 7,Year 8,Year 9",
      order(steps.plain, ["Year 7", "Year 8", "Year 9"]),
    );
  }
  /* ---------------- a title about a limit sorts by the numbers the limit divides ---------------- */
  {
    const H = ["Leaflet", "New leaflet", "Old leaflet"],
      R = [
        ["Hay fever", "44.1", "20.3"],
        ["Cold", "48.0", "41.7"],
        ["Rash", "66.2", "50.8"],
        ["Cough", "52.5", "52.4"],
        ["Reflux", "39.0", "30.5"],
      ],
      names = R.map((r) => r[0]!),
      m = { measure: "Reading score, 0 to 100", limit: { value: "60", name: "Easy reading mark", on: "values" } };
    const d = await pairs(
        H,
        R,
        { ...m, title: "Only one of five leaflets was easy reading" },
        "Only one of five leaflets passed the easy reading mark of 60.",
      ),
      o = order(d.plain, names);
    is("the one past it is first and picked out", o[0] === "Rash" && d.plain?.recipe.strong === "Rash", [o, d.plain?.recipe.strong]);
    is("the rest follow by the same number", o.join() === "Rash,Cough,Cold,Hay fever,Reflux", o);
    is("its own number is the large one", /font-size:2\d[^>]*>[^<]*(?:<[^>]+>)*66\.2|66\.2/.test(html(d.plain)));
    const e = await pairs(
      H,
      R,
      { ...m, title: "Side effects were harder to read in every leaflet" },
      "Side effects were harder to read in every leaflet. The easy reading mark is 60.",
    );
    is("a title about the gap still sorts by the gap", order(e.plain, names)[0] === "Hay fever", order(e.plain, names));
  }
  /* ---------------- one dot never hides the other ---------------- */
  {
    const g = (
        await pairs(
          ["Shop", "2023", "2024"],
          [
            ["North", "46.3", "46.4"],
            ["South", "30", "55"],
            ["East", "98", "98"],
            ["West", "20", "41"],
          ],
          { title: "Two shops grew and two stood still", measure: "Customers an hour" },
        )
      ).plain,
      t = texts(g),
      w = [...html(g).matchAll(/class="gx-m[^"]*gx-soft[^"]*" style="--w:([\d.]+)px"/g)].map((m) => Number(m[1]));
    is("the first stands round the second", w.length > 1 && Math.max(...w) / Math.min(...w) > 1.5, w);
    is(
      "an equal number is said of both",
      t.some((q) => /\bboth\b/.test(q)),
      t,
    );
  }
  /* ---------------- a table from a PDF, one space between everything ---------------- */
  {
    const read = (t: string) => textTables(t, "r.md").tables[0],
      lines = [
        "Table 2: Bees counted on each bed",
        "Visits Mean stay",
        "Longest",
        "stay",
        "Lavender 1 41 12.5 30.2",
        "Lavender 2 38 11.0 28.4",
        "Borage 55 9.7 21.3",
        "Mint 1 20 6.1 14.0",
        "Mint 2 23 7.4 15.8",
        "Sage 17 5.0 11.9",
        "The borage was the busiest bed.",
      ],
      t = read(lines.join("\n"));
    is(
      "a number that counts beds of one name is part of the name",
      t?.rows.map((r) => r[0]).join() === "Lavender 1,Lavender 2,Borage,Mint 1,Mint 2,Sage",
      t,
    );
    is("no row is left out", t?.rows.length === 6 && !t.notes, t?.notes);
    is(
      "and every row keeps its own numbers",
      t?.rows[2]?.join() === "Borage,55,9.7,21.3" && t.rows[1]?.join() === "Lavender 2,38,11.0,28.4",
      t?.rows,
    );
    is("a heading over three lines names the columns", t?.head.join("|") === "|Visits|Mean stay|Longest stay", t?.head);
    const torn = read(
      [
        "Table 2: Bees counted on each bed",
        "Lavender 1 41 12.5 30.2",
        "Lavender 2 38 11.0 28.4",
        "Lavender 3 36 11.8",
        "Borage 55 9.7 21.3",
        "Sage 17 5.0 11.9",
      ].join("\n"),
    );
    is(
      "a line that lost a number is left out by name",
      !torn?.rows.some((r) => /Lavender 3|^Lavender$/.test(r[0]!)) && !!torn?.notes?.some((q) => /Lavender 3/.test(q)),
      torn,
    );
    const real = read(["Table 3", "Cats 4 12.5 30.2", "Dogs 9 11.0 28.4", "Birds 9.7 21.3", "Fish 2 5.0 11.9"].join("\n"));
    is("numbers that count nothing stay numbers", !real?.rows.some((r) => /\d/.test(r[0]!)), real);
  }
  /* ---------------- a figure the student never wrote is never put in the title ---------------- */
  {
    const said = (d: D) => (d.plain ? fill(d.plain.recipe.title, d.plain.recipe) : "");
    const H = ["Thing", "Work done, J", "Given back, J"],
      R = [
        ["Rubber band", "1.32", "1.02"],
        ["Spring", "0.80", "0.80"],
      ],
      own = "Rubber band gave back 77% of its energy, a spring 99%",
      prose = `${own}. I hung 100 g masses on each.`,
      m = { title: own, measure: "Energy, J" };
    const d = await pairs(H, R, m, prose, {
      title: { answer: "false", wrong: "0.80 of 0.80 is 100%", better: "Rubber band gave back 77% of its energy, a spring 100%" },
    });
    is("the half both agree on stays", said(d) === "Rubber band gave back 77% of its energy", said(d));
    is("100 g doesn't say 100%", !/100/.test(said(d)));
    const whole = "A spring gave back 99% of its energy",
      e = await pairs(H, R, { ...m, title: whole }, `${whole}. I hung 100 g masses on each.`, {
        title: { answer: "false", wrong: "0.80 of 0.80 is 100%", better: "A spring gave back 100% of its energy" },
      });
    is("with no half to keep, the student's own words stand and the student is asked", !/100/.test(said(e)) && (e.questions ?? []).length > 0, [
      said(e),
      e.questions,
    ]);
    const claim = await pairs(H, R, { ...m, title: "A rubber band gives back more than a spring, 99%" }, `${whole}. I hung 100 g masses on each.`, {
      title: { answer: "false", wrong: "the spring gave back more", better: "A spring gives back 100% and a rubber band less" },
    });
    is(
      "a claim that is false never stands, whatever the figure",
      !/rubber band gives back more/i.test(said(claim)) && !/100/.test(said(claim)),
      said(claim),
    );
    const right = await pairs(H, R, { ...m, title: "Rubber band gave back 1.32 J of the work" }, "Rubber band gave back 1.02 J of the work.", {
      title: { answer: "false", wrong: "it gave back 1.02", better: "Rubber band gave back 1.02 J of the work" },
    });
    is("a figure the source does give is mended", /1\.02/.test(said(right)), said(right));
  }
  /* ---------------- a note never takes the large number from the title ---------------- */
  {
    const big = (g: G | undefined | null) =>
      [...html(g).matchAll(/<text class="[^"]*"[^>]*font-size="(\d+)"[^>]*>([\s\S]*?)<\/text>/g)]
        .map((q) => ({ s: Number(q[1]), t: q[2]!.replace(/<[^>]+>/g, "") }))
        .filter((q) => /\d/.test(q.t) && q.s > 19)
        .map((q) => q.t);
    const H = ["Ground", "Minutes to drain"],
      R = [
        ["Path", "13.1"],
        ["Edge", "7.6"],
        ["Grass", "5.3"],
        ["Bracken", "1.5"],
      ],
      note = { text: "One pour leaked", on: "Edge", at: "" };
    const one = await pairs(
      H,
      R,
      { kind: "dots", title: "Water drained slowest on the most walked ground", measure: "Time to drain, minutes", note },
      "Water drained slowest on the most walked ground. One pour leaked at the edge.",
    );
    is("the slowest is picked out", one.plain?.recipe.strong === "Path", one.plain?.recipe.strong);
    is("and the note keeps its own row", /Edge/.test(one.plain?.recipe.noteOn ?? ""), one.plain?.recipe.noteOn);
    const none = await pairs(
      H,
      R,
      { kind: "dots", title: "Ground that isn't the slowest still held water", measure: "Time to drain, minutes" },
      "Ground that isn't the slowest still held water.",
    );
    is("a slowest that is denied picks nobody", !none.plain?.recipe.strong, none.plain?.recipe.strong);
    const speed = await pairs(
      ["Boat", "Speed"],
      [
        ["Red", "9.1"],
        ["Blue", "4.2"],
        ["Green", "6.6"],
      ],
      { kind: "dots", title: "The slowest boat had the oldest crew", measure: "Speed, mph" },
      "The slowest boat had the oldest crew.",
    );
    is("slowest is not the largest speed", speed.plain?.recipe.strong !== "Red", speed.plain?.recipe.strong);
    const two = await pairs(
      ["Answers", "Hands up", "Name sticks"],
      [
        ["None", "11", "1"],
        ["1 or 2", "7", "9"],
        ["3 to 5", "4", "14"],
        ["6 or more", "6", "4"],
      ],
      { title: "Name sticks cut silent pupils from 11 to 1", measure: "Pupils" },
      "Name sticks cut silent pupils from 11 to 1.",
    );
    is(
      "the row that holds both numbers of the title is picked out",
      two.plain?.recipe.form === "whole" ? two.plain.recipe.lead?.join() === "None" : two.plain?.recipe.strong === "None",
      two.plain?.recipe,
    );
    const both = await pairs(
      ["Answers", "Hands up", "Name sticks"],
      [
        ["None", "11", "1"],
        ["1 or 2", "7", "9"],
        ["3 to 5", "1", "11"],
        ["6 or more", "6", "4"],
      ],
      { title: "Name sticks took a group from 11 to 1", measure: "Pupils" },
      "Name sticks took a group from 11 to 1.",
    );
    is("two rows that hold them pick nobody", !both.plain?.recipe.strong, both.plain?.recipe.strong);
    // A line's answer: one row, its numbers along the steps.
    const steps = ["Under 300", "300 to 499", "500 to 749", "750 to 999", "1,000 and over"],
      line = async (v: string[], title: string, text: string, say: string) => {
        const paper = await paperOf(
          ["Income", "Share of spending on food"],
          steps.map((x, k) => [x, `${v[k]}%`]),
          say,
        );
        return looked(paper, {
          ...base,
          kind: "lines",
          measure: "Share of spending on food, %",
          across: steps,
          acrossName: "Income",
          rows: [{ name: "Food", values: v.map((x) => `${x}%`) }],
          strong: ["Food"],
          title,
          note: { text, on: "Food", at: "300 to 499" },
        });
      },
      marked = (d: D) => d.plain?.recipe.facts.find((q) => q.id === d.plain?.recipe.mark)?.value;
    const run = await line(
      ["20.3", "19.8", "18.3", "15.2", "12.1"],
      "Food took a smaller share of spending as income rose",
      "Barely any drop here",
      "Food took a smaller share of spending as income rose. Barely any drop between the first two bands.",
    );
    is("a line that only falls is marked where it ends", marked(run) === 12.1, marked(run));
    is(
      "the two ends are large, and no other number",
      big(run.plain).length === 2 && big(run.plain).some((t) => /20\.3/.test(t)) && big(run.plain).some((t) => /12\.1/.test(t)),
      big(run.plain),
    );
    is(
      "and the note still stands there",
      texts(run.plain).some((q) => /Barely any drop/.test(q)),
      texts(run.plain),
    );
    const wave = await line(
      ["20.3", "25.8", "18.3", "15.2", "17.1"],
      "The share of food moved about as income rose",
      "The highest of the five",
      "The share of food moved about as income rose. The highest of the five was at 300 to 499.",
    );
    is("on a line that goes both ways the note's point is still marked", marked(wave) === 25.8, marked(wave));
    const told = await line(
      ["20.3", "19.8", "18.3", "15.2", "12.1"],
      "Food took 15.2% of spending in the 750 to 999 band",
      "Barely any drop here",
      "Food took 15.2% of spending in the 750 to 999 band. Barely any drop between the first two bands.",
    );
    is("a point the title names is the one that is marked", marked(told) === 15.2, marked(told));
  }
  /* ---------------- steps that are amounts say what of ---------------- */
  {
    const words = (g: G | undefined | null) => html(g).replace(/<[^>]+>/g, " "),
      line = async (steps: string[], name: string, v: string[], title: string) => {
        const paper = await paperOf(
          [name, "Share of spending on food"],
          steps.map((x, k) => [x, `${v[k]}%`]),
          title,
        );
        return looked(
          paper,
          {
            ...base,
            kind: "lines",
            measure: "Share of spending on food, %",
            across: steps,
            acrossName: name,
            rows: [{ name: "Food at home", values: v }],
            title,
          } as Parameters<typeof looked>[1],
          {},
        );
      };
    const v = ["20.3", "19.8", "18.3", "15.2"],
      t = "Food took a smaller share of spending as income rose";
    for (const [steps, name] of [
      [["Under \u00a3300", "\u00a3300 to \u00a3499", "\u00a3500 to \u00a3749", "\u00a3750 and over"], "Weekly income"],
      [["Under 25", "25 to 44", "45 to 64", "65 and over"], "Age of the buyer"],
    ] as [string[], string][]) {
      const g = await line(steps, name, v, t);
      is(`${steps[0]}: the axis says ${name}`, words(g.plain).includes(name), words(g.plain).slice(0, 400));
    }
    {
      const g = await line(
        ["Under \u00a3300", "\u00a3300 to \u00a3499", "\u00a3500 to \u00a3749", "\u00a3750 and over"],
        "Weekly income, \u00a3",
        v,
        t,
      );
      is("the pound sign isn't said twice", /Weekly income(?!, \u00a3)/.test(words(g.plain)), words(g.plain).slice(0, 400));
    }
    for (const [steps, name] of [
      [["Spring", "Summer", "Autumn", "Winter"], "Season of the year"],
      [["2019", "2020", "2021", "2022"], "Year"],
    ] as [string[], string][]) {
      const g = await line(steps, name, v, "Food took a smaller share of spending over time");
      is(`${steps[0]}: no name is needed`, !!g.plain && !words(g.plain).includes(name), words(g.plain).slice(0, 400));
    }
  }
  /* ---------------- the scale's name says each thing once ---------------- */
  {
    const J = ["January", "August"];
    for (const [m, a, want] of [
      ["Sales in January and August, \u00a3", J, "Sales, \u00a3"],
      ["Energy in joules, work done and energy given back", ["Work done, J", "Energy given back, J"], "Energy in joules"],
      ["Rowing time, minutes:seconds, longer is slower", ["Fast start", "Even pace"], "Rowing time, minutes:seconds"],
      ["Mean pot weight by hour, g. Labelled net weight is 600 g", [], "Mean pot weight by hour, g"],
      ["Height of plants in sun and shade, cm", ["Sun", "Shade"], "Height of plants, cm"],
    ] as [string, string[], string][])
      is(`said once: ${m}`, tidied(m, a) === want, tidied(m, a));
    for (const [m, a] of [
      ["Score, 0 to 100, higher is easier", J],
      ["Time to answer, lower is quicker", []],
      ["Temp. at 2 p.m. in the shade, \u00b0C", []],
      ["Sun and shade", ["Sun", "Shade"]],
      ["Sales in January", J],
      ["Rate vs. time, 1/s", []],
    ] as [string, string[]][])
      is(`left alone: ${m}`, tidied(m, a) === m, tidied(m, a));
  }
  /* ---------------- a code is read as a number is ---------------- */
  {
    is("R7 isn't a word", countWords('<text class="gx-tn">R7</text><text class="gx-tn">P12</text>') === 0);
    is("a name is", countWords('<text class="gx-tn">Gym 2</text>') === 1, countWords('<text class="gx-tn">Gym 2</text>'));
  }
});
