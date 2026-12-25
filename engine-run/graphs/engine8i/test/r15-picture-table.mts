/** What comes out of a picture is a table like any other: its cells, its rings, and the words the reader is told about where it came from. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { end, is } from "./ok";
import { byCode } from "../check";
import { settle } from "../card";
import { figure } from "../draw/figure";
import { readAll } from "../read-all";
import { SOURCE_KINDS } from "../recipe";
import { toTable } from "../table";
import { measure } from "../picture/measure";
import { answerOf, load, type Truth } from "./r15-picture-kit";

const at = fileURLToPath(new URL("./r15-pictures/", import.meta.url)),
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
  const from = (f: { file?: string; part?: string }) =>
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
  is("with no file it is the report's", from({}) === "Read off a picture in the report.", from({}));
}
end();
