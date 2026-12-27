import { test } from "@playwright/test";
import { is as check } from "./graphs";
import { askAgain, graphOf, planOf } from "../lib/graphs/graph5";
import { figure } from "../components/graphs/draw/figure";
import { ownEnds } from "../components/graphs/draw/scale";
import { fill } from "../components/graphs/draw/text";
import { textTables } from "../lib/graphs/text-tables";

/** What the first fair test on twelve unseen projects (81 to 92) showed to be wrong, each as a rule. */
test("twelve unseen projects' faults, held for good", async () => {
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
  const words = (g: NonNullable<ReturnType<typeof graphOf>["plain"]>) =>
    figure(g, [720])
      .html.replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ");

  /* ---------------- a count and its share in brackets are one cell ---------------- */
  {
    const at = (s: string) => textTables(s, "r.md").tables[0];
    const a = at(
      "Table 1. Answers by kind of request (row % in brackets)\nKind of request Accepted Part accepted Rejected No clear answer Total\nLobbying others 14 (82.4) 2 (11.8) 0 (0.0) 1 (5.9) 17\nInformation 30 (73.2) 7 (17.1) 1 (2.4) 3 (7.3) 41\nNew spending 6 (15.8) 9 (23.7) 17 (44.7) 6 (15.8) 38\n",
    );
    is(
      "counts with shares in brackets are a table",
      a?.rows.length === 3 &&
        a.head.join("|") === "Kind of request|Accepted|Part accepted|Rejected|No clear answer|Total" &&
        a.rows[0]![1] === "14 (82.4)" &&
        a.rows[2]![5] === "38",
      a,
    );
    const b = at("Dose Calm Alert\nLow 4.97 (1.50) 5.09 (1.27)\nMiddle 5.10 (1.31) 4.88 (1.02)\nHigh 5.72 (0.99) 4.01 (1.44)\n");
    is("means with spreads in brackets are a table", b?.rows[2]?.join("|") === "High|5.72 (0.99)|4.01 (1.44)", b);
    const c = at(
      "Mix Seven days Twenty-eight days\nPlain 21.3 \u00b1 0.4 32.0 \u00b1 0.9\nAsh 17.9 \u00b1 0.6 33.4 \u00b1 0.7\nSlag 15.2 \u00b1 0.5 34.8 \u00b1 1.1\n",
    );
    is("a number and its plus or minus are one cell", c?.rows[1]?.join("|") === "Ash|17.9 \u00b1 0.6|33.4 \u00b1 0.7", c);
    const d = at("Line Budget Spent Left\nRent 1,200 1,300 (100)\nFood 400 350 50\nTravel 90 120 (30)\n");
    is("a loss in brackets stays a cell of its own", d?.rows[0]?.join("|") === "Rent|1,200|1,300|(100)" && d.rows[1]?.length === 4, d);
    const e = at("Counts by week\nWeek 1 12 14\nWeek 2 13 15\nWeek 3 11 19\n");
    is("a number in the name stays with the name", e?.rows.map((r) => r.join("|")).join(" ") === "Week 1|12|14 Week 2|13|15 Week 3|11|19", e);
    is("a sentence is no table", !at("We asked 41 (73.2) people about it.\nThey said it was 30 (12) to one.\nIt was fine.\n"));
    const long = Array.from({ length: 6000 }, (_, i) => `the bus that came in from the far end of town ${i} (${i % 9})`).join("\n"),
      t0 = performance.now();
    textTables(long, "r.md");
    is("a long file of near misses is read quickly", performance.now() - t0 < 4000, performance.now() - t0);
  }

  /* ---------------- a rating is drawn on the whole of its scale ---------------- */
  {
    const e = (s: string, v: number[]) => ownEnds(s, v)?.join("-") ?? "";
    is("1 to 7", e("Mean importance rating, 1 to 7 scale", [4.97, 5.09]) === "1-7");
    is("in brackets", e("Tiredness (1-10)", [3, 7]) === "1-10");
    is("out of 10", e("Mark, out of 10", [6.5, 8]) === "0-10");
    is("over 20", e("Quiz score (/20)", [11, 14]) === "0-20");
    is("weeks aren't a scale", e("Mean sales, weeks 1 to 7", [2, 3]) === "");
    is("ages aren't", e("Score of children aged 1 to 10", [2, 3]) === "");
    is("a number off the scale", e("Rating, 1 to 5", [4, 6]) === "");
    is("a count out of a group isn't", e("Pupils out of 28 who wrote", [3, 4]) === "");
    is("a range of doses isn't", e("Growth at 0 to 100 mg", [3, 4]) === "");
    const { paper } = await planOf([
      file(
        "r.md",
        "Forty people rated the poster. The mean rating on a 1 to 7 scale was 4.97 with the light board and 5.09 with the heavy board. There was no difference.",
      ),
    ]);
    const g = graphOf(paper.m, paper, {
      ...base,
      kind: "dots",
      measure: "Mean rating, 1 to 7 scale",
      across: [],
      rows: [
        { name: "Light board", values: ["4.97"] },
        { name: "Heavy board", values: ["5.09"] },
      ],
      title: "The heavy board made no difference to the rating",
    }).plain;
    is("both ends of the scale are printed", !!g && / 1 .* 7 /.test(words(g)) && !/starts above/.test(words(g)), g && words(g));
  }

  /* ---------------- a fall from 362 to 85 stands on a plain scale ---------------- */
  {
    const { paper } = await planOf([
        file(
          "r.md",
          "| Month | All | Mothers |\n|---|---|---|\n| Sept | 362 | 54 |\n| Oct | 229 | 19 |\n| Nov | 182 | 9 |\n| Dec | 126 | 6 |\n| Jan | 85 | 2 |\n\nThe number of evacuees fell from 362 to 85.",
        ),
      ]),
      ask = (strong: string[]) =>
        graphOf(paper.m, paper, {
          ...base,
          kind: "lines",
          measure: "Evacuees",
          across: ["Sept", "Oct", "Nov", "Dec", "Jan"],
          rows: [
            { name: "All", values: ["362", "229", "182", "126", "85"] },
            { name: "Mothers", values: ["54", "19", "9", "6", "2"] },
          ],
          strong,
          title: "All evacuees fell from 362 to 85",
        }).plain;
    const g = ask(["All"]);
    is("small groups under a large one don't bring a times-ten scale", !!g && !/grid line is 10 times/.test(words(g)), g && words(g));
    const { paper: q } = await planOf([
        file("r.md", "| Hour | Cells |\n|---|---|\n| 0 | 20 |\n| 1 | 160 |\n| 2 | 1,300 |\n| 3 | 10,200 |\n\nThe cells grew from 20 to 10,200."),
      ]),
      up = graphOf(q.m, q, {
        ...base,
        kind: "lines",
        measure: "Cells",
        across: ["0", "1", "2", "3"],
        acrossName: "Hour",
        rows: [{ name: "Cells", values: ["20", "160", "1,300", "10,200"] }],
        title: "Cells grew from 20 to 10,200 in three hours",
      }).plain;
    is("a line that climbs five hundred times keeps one", !!up && /grid line is 10 times/.test(words(up)), up && words(up));
  }

  /* ---------------- the row the finding is about is picked out, whatever became of the title ---------------- */
  {
    const text =
        "| Ground | Time (s) |\n|---|---|\n| Path | 788 |\n| Grass | 144 |\n| Bracken | 92 |\n\nWater took 788 s on the path and 92 s under the bracken.",
      { paper } = await planOf([file("r.md", text)]),
      g = graphOf(paper.m, paper, {
        ...base,
        kind: "dots",
        measure: "Time for water to soak in, s",
        across: [],
        rows: [
          { name: "Path", values: ["788"] },
          { name: "Grass", values: ["144"] },
          { name: "Bracken", values: ["92"] },
        ],
        strong: ["Path"],
        title: "Bracken was the slowest of all",
      }).plain;
    is("a refused title leaves its row picked out", g?.recipe.origin === "code" && g.recipe.strong === "Path", g?.recipe);
    const more =
      askAgain(
        {
          ...base,
          kind: "dots",
          measure: "Time for water to soak in, s",
          across: [],
          rows: [
            { name: "Path", values: ["788"] },
            { name: "Grass", values: ["144"] },
            { name: "Bracken", values: ["92"] },
          ],
          strong: ["Path"],
          title: "Bracken stayed over the 100 s limit",
        },
        paper,
      ) ?? "";
    is("no covered-over names reach the model", !/[\u2460-\u2473]/.test(more), more);
  }

  /* ---------------- a graph of shares is named in the measure's own words ---------------- */
  {
    const { paper } = await planOf([
        file("r.md", "Under hands up 11 of 28 pupils gave no answer in six lessons. Under name sticks 1 of 28 pupils gave no answer."),
      ]),
      ask = (measure: string, across: [string, string]) => {
        const g = graphOf(paper.m, paper, {
          ...base,
          kind: "shares",
          measure,
          across,
          rows: [
            { name: "Hands up", values: ["11", "28"] },
            { name: "Name sticks", values: ["1", "28"] },
          ],
          title: "Hands up left 11 of 28 silent; name sticks left one",
        }).plain;
        return g ? words(g) : "";
      };
    is(
      "whom and what, as the measure says it",
      /Pupils who gave no answer in six lessons/.test(ask("Pupils who gave no answer in six lessons, out of 28 pupils", ["No answer", "Pupils"])),
      ask("Pupils who gave no answer in six lessons, out of 28 pupils", ["No answer", "Pupils"]),
    );
    is(
      "two names side by side where it doesn't",
      /No answer, out of all pupils/.test(ask("No answer", ["No answer", "Pupils"])),
      ask("No answer", ["No answer", "Pupils"]),
    );
  }

  /* ---------------- code's own graph is of what was found, or there is none ---------------- */
  {
    const rows = Array.from({ length: 40 }, (_, i) => `${i + 1},${3 + (i % 3)},${(20 + ((i * 7) % 30)).toFixed(2)}`).join("\n"),
      { paper } = await planOf([
        file("orders.csv", `Order,Items,Basket (\u00a3)\n${rows}`),
        file("r.md", "Most orders had 4 items. The offer cost about \u00a3212 net, because the postage outweighed the extra spend."),
      ]);
    const off = graphOf(paper.m, paper, {
      ...base,
      kind: "shares",
      finding: "The offer cost about \u00a3212 net, because the postage outweighed the extra spend.",
      measure: "Net cost of the offer",
      across: ["a", "b"],
      rows: [],
      title: "Free delivery cost more than it earned",
    });
    is(
      "nothing is drawn of something else",
      (!off.plain && !off.every) || (off.every ?? off.plain)!.recipe.y.every((y) => /Basket/.test(y)),
      (off.every ?? off.plain)?.recipe && fill((off.every ?? off.plain)!.recipe.title, (off.every ?? off.plain)!.recipe),
    );
  }
});
