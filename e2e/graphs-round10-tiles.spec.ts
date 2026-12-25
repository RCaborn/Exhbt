import { test } from "@playwright/test";
import { layout, type Checked } from "../components/graphs/draw";
import { guess } from "../components/graphs/draw/text";
import { around } from "../lib/graphs/forms/kit";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

test("round10-tiles", async () => {
  const m = guess(1);
  /** The lowest and the furthest word, and the lowest mark. */
  function ends(L: ReturnType<typeof layout>) {
    let low = 0,
      right = 0;
    for (const t of L.svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
      const n = (k: string) => Number(new RegExp(` ${k}="([^"]*)"`).exec(t[1]!)![1]),
        a = /text-anchor="(\w+)"/.exec(t[1]!)?.[1] ?? "start",
        w = m(t[2]!, n("font-size"), "r");
      low = Math.max(low, n("y"));
      right = Math.max(right, a === "start" ? n("x") + w : a === "middle" ? n("x") + w / 2 : n("x"));
    }
    return { low, right, mark: Math.max(0, ...L.hits.y) };
  }
  const NAMES = [
      "Regular scheduled check",
      "The furthest bench from every window",
      "North field",
      "Second trial after the pump was moved indoors",
      "Mill Lane",
      "Evening visits to the lower garden",
      "Control",
    ],
    name = (i: number) => `${NAMES[i % NAMES.length]} ${i + 1}`;
  const base = (form: string, over: object, cols: object[], rows: number, strongs: string[]) =>
    ({
      recipe: {
        form,
        x: null,
        y: ["score"],
        by: "name",
        mark: null,
        title: "One stands out.",
        note: null,
        names: { score: "Score, points", rows: "places", measure: "Score, points" },
        facts: [],
        stated: [],
        strongs,
        ...over,
      },
      data: { rows, cols },
      dropped: [],
    }) as unknown as Checked;
  for (const n of [3, 6, 12, 26, 40])
    for (const at of [0, Math.floor(n / 2), n - 1]) {
      const levels = Array.from({ length: n }, (_, i) => name(i)),
        v = levels.map((_, i) => i),
        score = v.map((i) => 90 - i * 2),
        was = v.map((i) => 60 - i),
        hot = levels[at]!;
      const cols = [
        { name: "name", type: "group", dp: 0, levels, v },
        { name: "score", type: "number", dp: 0, v: score },
        { name: "was", type: "number", dp: 0, v: was },
      ];
      for (const [what, g] of [
        ["list", base("marks", { small: "names" }, cols, n, [hot])],
        [
          "pairs",
          base(
            "marks",
            { small: "pair", y: ["was", "score"], names: { was: "Before", score: "After", scale: "Score, points", rows: "places" } },
            cols,
            n,
            [hot],
          ),
        ],
      ] as const)
        for (const [w, h] of [
          [300, 225],
          [510, 340],
        ] as const) {
          const L = layout(g, w, { height: h, id: "t" }),
            e = ends(L),
            at1 = `${what} of ${n}, dark ${at + 1}, ${w} by ${h}`;
          is(`${at1}: inside`, e.low <= h && e.mark <= h && e.right <= w + 2, JSON.stringify(e));
          is(`${at1}: its height is the box's`, L.height === h);
          if (/ more/.test(L.svg)) {
            is(
              `${at1}: the finding is in what is left`,
              L.hits.shade.includes("strong") && L.svg.replace(/<[^>]+>/g, " ").includes(hot.split(" ")[0]!),
            );
            const left = Number(/and (\d+) more/.exec(L.svg)?.[1]),
              seen = new Set(L.hits.y.map((y) => Math.round(y))).size;
            is(`${at1}: the rest are counted`, left > 0 && left < n && seen >= 2, `${left}, ${seen}`);
          }
          is(`${at1}: twice the same`, layout(g, w, { height: h, id: "t" }).svg === L.svg);
        }
    }
  // A page is never cut short, and nor is a tile that has the room.
  {
    const levels = Array.from({ length: 26 }, (_, i) => name(i)),
      cols = [
        { name: "name", type: "group", dp: 0, levels, v: levels.map((_, i) => i) },
        { name: "score", type: "number", dp: 0, v: levels.map((_, i) => 90 - i) },
      ];
    is("a page has every row", layout(base("marks", { small: "names" }, cols, 26, [levels[3]!]), 340, { id: "t" }).hits.x.length === 26);
    is(
      "three rows are all there",
      !/ more/.test(
        layout(
          base(
            "marks",
            { small: "names" },
            [
              { ...cols[0]!, levels: levels.slice(0, 3), v: [0, 1, 2] },
              { ...cols[1]!, v: [9, 8, 7] },
            ],
            3,
            [levels[1]!],
          ),
          300,
          { height: 225, id: "t" },
        ).svg,
      ),
    );
  }
  is("a short run is whole", around(10, [3], 12).join() === "0,10");
  is("the finding is in the middle", around(24, [12], 8).join() === "9,8");
  is("at the end it stops at the end", around(24, [22, 23], 8).join() === "16,8");
  is("with nothing marked it is the start", around(24, [], 8).join() === "0,8");
  {
    const [a, n] = around(100, [2, 50, 98], 10);
    is(
      "spread too far, it is round one of them",
      [2, 50, 98].some((k) => k >= a && k < a + n),
    );
  }
});
