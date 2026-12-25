import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { formOf } from "../lib/graphs/forms/all";
import { offersOf } from "../lib/graphs/offers";
import { readAll } from "../lib/graphs/read-all";
import { withRecasts } from "../lib/graphs/recast";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { type Files } from "./fixtures/graphs/cases/r12-d-kit";

/** A strip of 69 readings shows 69 dots, ties and all, and a curve of two files shows every reading where several agree. */
test("a strip of 69 readings shows 69 dots, ties and all, and a curve of two files shows every reading where several agree", async () => {
  type Rows = (string | number)[][];
  const graph = async (files: Files, title: string) => {
    const m = await readAll(files),
      o = offersOf(m)[0]!;
    if (!o) throw new Error(m.tables.map((t) => `${t.n} ${t.cols.map((c) => `${c.name}:${c.type}`)}`).join(" | "));
    const q = formOf(o.form)!.fromFile(o, { strong: [], title }, withRecasts(m));
    if (!("g" in q)) throw new Error(q.miss);
    return q.g;
  };
  /** How many places dots stand at, a pixel apart or more. */
  const places = (g: Parameters<typeof layout>[0], w: number): number => {
    const h = layout(g, w).hits!,
      P: [number, number][] = [];
    h.x.forEach((x, i) => {
      if (!P.some(([a, b]) => Math.hypot(a - x, b - h.y[i]!) < 1)) P.push([x, h.y[i]!]);
    });
    return P.length;
  };
  const wob = (i: number) => Math.sin(i * 12.9898),
    avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  {
    // 69 marks out of ten, only whole ones: most of them tie.
    const each = [23, 23, 23],
      names = ["Clay", "Chalk", "Peat"],
      v = names.map((_, k) => Array.from({ length: each[k]! }, (_, i) => Math.round(4 + k * 1.5 + wob(i + k * 40) * 1.6))),
      long: Rows = [
        ["Soil", "Pot 1", "Pot 2", "Pot 3", "Pot 4", "Pot 5", "Pot 6", "Pot 7", "Pot 8", "Pot 9", "Pot 10", "Pot 11", "Pot 12"],
        ...names.map((n, k) => [n, ...v[k]!.slice(0, 12)]),
      ],
      words = `# Soils\n\nI scored every pot out of ten. Clay averaged ${avg(v[0]!.slice(0, 12)).toFixed(2)}, chalk ${avg(v[1]!.slice(0, 12)).toFixed(2)} and peat ${avg(v[2]!.slice(0, 12)).toFixed(2)}.`;
    const g = await graph([csv("pots.csv", long), file("report.md", words)], "Peat scored the highest");
    for (const w of [340, 720]) is(`36 tied scores are 36 dots at ${w}`, places(g, w) === 36, `${places(g, w)}`);
    // The same graph with 69 of them.
    const n = 69,
      all = v.flat(),
      by = names.flatMap((_, k) => Array.from({ length: 23 }, () => k)),
      big = { ...g, data: { ...g.data!, rows: n, cols: g.data!.cols.map((c) => (c.name === "name" ? { ...c, v: by } : { ...c, v: all })) } };
    for (const w of [340, 720]) is(`69 readings are 69 dots at ${w}`, places(big, w) === 69, `${places(big, w)}`);
    const one = {
      ...big,
      data: { ...big.data, cols: big.data.cols.map((c) => (c.name === "name" ? c : { ...c, v: all.map((_, i) => 5 + (i % 3 ? 0 : 1)) })) },
    };
    for (const w of [340, 720]) is(`69 readings with two values among them are 69 dots at ${w}`, places(one, w) === 69, `${places(one, w)}`);
  }
  {
    const X = [100, 200, 400, 800, 1600],
      make = (by: number): Rows =>
        [["Tone (Hz)", "Ear 1", "Ear 2", "Ear 3"], ...X.map((x, i) => [x, 20 - i + by, 20 - i + by, 20 - i + by + (i % 2)])].map((r, i) =>
          i ? r : ["Tone (Hz)", "Reading 1", "Reading 2", "Reading 3"],
        ),
      g = await graph(
        [
          csv("hearing_before.csv", make(0)),
          csv("hearing_after.csv", make(4)),
          file(
            "report.md",
            "# Hearing\n\nI read the quietest tone three times before a loud concert and after it. At 200 Hz the average was 19.3 dB before and 23.3 dB after, and at 800 Hz 17.3 dB before and 21.3 dB after.",
          ),
        ],
        "Quiet tones were harder to hear after the concert",
      );
    for (const w of [340, 720]) is(`30 readings of two files are 30 dots at ${w}`, places(g, w) === 30, `${places(g, w)}`);
  }
});
