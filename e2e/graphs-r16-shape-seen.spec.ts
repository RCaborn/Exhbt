import { test } from "@playwright/test";
import { asTheirs } from "../lib/graphs/as-theirs";
import { layout } from "../components/graphs/draw";
import { painted } from "../lib/graphs/painted";
import { seenIn } from "../lib/graphs/seen";
import { keepsShape } from "../lib/graphs/shape";
import { is } from "./graphs";
import { shaped } from "./fixtures/graphs/cases/r16-shape-kit";
import "../lib/graphs/forms/all";

/**
 * The check reads the finished picture, not only what the drawing says of itself. Here the drawing's own record is left as it is and the picture is changed: a
 * bar cut, a name moved, a line taken out, a number altered. Every one of them is refused.
 */
test("the check reads the finished picture, not only what the drawing says of itself", async () => {
  const swap =
      (a: string, b: string) =>
      (s: string): string =>
        s.replace(`>${a}`, ">~~").replace(`>${b}`, `>${a}`).replace(">~~", `>${b}`),
    CHANGES: [what: string, of: string, how: (svg: string) => string][] = [
      [
        "bars cut to half their height",
        "a15-counts",
        (s) =>
          s.replace(/(d="M[\d.]+) ([\d.]+)(H[\d.]+)V503\.4(H[\d.]+)Z[^"]*"/g, (_, a, y, b, c) => `${a} ${(Number(y) + 503.4) / 2}${b}V503.4${c}Z"`),
      ],
      ["one bar painted away", "a15-counts", (s) => s.replace(/<path class="gx-l gx-fine gx-s-strong"[^>]*>/, "")],
      ["a number beside a bar altered", "a15-counts", (s) => s.replace(">146<", ">164<")],
      ["the names at two lines' ends changed over", "a13-dashed", swap("Measured", "Predicted")],
      ["every word taken out", "a13-dashed", (s) => s.replace(/<text[^>]*>[^<]*<\/text>/g, "")],
      ["the scale's numbers ten times as big", "a13-dashed", (s) => s.replace(/(gx-tk"[^>]*text-anchor="end">)(\d+)</g, "$1$20<")],
      ["one line taken out", "a13-dashed", (s) => s.replace(/<path class="gx-l gx-fine gx-s-soft"[^>]*>/, "")],
      ["a broken line drawn whole", "a13-dashed", (s) => s.replace(";stroke-dasharray:9 6", "")],
      ["a stray line drawn across", "a13-dashed", (s) => s.replace("</svg>", '<path class="gx-l gx-s-strong" d="M44 60L557 430"/></svg>')],
      [
        "a stray word written over the plot",
        "a13-dashed",
        (s) => s.replace("</svg>", '<text class="gx-t" x="200" y="200" font-size="15">Best result</text></svg>'),
      ],
      ["one corner of a line lifted", "a13-dashed", (s) => s.replace("L182.9 298", "L182.9 268")],
      ["a line that bends taken out", "x02-xl-smooth", (s) => s.replace(/<path class="gx-l gx-fine gx-s-soft"[^>]*>/, "")],
      ["all the dots taken out", "a21-groups", (s) => s.replace(/<g data-layer="(?:groups|finding|marks|others)">[\s\S]*?<\/g>/g, "")],
      ["the names in a key changed over", "a21-groups", swap("Setosa", "Versicolor")],
      ["two months changed over", "a05-minus-months", swap("Jan", "Dec")],
      ["a limit taken out", "a22-two-limits", (s) => s.replace(/<path class="gx-l gx-guide"[^>]*>/, "")],
      ["a limit moved", "a22-two-limits", (s) => s.replace("M28 140.2L658.7 140.2", "M28 190.2L658.7 190.2")],
      ["a box moved down", "v2-row-over", (s) => s.replace("M90.8 266.4H158.8V335.3H90.8Z", "M90.8 296.4H158.8V365.3H90.8Z")],
      ["a ring beside a box taken out", "v2-row-over", (s) => s.replace(/M124\.8 58\.1h\.01/g, "")],
      ["error bars taken out", "two-groups-err", (s) => s.replace(/<path class="gx-l gx-whisk[^>]*>/g, "")],
    ];
  for (const [what, of, how] of CHANGES) {
    const [table] = await shaped(of),
      q = asTheirs(table!);
    if ("cant" in q) {
      is(`${of} is drawn`, false, q.cant);
      continue;
    }
    const L = layout(q.g, 720, { id: "seen" }),
      svg = how(L.svg);
    is(`${of}: the test still changes the picture (${what})`, svg !== L.svg);
    is(`${of}: the picture as it is passes`, !keepsShape(table!, L).length, ...keepsShape(table!, L));
    is(`${what} is refused`, keepsShape(table!, { ...L, svg }).length > 0);
  }

  /* A drawing that doesn't write down what it draws can't be held against anything, so it is never passed. */
  {
    const [table] = await shaped("a13-dashed"),
      q = asTheirs(table!);
    if ("g" in q) {
      const L = layout(q.g, 720, { id: "seen" }),
        { shown: _, ...scene } = L.scene;
      is("a drawing with no record of what it drew is refused", keepsShape(table!, { ...L, scene: scene as typeof L.scene }).length > 0);
    }
  }

  /* Lines that cross can be told apart at every size: each has its own shade, its own dashes or its own signs, and the key shows the same. */
  for (const of of ["b12-walks", "x02-xl-smooth", "521-report", "v1-rings-over"]) {
    const [table] = await shaped(of),
      q = asTheirs(table!);
    if ("cant" in q) {
      is(`${of} is drawn`, false, q.cant);
      continue;
    }
    for (const w of [720, 340, 280]) {
      const L = layout(q.g, w, { id: "seen" }),
        seen = seenIn(L.scene.shown!, L.svg),
        looks = seen.sets.map((s) => JSON.stringify([s.line, s.look]));
      is(`${of} at ${w}: no two lines look the same`, new Set(looks).size === looks.length, looks.length - new Set(looks).size);
      is(`${of} at ${w}: every line has its name on the picture`, new Set(seen.named.map((n) => n.set)).size === looks.length, seen.named.length);
    }
    // The same drawing with every line in one look.
    const L = layout(q.g, 720, { id: "seen" }),
      one = L.svg
        .replace(/;stroke-dasharray:[^;"]+/g, "")
        .replace(/gx-s-(?:soft|strong|quiet|ink|deep|pale)/g, "gx-s-soft")
        .replace(/<(?:path|use) class="gx-m[^>]*>/g, "");
    is(`${of}: crossing lines of one look are refused`, keepsShape(table!, { ...L, svg: one }).length > 0);
  }

  /* Whole numbers are written whole, and a number in its own words is one the picture's readings can stand behind. */
  for (const [of, ok] of [
    ["a15-counts", /^\d+$/],
    ["x01-xl-minus", /^[\u2212-]?\d+$/],
  ] as const) {
    const [table] = await shaped(of),
      q = asTheirs(table!),
      printed = "g" in q ? (layout(q.g, 720, { id: "seen" }).scene.shown!.printed ?? []) : [];
    is(
      `${of}: counts are written as whole numbers`,
      printed.length > 4 && printed.every((p) => ok.test(p.text.replace(/[\u00a3k,\s]/g, ""))),
      ...printed.map((p) => p.text),
    );
  }

  /* Every word on a redraw is the student's own: the names of the scales, of the sets and of the steps, and numbers. */
  {
    const [table] = await shaped("a21-groups"),
      q = asTheirs(table!);
    if ("g" in q) {
      const own = ["Setosa", "Versicolor", "Virginica", "Sepal length (cm)", "Sepal width (cm)"],
        extra = painted(layout(q.g, 720, { id: "seen" }).svg)
          .words.map((w) => w.text)
          .filter((t) => !own.some((o) => t.startsWith(o)) && !/^[\d.\u2212-]+$/.test(t));
      is("no word on it that they didn't write", !extra.length, ...extra);
    }
  }
});
