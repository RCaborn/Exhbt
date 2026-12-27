import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { quietRows } from "../components/graphs/draw/asked/marks";
import { read } from "../lib/graphs/forms/all";
import { figure } from "../components/graphs/draw/figure";
import { is } from "./graphs";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r41-faint", async () => {
  /** Many lines, of which the finding is about one: that one stands out and the rest are faint. Every project here is made up. */

  const TEXT = `We timed twelve bus routes every month from April to September. The question was which route got worse. Route 7 did: its average delay rose from 3 minutes in
April to 14 in September, while no other route was more than 6 minutes late in any month.`;
  const MONTHS = ["April", "May", "June", "July", "August", "September"],
    late = (r: number, m: number): number => (r === 7 ? [3, 5, 6, 9, 12, 14][m]! : 1 + ((r * 5 + m * 3) % 6)),
    rows = (n: number): (string | number)[][] => [
      ["route", "month", "delay (minutes)"],
      ...Array.from({ length: n }, (_, k) => MONTHS.map((m, j): (string | number)[] => [`Route ${k + 1}`, m, late(k + 1, j)])).flat(),
    ],
    PLAN = {
      kind: "lines" as const,
      title: "Route 7's delay rose from 3 minutes to 14",
      measure: "Average delay, minutes",
      acrossName: "Month",
      oneIs: "route",
      file: { table: "T1", y: "delay (minutes)", x: "month", by: "route", how: "average" as const },
    };

  const twelve = await withFile("delays.csv", rows(12), TEXT),
    one = ask(twelve, { ...PLAN, strong: ["Route 7"] });
  is("one line of twelve stands out", !!one.g, one.cant);
  if (one.g) {
    const G = read(one.g),
      drawn = layout(one.g, 720, { words: true }),
      phone = layout(one.g, 320, { words: true });
    is("eleven are faint, and none of them is Route 7", quietRows(G).size === 11 && !quietRows(G).has(6), [...quietRows(G)].join());
    is("the faint ones are told of in the line under the title", /Faint lines are the other 11 routes/.test(one.words), one.words.slice(0, 300));
    is("and they are drawn thin", drawn.svg.split("--w:1.3px").length === 12, String(drawn.svg.split("--w:1.3px").length - 1));
    for (const [where, svg] of [
      ["on a wide screen", drawn.svg],
      ["on a phone", phone.svg],
    ] as const) {
      const said = [...svg.matchAll(/>([^<>]*Route \d+[^<>]*)</g)].map((m) => m[1]!.trim());
      is(`only Route 7 has its name beside its line ${where}`, said.length === 1 && said[0] === "Route 7", said.join(" | "));
      is(`no number is broken ${where}`, !/NaN|undefined/.test(svg));
    }
    is("a press on a faint line still finds a reading of it", drawn.hits.x.length === 72, String(drawn.hits.x.length));
    const sheet = figure(one.g, [720], { id: "a" }).html;
    is(
      "and the table has every route",
      Array.from({ length: 12 }, (_, k) => `Route ${k + 1}`).every((n) => sheet.includes(`>${n}<`)),
    );
    is("a tile of it draws too", !/NaN/.test(layout(one.g, 300, { words: false, height: 200 }).svg));
  }
  const none = ask(twelve, { ...PLAN, title: "Bus delays differed between routes" });
  is("twelve lines with none picked out are no picture", !none.g && /8 at most, or 40 where strong names/.test(none.cant), none.cant);
  const else1 = ask(twelve, { ...PLAN, strong: ["Route 44"] });
  is("nor with one that isn't there", !else1.g, else1.cant);
  const eight = ask(await withFile("delays.csv", rows(8), TEXT), { ...PLAN, strong: ["Route 7"] });
  is(
    "eight lines keep their names, as before",
    !!eight.g && !quietRows(read(eight.g)).size && /Route 3/.test(layout(eight.g!, 720, { words: true }).svg),
    eight.cant,
  );
  const lots = ask(await withFile("delays.csv", rows(41), TEXT), { ...PLAN, strong: ["Route 7"] });
  is("forty-one lines are too many for any", !lots.g && /40 at most/.test(lots.cant), lots.cant);
  /* The same from numbers typed out of the write-up. */
  const typed = `${TEXT}

| Route | April | May | June | July | August | September |
|---|---|---|---|---|---|---|
${Array.from({ length: 12 }, (_, k) => `| Route ${k + 1} | ${MONTHS.map((_, j) => late(k + 1, j)).join(" | ")} |`).join("\n")}`;
  const copied = ask(await wrote(typed), {
    ...PLAN,
    strong: ["Route 7"],
    file: undefined,
    across: MONTHS,
    rows: Array.from({ length: 12 }, (_, k): [string, ...string[]] => [`Route ${k + 1}`, ...MONTHS.map((_, j) => String(late(k + 1, j)))]),
  });
  is("the same from a table in the write-up", !!copied.g && quietRows(read(copied.g)).size === 11, copied.cant);
});
