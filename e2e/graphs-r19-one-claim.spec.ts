import { test } from "@playwright/test";
import { twoNames } from "../lib/graphs/asked-axes";
import { chosen, printed, type EyeAnswer } from "../lib/graphs/eye";
import { measured } from "../lib/graphs/measure";
import { figure } from "../components/graphs/draw/figure";
import { linesLeft } from "../components/graphs/draw/text";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r19-one-claim", async () => {
  /**
   * What Haiku's second look at the known projects showed: planned and actual days printed as "20,112", a layout called (A) read as amps, a picture thrown away for
   * one line of ours that should have been taken off, and rows that can only be left out by a range.
   */
  const flat = (g: NonNullable<ReturnType<typeof ask>["g"]>, wide = 720): string =>
    ` ${figure(g, [wide], { id: "q" })
      .html.replace(/<div class="gx-sr">[\s\S]*$/, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/[\s\u00a0\u2060]+/g, " ")} `;

  /* ---------- Two days for each thing ---------- */
  const tasks = [
      ["Task", "Planned finish", "Actual finish", "Crew"],
      ["Foundations", "11/10/2024", "16/10/2024", 4],
      ["Steel frame", "08/11/2024", "02/12/2024", 6],
      ["Roof", "13/12/2024", "24/01/2025", 5],
      ["Windows", "20/12/2024", "31/01/2025", 3],
      ["Handover", "28/03/2025", "17/04/2025", 2],
    ],
    site = await withFile(
      "programme.csv",
      tasks,
      "# A village hall\n\nThe hall was handed over 20 days late. Handover was due on 28 March 2025, and the steel frame finished 24 days late.",
    ),
    days = (more: object = {}) =>
      ask(site, {
        kind: "pairs",
        title: "The hall was handed over 20 days late",
        measure: "Finish date, planned and actual",
        file: { table: "programme.csv", y: ["Planned finish", "Actual finish"], x: "Task", how: "each" },
        strong: ["Handover"],
        oneIs: "task",
        ...more,
      });
  {
    const q = days();
    is("a planned day and an actual one are drawn", !!q.g, q.cant);
    if (q.g) {
      const t = flat(q.g);
      is("each day is printed as a day", / 28 Mar(?:ch)? 2025 /.test(t) && / 17 Apr(?:il)? 2025 /.test(t), t.slice(0, 500));
      is("no day is printed as a number of days", !/\b(?:19|20),\d{3}\b/.test(t) && !/\b20\d{3}\b/.test(t));
      is("the column says that it holds days", q.g.data!.cols.find((c) => c.name === "v")?.type === "date");
    }
    const due = days({ limit: { low: "28/03/2025", high: "28/03/2025", name: "Handover due", on: "values" } });
    is("a limit that is a day is drawn at its day", !!due.g, due.cant);
    if (due.g) {
      const t = flat(due.g);
      is("and says its day", /Handover due, 28 Mar(?:ch)? 2025/.test(t), t.slice(0, 500));
      is("the limit stands among the days", due.g.recipe.set!.low === due.g.recipe.set!.high && Number(due.g.recipe.set!.low) > 19_000);
    }
    const never = days({ limit: { low: "1 June 2025", high: "1 June 2025", name: "Grant ends", on: "values" } });
    is("a day that no source gives is refused", /1 June 2025 is nowhere in the source/.test(never.cant), never.cant);
    const word = days({ limit: { low: "spring", high: "spring", name: "Due", on: "values" } });
    is("a limit that is no day says so", /holds no date/.test(word.cant), word.cant);
    const line = days({ kind: "lines", file: { table: "programme.csv", y: "Actual finish", x: "Crew", how: "each" } });
    is("a day is no amount along a line", /holds dates, and a scale of amounts has no place for them/.test(line.cant), line.cant);
    const mean = days({ kind: "dots", file: { table: "programme.csv", y: "Actual finish", x: "Task", how: "average" } });
    is("and has no average", /holds dates/.test(mean.cant), mean.cant);
    const mixed = days({ file: { table: "programme.csv", y: ["Planned finish", "Crew"], x: "Task", how: "each" } });
    is("a day and a number of people are no pair", /holds dates/.test(mixed.cant), mixed.cant);
  }

  /* ---------- Letters in brackets ---------- */
  is("two layouts called A and B have no unit", measured("Seconds to book a class: the list (A) against the calendar (B)").unit === undefined);
  is("amps are amps", measured("Current through the lamp (A)").unit === "A");
  is("and beside volts", measured("Current (A) against voltage (V)").unit !== undefined);

  /* ---------- Both scales by the plan's own words ---------- */
  {
    const a = twoNames("Minutes on phone in bed each night (across); sleep score 0 to 24, higher means more problems (up)", {
      up: "Sleep score",
      along: "Q3 mins phone in bed",
    });
    is(
      "the plan says which scale is which",
      a?.along === "Minutes on phone in bed each night" && a.up === "Sleep score 0 to 24, higher means more problems",
      JSON.stringify(a),
    );
    const b = twoNames("Growth on a year earlier, % (up) and unemployment, points (across); one dot per quarter");
    is("in either order", b?.up === "Growth on a year earlier, %" && b.along === "Unemployment, points", JSON.stringify(b));
    const c = twoNames("Jump height, cm, against sprint time, s");
    is("the usual way still works", c?.up === "Jump height, cm" && c.along === "sprint time, s", JSON.stringify(c));
    is("one side named twice says nothing", twoNames("Speed (across), age (along)") === null);
  }

  /* ---------- Rows left out by a range, and how many ---------- */
  const trials: (string | number)[][] = [["who", "Q3_angle", "rt_ms", "correct", "Remarks"]],
    AT = [0, 60, 120, 180];
  for (let k = 0; k < 40; k++)
    trials.push([`P${(k % 5) + 1}`, AT[k % 4]!, 600 + AT[k % 4]! * 2 + (k % 7) * 10, k % 10 === 9 ? 0 : 1, k === 8 ? "sneezed" : ""]);
  trials.push(["P1", 0, 120, 1, ""], ["P2", 60, 150, 1, ""], ["P3", 180, 4100, 1, ""]);
  const lab = await withFile(
      "trials.csv",
      trials,
      "# Turned letters\n\nI left out error trials and correct trials outside 200 to 3000 ms. People took longest at 180 degrees.",
    ),
    left = (leaveOut: { column: string; values: string[] }[], more: object = {}) =>
      ask(lab, {
        kind: "lines",
        title: "People took longest when the letter was upside down",
        measure: "Response time, ms",
        acrossName: "Angle, degrees",
        file: { table: "trials.csv", y: "rt_ms", x: "Q3_angle", how: "average", leaveOut, ...more },
      });
  {
    const all = left([{ column: "rt_ms", values: ["below 200", "above 3000"] }]),
      v = all.g?.data?.cols.find((c) => c.name === "v")?.v?.filter((x) => x !== null) as number[] | undefined;
    is("rows go by a range at both ends", v?.length === 40, all.cant, v?.length);
    is(
      "and the picture says how many",
      !!all.g && /Left out: 3 rows where rt is below 200 or above 3000 ms\./.test(flat(all.g)),
      all.g && flat(all.g).slice(-420),
    );
    const out = left([{ column: "rt_ms", values: ["outside 200 to 3000 ms"] }]);
    is("the same said in one go", out.g?.data?.rows === 40, out.cant);
    const low = left([{ column: "rt_ms", values: ["<200"] }]);
    is("and with a sign", low.g?.data?.rows === 41, low.cant);
    const both = left([
      { column: "rt_ms", values: ["below 200", "above 3000"] },
      { column: "correct", values: ["0"] },
    ]);
    is("a code is said by its rows", !!both.g && /4 rows where correct is 0/.test(flat(both.g)), both.g && flat(both.g).slice(-420));
    const word = left([{ column: "Remarks", values: ["sneezed"] }]);
    is(
      "so is a word in a column of remarks",
      !!word.g && /1 row where remarks is \u201csneezed\u201d/.test(flat(word.g)),
      word.g && flat(word.g).slice(-420),
    );
    const turn = left([{ column: "Q3_angle", values: ["60"] }]);
    is("a place along the bottom is said by its name", !!turn.g && /Left out: Q3 angle 60/.test(flat(turn.g)), turn.g && flat(turn.g).slice(-420));
    // A quarter keeps its number. Beside a question 7 the file is a survey, and the number of a question says nothing.
    const asks = ask(
      await withFile(
        "answers.csv",
        trials.map((r, i) => [...r, i ? 3 : "Q7_mood"]),
        "# Turned letters\n\nPeople took longest at 180 degrees.",
      ),
      {
        kind: "lines",
        title: "People took longest when the letter was upside down",
        measure: "Response time, ms",
        acrossName: "Angle, degrees",
        file: { table: "answers.csv", y: "rt_ms", x: "Q3_angle", how: "average", leaveOut: [{ column: "Q3_angle", values: ["60"] }] },
      },
    );
    is(
      "the number of a survey's question isn't said",
      !!asks.g && /Left out: Angle 60/.test(flat(asks.g)),
      asks.cant,
      asks.g && flat(asks.g).slice(-300),
    );
    const person = left([{ column: "who", values: ["P3"] }], { by: "who" });
    is("and a thing by its own", !!person.g && /Left out: who P3/i.test(flat(person.g)), person.cant, person.g && flat(person.g).slice(-420));
    const none = left([{ column: "rt_ms", values: ["17"] }]);
    is("a number that isn't there is still refused", /has no "17"/.test(none.cant), none.cant);
  }

  /* ---------- Lines called by their day ---------- */
  {
    const rows: (string | number)[][] = [["day", "hour", "temp"]];
    for (const d of ["03/03/2025", "04/03/2025"]) for (let h = 8; h < 14; h++) rows.push([d, h, 36 + h / 10 + (d.startsWith("04") ? 1 : 0)]);
    const m = await withFile("temp.csv", rows, "# Two days\n\nOn 4 March the room was a degree warmer than on 3 March, all morning."),
      draw = (called: { value: string; name: string }[]) =>
        ask(m, {
          kind: "lines",
          title: "The second morning was a degree warmer",
          measure: "Temperature, °C",
          acrossName: "Hour of the day",
          file: { table: "temp.csv", y: "temp", x: "hour", by: "day", how: "each", called },
        }),
      plain = draw([]),
      named = draw([
        { value: "03/03/2025", name: "Monday 3 March" },
        { value: "04/03/2025", name: "Tuesday 4 March" },
      ]),
      names = (o: typeof plain) => o.g?.data?.cols.find((c) => c.name === "name")?.levels?.join(" | ") ?? o.cant;
    is("a day as a file types it is written for a person", names(plain) === "3 Mar | 4 Mar", names(plain));
    is("and by the plan's own name where the day is the same", names(named) === "Monday 3 March | Tuesday 4 March", names(named));
    const wrong = draw([
      { value: "03/03/2025", name: "5 March" },
      { value: "04/03/2025", name: "6 March" },
    ]);
    is("a name for another day is not taken", names(wrong) === "3 Mar | 4 Mar", names(wrong));
  }

  /* ---------- One line of ours goes, and the picture stays ---------- */
  is(
    "a line loses the sentence that isn't true",
    linesLeft(["Left out: 2 rows. The scale starts at 9."], ["The scale starts at 9."]).join() === "Left out: 2 rows.",
  );
  is("and goes whole with both", linesLeft(["One thing. Another."], ["One thing.", "Another."]).length === 0);
  {
    const q = left([{ column: "rt_ms", values: ["below 200", "above 3000"] }]).g!,
      two = { ...q, recipe: { ...q.recipe, notes: ["Each slope is fitted to the bold dots. The faint ones weren't used for it."] } },
      answer: EyeAnswer = {
        pictures: [
          {
            letter: "A",
            told: "Times rise with the angle.",
            shows: "yes",
            untrue: [
              { said: "Each slope is fitted to the bold dots. The faint ones weren't used for it.", source: "The write-up fits another range." },
            ],
          },
        ],
        best: "A",
        why: "",
      },
      c = chosen([{ letter: "A", from: "asked", g: two }] as never, answer);
    is("a picture isn't lost for a line of ours in two sentences", "g" in c, "cant" in c ? c.cant : "");
    if ("g" in c) is("and the line is gone", !/bold dots|faint ones/.test([...printed(c.g).behind, ...printed(c.g).under].join(" ")));
  }
});
