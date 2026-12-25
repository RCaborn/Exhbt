import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { is } from "./graphs";
import { PICTURED } from "./fixtures/graphs/cases/where";
import { byCode } from "../lib/graphs/check";
import { settle } from "../lib/graphs/card";
import { figure } from "../components/graphs/draw/figure";
import { offersOf } from "../lib/graphs/offers";
import { readAll } from "../lib/graphs/read-all";
import { SOURCE_KINDS } from "../lib/graphs/recipe";
import { toTable } from "../lib/graphs/table";
import { measure } from "../lib/graphs/picture/measure";
import { answerOf, load, type Truth } from "./fixtures/graphs/cases/r15-picture-kit";

/** What comes out of a picture is a table like any other: its cells, its rings, and the words the reader is told about where it came from. */
test("what comes out of a picture is a table like any other", async () => {
  const at = `${PICTURED}/`,
    read = async (name: string, file: string) => {
      const t = JSON.parse(readFileSync(`${at}${name}.json`, "utf8")) as Truth & { saved: string };
      return { t, g: measure(await load(`${at}${name}.${t.saved === "png" ? "png" : "jpg"}`), answerOf(t), file) };
    };
  is("a picture is a source of its own", SOURCE_KINDS.includes("picture"));

  const { t, g } = await read("three", "report.docx"),
    raw = g.table!;
  is(
    "the table says it came off a picture",
    raw.from.kind === "picture" && raw.from.file === "report.docx" && raw.confirm === true,
    JSON.stringify(raw.from),
  );
  is("its headings are the axes' own", raw.head.join("|") === "Week|Shoot height (mm)|Set", raw.head.join("|"));
  is("it has a row for every mark", raw.rows.length === t.marks.length, raw.rows.length);
  is(
    "its cells are plain numbers",
    raw.rows.every((r) => /^\d+(\.\d+)?$/.test(r[0]!) && /^\d+(\.\d+)?$/.test(r[1]!)),
    JSON.stringify(raw.rows[0]),
  );
  is(
    "every ring stands within a pixel of its mark",
    raw.rings!.marks.every((m) => t.marks.some((q) => Math.hypot(q.px - m.x * 500, q.py - m.y * 360) < 1.5)),
    JSON.stringify(raw.rings!.marks[0]),
  );
  is("how fine a reading is, is said", raw.rings!.fine.y! > 0 && raw.rings!.fine.y! < 0.5, raw.rings!.fine.y);

  const errs = (await read("black", "report.docx")).g.table!;
  is(
    "error bars have a column, tied to the one they stand on",
    errs.head[2] === "Absorbance ±" && errs.errors?.[2] === "Absorbance",
    JSON.stringify([errs.head, errs.errors]),
  );
  is(
    "half an error bar is read to the axis's own fineness",
    errs.rows.every((r, k) => Math.abs(Number(r[2]) - [0.03, 0.05, 0.04, 0.06, 0.05][k]!) < 0.006) ||
      errs.rows.every((r, k) => Math.abs(Number(r[2]) - [0.05, 0.06, 0.04, 0.05, 0.03][k]!) < 0.006),
    JSON.stringify(errs.rows),
  );

  /* A box plot, drawn here so that it needs no picture beside the test: two boxes on a white page, 8 pixels to the unit. */
  {
    const [w, h] = [320, 300],
      data = new Uint8Array(w * h * 4).fill(255),
      ink = (l: number, t: number, r: number, b: number, c: number) => {
        for (let y = t; y < b; y++) for (let x = l; x < r; x++) data.fill(c, (y * w + x) * 4, (y * w + x) * 4 + 3);
      },
      up = (v: number) => 260 - v * 8;
    ink(50, 20, 51, 261, 0);
    ink(50, 260, 311, 261, 0);
    for (let v = 0; v <= 30; v += 10) ink(44, up(v), 51, up(v) + 1, 0);
    const sets = [
      ["Old rota", 115, [6, 10, 14, 19, 25]],
      ["New rota", 235, [3, 6, 8, 12, 17]],
    ] as const;
    for (const [, x, [lo, q1, mid, q3, hi]] of sets) {
      ink(x, up(hi), x + 1, up(lo), 0);
      ink(x - 15, up(hi), x + 16, up(hi) + 1, 0);
      ink(x - 15, up(lo), x + 16, up(lo) + 1, 0);
      ink(x - 30, up(q3), x + 31, up(q1) + 1, 0);
      ink(x - 29, up(q3) + 1, x + 30, up(q1), 200);
      ink(x - 30, up(mid) - 1, x + 31, up(mid) + 2, 0);
    }
    const box = measure(
        { width: w, height: h, data },
        {
          kind: "box plot",
          photo: false,
          cut: false,
          secondScale: false,
          title: "",
          bottom: { type: "names", title: "Rota", ticks: sets.map(([says, at]) => ({ says, at })) },
          side: { type: "numbers", title: "Wait (min)", ticks: [0, 10, 20, 30].map((v) => ({ says: String(v), at: up(v) })) },
          sets: [{ name: "", colour: "grey", drawn: "boxes", keyX: null, keyY: null }],
          marks: [],
          boxes: sets.map(([at, , [low, lowerQuarter, middle, upperQuarter, high]]) => ({ at, low, lowerQuarter, middle, upperQuarter, high })),
          errorBars: "",
        },
        "report.docx",
      ),
      b = box.table;
    is(
      "the five numbers of every box are read",
      !!b && sets.every(([, , v], k) => v.every((q, i) => Math.abs(Number(b.rows[k]![i + 1]) - q) <= 0.13)),
      `${box.why.join()} ${JSON.stringify(b?.rows)}`,
    );
    is("they go by the words the engine knows a box by", b?.head[2] === "Wait lower quartile (min)", b?.head.join("|"));
    const read = await readAll([
      { name: "waits.csv", bytes: new TextEncoder().encode([b?.head ?? [], ...(b?.rows ?? [])].map((r) => r.join(",")).join("\n")) },
    ]);
    is(
      "so a box plot is offered as boxes again",
      offersOf(read).some((o) => o.form === "boxes"),
      JSON.stringify(offersOf(read).map((o) => o.form)),
    );
  }

  /* From the table to a finished graph. */
  const taken = toTable(raw, "T1", []);
  is(
    "the engine takes the table",
    taken?.confirm === true && taken.cols.filter((c) => c.num).length >= 2,
    JSON.stringify(taken?.cols.map((c) => [c.name, c.type])),
  );
  // Nothing hands a picture to readAll yet, so the same cells go in as a file and are given the picture's own source.
  const stock = (await read("below", "report.docx")).g.table!;
  const m = await readAll(
    (
      [
        ["report.md", "I weighed the stock at the end of each month. The change in stock was highest in Jun, at 7.3 t."],
        ["stock.csv", [stock.head, ...stock.rows].map((r) => r.join(",")).join("\n")],
      ] as const
    ).map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) })),
  );
  for (const q of m.tables) [q.from, q.confirm] = [stock.from, true];
  is("the engine has views of it to draw", settle(m).views.length > 0);
  const got = byCode(settle(m));
  is("code alone draws it", !!got.graph, got.origin);
  is(
    "the student is asked whether the numbers match",
    got.questions.includes("These numbers were read off the picture of your graph. Do they match it?"),
    JSON.stringify(got.questions),
  );
  const said = got.graph ? figure(got.graph, [720]).html : "";
  is("the graph says it was read off a picture in the report", said.includes("Read off a picture in report.docx."), /Read [^<]*/.exec(said)?.[0]);
  if (got.graph) {
    const from = (f: { file: string; part?: string }) =>
      /Read off [^<]*/.exec(figure({ ...got.graph!, recipe: { ...got.graph!.recipe, from: { kind: "picture", ...f } } }, [720]).html)?.[0];
    is(
      "with its place, when it has one",
      from({ file: "report.docx", part: "figure 2" }) === "Read off a picture in report.docx, figure 2.",
      from({ file: "report.docx", part: "figure 2" }),
    );
    is(
      "a picture that is its own file goes by its name",
      from({ file: "stock.png" }) === "Read off the picture stock.png.",
      from({ file: "stock.png" }),
    );
    is("with no file it is the report's", from({ file: "" }) === "Read off a picture in the report.", from({ file: "" }));
  }
});
