import { test } from "@playwright/test";
import { layout, type Checked } from "../components/graphs/draw";
import { guess } from "../components/graphs/draw/text";
import { piled } from "../components/graphs/draw/roomy";
import { faults } from "./fixtures/graphs/cases/clear";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** Words have room: the check that reads a drawing's boxes finds what it should, and a tile without room is drawn larger or without words. */
test("words have room", async () => {
  const m = guess(1),
    t = (x: number, y: number, s: string, a = "start") => `<text class="gx-t" x="${x}" y="${y}" font-size="13" text-anchor="${a}">${s}</text>`,
    svg = (...q: string[]) => `<svg>${q.join("")}</svg>`;
  is("one on another", piled(svg(t(10, 40, "Rye bread"), t(30, 44, "Oat")), 300, 200, m));
  is("past the right edge", piled(svg(t(280, 40, "80 km")), 300, 200, m));
  is("a middle tick past the edge", piled(svg(t(295, 40, "600 s", "middle")), 300, 200, m));
  is("below the foot", piled(svg(t(10, 206, "Week")), 300, 200, m));
  is("side by side is clear", !piled(svg(t(10, 40, "Rye"), t(60, 40, "Oat")), 300, 200, m));
  is("under each other is clear", !piled(svg(t(10, 40, "Rye"), t(10, 56, "Oat")), 300, 200, m));
  is("flush with the edge is clear", !piled(svg(t(300, 40, "80 km", "end")), 300, 200, m));
  is("on the foot is clear", !piled(svg(t(10, 196, "Week")), 300, 200, m));

  /** Four shapes that crowd, in subjects of their own, at every size they are shown. */
  const D = Array.from({ length: 24 }, (_, i) => i),
    T: [string, Row[], string, string][] = [
      [
        "time",
        [["Hour", "Lift trips", "Coffee sold (cups)"], ...D.map((i): Row => [i, 200 + ((i * 97) % 310), 12 + ((i * 7) % 31)])],
        "Lift trips peak with the coffee",
        "Lift trips and coffee sold were counted by the hour.",
      ],
      [
        "cloud",
        [["Shelf height (cm)", "Books borrowed"], ...D.map((i): Row => [20 + i * 8, 90 - ((i * 13) % 60)])],
        "Books at eye level are borrowed most",
        "Shelf height and books borrowed.",
      ],
      [
        "core",
        [
          ["Depth (m)", "Salt (g/kg)", "Water temperature (\u00b0C)", "Oxygen (mg/L)"],
          ...D.map((i): Row => [i * 10, 30 + i * 0.3, 18 - i * 0.4, 9 - ((i * 3) % 8) * 0.4]),
        ],
        "Salt rises as the water cools",
        "Salt, water temperature and oxygen were read every ten metres.",
      ],
      [
        "names",
        [
          ["Allotment association", "Waiting list (people)"],
          ...D.slice(0, 14).map(
            (i): Row => [`${["Upper", "Lower", "Middle"][i % 3]} riverside plot holders ${"ABCDEFGHIJKLMN"[i]}`, 12 + ((i * 17) % 90)],
          ),
        ],
        "Waiting lists differ tenfold",
        "Fourteen associations gave the length of their list.",
      ],
    ];
  for (const [what, rows, title, say] of T) {
    const { paper } = await go({ title }, { say, csv: rows }),
      done = new Set<string>();
    for (const o of paper.offers ?? []) {
      if (done.has(o.form)) continue;
      done.add(o.form);
      const { g } = await go({ title, takes: o.form }, { say, csv: rows });
      if (g) clear(`${what}, ${o.form}`, g);
    }
    const plain = await go({ title, measure: String(rows[0]![1]), rows: rows.slice(1, 9).map((r) => [String(r[0]), r[1]!]) }, { say, csv: rows });
    if (plain.g) clear(`${what}, plain`, plain.g);
  }
  function clear(name: string, g: Checked) {
    for (const [w, height] of [[340], [520], [720], [300, 225], [560, 420]] as [number, number?][]) {
      const L = layout(g, w, height ? { height, id: "t" } : {}),
        b = /viewBox="0 0 (\S+) (\S+)"/.exec(L.svg)!,
        bad = faults({ ...L, width: Number(b[1]), height: Number(b[2]) });
      is(`${name} at ${w}${height ? " tile" : ""}`, !bad.length, bad.slice(0, 3).join(" ; "));
      if (height) is(`${name}: a tile keeps its size`, L.width === w && L.height === height && L.svg.includes(` width="${w}" height="${height}"`));
    }
  }
});
