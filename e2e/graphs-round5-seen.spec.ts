import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { graphOf, lookAt, planOf } from "../lib/graphs/graph5";
import { figure } from "../components/graphs/draw/figure";
import { Room } from "../components/graphs/draw/place";

/** What the first pictures of every reading showed when they were looked at: a rating off its own scale, an average that hid its own dots, a name said twice, a limit's name read as another line's. */
test("what a reader sees of a rating, an average and a tick", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : typeof got === "string" ? got : (JSON.stringify(got) ?? String(got)).slice(0, 600));
  const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) });
  const base = {
    finding: "",
    acrossName: "",
    rowIs: "thing",
    rowsAre: "things",
    across: [] as string[],
    strong: [] as string[],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: { table: "", form: "", x: "", y: [], by: "" },
  };
  type Files = ReturnType<typeof file>[];
  /** The picture of every reading, after a look that answered "true" to every line but those named in `not`. */
  async function every(files: Files, answer: Record<string, unknown>, not: Record<string, { wrong: string; better: string }> = {}) {
    const { paper } = await planOf(files);
    paper.looks = true;
    const ask = lookAt(paper, answer),
      look = ask
        ? {
            lines: ask.lines.map((l, i) => ({
              line: i + 1,
              check: "",
              answer: not[l.part] ? "false" : "true",
              wrong: not[l.part]?.wrong ?? "",
              better: not[l.part]?.better ?? "",
            })),
          }
        : undefined;
    return { g: graphOf(paper.m, paper, answer, undefined, look).every, asked: ask?.lines.map((l) => `${l.part}: ${l.text}`) ?? [] };
  }
  type G = NonNullable<Awaited<ReturnType<typeof every>>["g"]>;
  const html = (g: G | undefined | null, w = 720) => (g ? figure(g, [w]).html : ""),
    texts = (g: G | undefined | null, w = 720) =>
      [...html(g, w).matchAll(/<text class="([^"]*)"[^>]*>([\s\S]*?)<\/text>/g)].map((m) => ({
        is: m[1]!,
        says: m[2]!
          .replace(/<[^>]+>/g, "")
          .replace(/\u00a0/g, " ")
          .trim(),
      })),
    axis = (g: G | undefined | null, w = 720) =>
      texts(g, w)
        .filter((t) => /gx-tk/.test(t.is))
        .map((t) => t.says);
  const tick = (g: G | undefined | null, w = 720) =>
      [...html(g, w).matchAll(/<path class="[^"]*gx-mean(?: [^"]*)?"[^>]* d="([^"]+)"/g)].map((m) => m[1]!),
    seen = (g: G | undefined | null, w = 720) =>
      html(g, w)
        .split('<div class="gx-sr">')[0]!
        .replace(/<details[\s\S]*?<\/details>/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ");
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

  /* ---------------- a rating: its own scale, and an average that opens round a column of equal answers ---------------- */
  {
    const plain = [5, 5, 5, 5, 5, 5, 4, 4, 4, 6, 6, 6, 6, 3, 2, 7, 7, 5, 4, 6],
      salted = [6, 6, 6, 5, 5, 7, 7, 7, 6, 6, 5, 4, 6, 6, 7, 5, 6, 6, 3, 7],
      a = mean(plain).toFixed(2),
      b = mean(salted).toFixed(2);
    const files = [
      file(
        "tasting.csv",
        `Taster,Batch,Liking\n${[...plain.map((v, i) => `${i + 1},Plain,${v}`), ...salted.map((v, i) => `${i + 21},Salted,${v}`)].join("\n")}\n`,
      ),
      file(
        "report.md",
        `Forty people tasted one batch of caramel each and rated how much they liked it from 1 to 7. The mean was ${a} for the plain batch and ${b} for the salted one. Salted caramel was liked more.`,
      ),
    ];
    const answer = {
      ...base,
      finding: "Salted caramel was liked more.",
      kind: "dots",
      measure: "Liking, mean on a 1 to 7 scale",
      rows: [
        { name: "Plain", values: [a] },
        { name: "Salted", values: [b] },
      ],
      rowIs: "batch",
      rowsAre: "batches",
      strong: ["Salted"],
      title: "Salted caramel was liked more than plain",
    };
    const { g } = await every(files, answer);
    is("the rating's readings are found", !!g && g.data?.rows === 40, g?.data?.rows);
    for (const w of [720, 340]) {
      is(`at ${w}: the scale is the rating's own, 1 to 7`, axis(g, w).join(" ") === "1 2 3 4 5 6 7", axis(g, w));
      is(
        `at ${w}: one reading isn't a mean, so the scale doesn't say so`,
        texts(g, w).some((t) => /^Liking, on a 1 to 7 scale/.test(t.says)) && !texts(g, w).some((t) => /\bmean\b/.test(t.says)),
        texts(g, w).map((t) => t.says),
      );
      is(
        `at ${w}: "average" stands once, beside the first number`,
        texts(g, w).filter((t) => t.says === "average").length === 1 && !/ticks are/i.test(seen(g, w)),
        seen(g, w).slice(0, 500),
      );
      is(
        `at ${w}: the average opens round the column it would hide`,
        tick(g, w).length >= 2 && tick(g, w).every((d) => (d.match(/M/g) ?? []).length === 2),
        tick(g, w),
      );
    }
  }
  /* A scale nobody named stays as wide as its readings need, and an average among readings that all differ is one line. */
  {
    const day = [41.2, 43.8, 39.6, 44.1, 42.7, 40.3, 45.9, 38.8, 43.1, 41.7],
      night = [48.3, 51.2, 49.9, 47.1, 52.6, 50.8, 46.2, 49.1, 53.4, 50.2],
      a = mean(day).toFixed(1),
      b = mean(night).toFixed(1);
    const { g } = await every(
      [
        file("noise.csv", `When,Level\n${[...day.map((v) => `Day,${v}`), ...night.map((v) => `Night,${v}`)].join("\n")}\n`),
        file(
          "report.md",
          `I measured the fridge twenty times. The mean level was ${a} dB by day and ${b} dB by night. The fridge was louder at night.`,
        ),
      ],
      {
        ...base,
        finding: "The fridge was louder at night.",
        kind: "dots",
        measure: "Mean noise level, dB",
        rows: [
          { name: "Day", values: [a] },
          { name: "Night", values: [b] },
        ],
        rowIs: "time",
        rowsAre: "times",
        strong: ["Night"],
        title: "The fridge was louder at night",
      },
    );
    is(
      "readings that all differ keep the tall tick",
      !!g && tick(g).length === 2 && tick(g).every((d) => (d.match(/M/g) ?? []).length === 1),
      tick(g),
    );
    is("and the word beside the first number", texts(g).filter((t) => t.says === "average").length === 1, seen(g).slice(0, 400));
  }

  /* ---------------- a stretch the note names itself isn't named twice, and a limit's name stays off the other lines ---------------- */
  {
    const v = [14.8, 9.4, 6.0, 7.1, 9.5, 8.4, 8.3, 4.9, 2.6, 6.1, 9.0, 2.3],
      M = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
      a = mean(v.slice(0, 6)).toFixed(2),
      b = mean(v.slice(6)).toFixed(2);
    const files = [
      file("spills.csv", `Month,Spills for every 100 trips\n${M.map((m, i) => `${m},${v[i]}`).join("\n")}\n`),
      file(
        "report.md",
        `The canteen counted spills for a year. From April to September trays were flat and spills averaged ${a} for every 100 trips. From October to March we used trays with a lip and spills averaged ${b}. The canteen's own ceiling is 6.5. Trays with a lip cut spills, though lids were tried in one hall only.`,
      ),
    ];
    const answer = {
      ...base,
      finding: "Trays with a lip cut spills.",
      kind: "dots",
      measure: "Spills for every 100 trips",
      rows: [
        { name: "Flat trays (April to September)", values: [a] },
        { name: "Trays with a lip (October to March)", values: [b] },
      ],
      rowIs: "tray",
      rowsAre: "trays",
      strong: ["Trays with a lip (October to March)"],
      limit: { value: "6.5", name: "Canteen ceiling", on: "values" },
      note: { text: "Trays with a lip, lids in one hall only", on: "Trays with a lip (October to March)", at: "" },
      title: "Trays with a lip cut spills in the canteen",
    };
    const { g } = await every(files, answer);
    is("the year's months are found", !!g && g.data?.rows === 12, g?.data?.rows);
    if (g)
      for (const w of [720, 340]) {
        const n = (
          seen(g, w)
            .split("How the data")[0]!
            .match(/Trays with a lip/g) ?? []
        ).length;
        is(`at ${w}: the stretch is named once beside its number, and once in the title`, n <= 2, seen(g, w).slice(0, 500));
      }
  }
  {
    const r = new Room(700, 400);
    r.line([300, 200], [600, 200], 1.5);
    is("words that run on into a level line are known", r.beside({ x: 180, y: 188, w: 110, h: 15 }) > 15);
    is("the further off, the less", r.beside({ x: 160, y: 188, w: 110, h: 15 }) < 5);
    is("words over the line are its own", r.beside({ x: 320, y: 180, w: 110, h: 15 }) === 0);
    is("a line above their height doesn't count", r.beside({ x: 180, y: 210, w: 110, h: 15 }) === 0);
    r.line([20, 300], [120, 330], 1);
    is("nor does one that slopes", r.beside({ x: 130, y: 320, w: 80, h: 15 }) === 0);
    r.line([20, 360], [30, 360], 1);
    is("nor a tick", r.beside({ x: 40, y: 352, w: 80, h: 15 }) === 0);
  }

  /* ---------------- lengths of time stay lengths of time, whatever the second look calls them ---------------- */
  {
    const t = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.round(s % 60)).padStart(2, "0")}`,
      G: [string, number[]][] = [
        ["Mown lawn", [612, 655, 701, 640]],
        ["Old meadow", [214, 251, 233, 262]],
        ["Leaf litter", [71, 88, 95, 82]],
      ];
    const files = [
      file("times.csv", `Ground,Pour 1,Pour 2,Pour 3,Pour 4,Mean\n${G.map(([n, v]) => [n, ...v.map(t), t(mean(v))].join(",")).join("\n")}\n`),
      file(
        "report.md",
        `I poured half a litre into a ring four times on each kind of ground and timed how long it took to go. Times are in minutes and seconds. Water sat longest on the mown lawn. The quickest pour there may have been on a crack.`,
      ),
    ];
    const answer = {
      ...base,
      finding: "Water sat longest on the mown lawn.",
      kind: "dots",
      measure: "Mean time to soak in (mm:ss)",
      rows: G.map(([name, v]) => ({ name, values: [t(mean(v))] })),
      rowIs: "ground",
      rowsAre: "grounds",
      strong: ["Mown lawn"],
      note: { text: "the quickest pour may have been on a crack", on: "Mown lawn", at: "" },
      title: "Water sat longest on the mown lawn",
    };
    const one = await every(files, answer),
      two = await every(files, answer, {
        measure: { wrong: "The values are minutes and seconds.", better: "Mean time to soak in, minutes and seconds" },
      });
    is(
      "the look is told the times are minutes and seconds",
      one.asked.some((l) => /minutes and seconds/.test(l)),
      one.asked,
    );
    is("every pour is drawn", one.g?.data?.rows === 12, one.g?.data?.rows);
    is("and still is after the look has put the measure right", two.g?.data?.rows === 12, two.g?.data?.rows);
    is(
      "the scale counts in minutes",
      texts(two.g).some((x) => /^Time to soak in, minutes$/.test(x.says)),
      texts(two.g).map((x) => x.says),
    );
    is(
      "the numbers are said as lengths",
      texts(two.g).some((x) => x.says === "10 min 52 s"),
      texts(two.g).map((x) => x.says),
    );
  }

  /* ---------------- a plain list, a row for each month, week or lesson, cut into the write-up's own stretches ---------------- */
  {
    const v = [14.8, 9.4, 6.0, 7.1, 9.5, 8.4, 8.3, 4.9, 2.6, 6.1, 9.0, 2.3],
      M = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"],
      a = mean(v.slice(0, 6)).toFixed(2),
      b = mean(v.slice(6)).toFixed(2);
    const list = async (head: string, steps: string[], names: [string, string], first = a, second = b) =>
      (
        await every(
          [
            file("spills.csv", `${head},Spills for every 100 trips\n${steps.map((m, i) => `${m},${v[i]}`).join("\n")}\n`),
            file(
              "report.md",
              `The canteen counted spills. Spills averaged ${first} for every 100 trips at first (${names[0]}). Later (${names[1]}) they averaged ${second}. Trays with a lip cut spills.`,
            ),
          ],
          {
            ...base,
            finding: "Trays with a lip cut spills.",
            kind: "dots",
            measure: "Spills for every 100 trips",
            rows: [
              { name: names[0], values: [first] },
              { name: names[1], values: [second] },
            ],
            rowIs: "part",
            rowsAre: "parts",
            strong: [names[1]],
            title: "Trays with a lip cut spills in the canteen",
          },
        )
      ).g;
    const ways: [string, string[], [string, string]][] = [
      ["Month", M, ["April to September", "October to March"]],
      ["Month", M.map((m, i) => `${m} ${i < 9 ? 24 : 25}`), ["April to September", "October to March"]],
      ["Week", v.map((_, i) => String(i + 1)), ["Weeks 1 to 6", "Weeks 7 to 12"]],
      ["Week", v.map((_, i) => `Week ${i + 1}`), ["Before week 7", "From week 7"]],
      ["Lesson", v.map((_, i) => `Lesson ${i + 1}`), ["Lessons 1 to 6", "Lessons 7 to 12"]],
      ["Session", v.map((_, i) => `Session ${i + 1}`), ["First six sessions", "Last six sessions"]],
    ];
    for (const [head, steps, names] of ways) {
      const g = await list(head, steps, names);
      is(`${names[0]}, of ${steps[0]} on: all twelve are drawn`, g?.data?.rows === 12, g?.data?.rows ?? null);
    }
    is("another year's two numbers are not found in this one", !(await list("Month", M, ["April to September", "October to March"], "9.61", "5.02")));
    is("the two stretches the wrong way round are not found", !(await list("Month", M, ["April to September", "October to March"], b, a)));
  }
});
