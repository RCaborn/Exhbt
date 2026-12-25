import { test } from "@playwright/test";
import { layout, type Checked } from "../components/graphs/draw";
import { guess } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { TABLES } from "./fixtures/graphs/cases/agree/tables";
import { drawn, material } from "./fixtures/graphs/cases/forms-kit";
import * as E from "./fixtures/graphs/cases/zd-events";
import * as R from "./fixtures/graphs/cases/zd-ranked";
import { is } from "./graphs";

/** Words that could be read as a dot's name stand clear of it, a named case keeps its name, two events at nearly one date never lie on each other, and a list of short names fills a laptop's width. */
test("round10-phone", async () => {
  void formOf;
  const m = guess(1);
  type Word = { t: string; x: number; y: number; w: number; h: number };
  const words = (svg: string): Word[] =>
    [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((q) => {
      const n = (k: string) => Number(new RegExp(` ${k}="([^"]*)"`).exec(q[1]!)![1]),
        t = q[2]!.replace(/<[^>]+>/g, ""),
        size = n("font-size"),
        w = m(t, size, "r"),
        at = /text-anchor="(\w+)"/.exec(q[1]!)?.[1] ?? "start";
      return { t, x: at === "end" ? n("x") - w : at === "middle" ? n("x") - w / 2 : n("x"), y: n("y") - size, w, h: size * 1.2 };
    });

  /* how many are too far out, beside no dot */
  for (const [k, v] of Object.entries(TABLES)) {
    const g = drawn("agree", await material(`${k}.csv`, v.rows, v.report), { strong: [], ...v });
    if (!g) continue;
    for (const w of [340, 720]) {
      const L = layout(g, w, { id: "a" }),
        said = words(L.svg).filter((q) => /beyond/.test(q.t));
      for (const q of said) {
        const by = L.hits.x.filter(
          (x, i) => L.hits.y[i]! > q.y && L.hits.y[i]! < q.y + q.h && ((x > q.x + q.w && x < q.x + q.w + 12) || (x < q.x && x > q.x - 12)),
        ).length;
        is(`${k}, ${w} wide: "${q.t}" stands beside no dot`, by === 0, by);
      }
    }
  }
  /* the case the title is about has its name at every width */
  for (const [k, name] of [
    ["salt", "Weir 3"],
    ["lidar", "T107"],
  ] as const) {
    const v = TABLES[k]!,
      g = drawn("agree", await material(`${k}.csv`, v.rows, v.report), { ...v, strong: [name] });
    is(`${k}: drawn`, !!g);
    if (g)
      for (const w of [320, 340, 390, 520, 720]) {
        const L = layout(g, w, { id: "a" });
        is(
          `${k}, ${w} wide: ${name} is named`,
          words(L.svg).some((q) => q.t.includes(name)) || L.said.some((q: string) => q.includes(name)),
          words(L.svg)
            .map((q) => q.t)
            .join("|")
            .slice(0, 200),
        );
        is(
          `${k}, ${w} wide: the name is inside`,
          words(L.svg)
            .filter((q) => q.t.includes(name))
            .every((q) => q.x >= 0 && q.x + q.w <= w + 1),
        );
      }
  }
  /* events on two sides, nearly one date apart */
  for (const [k, f] of Object.entries(E) as [string, unknown][]) {
    if (typeof f !== "function") continue;
    let g: Checked | null = null;
    try {
      g = drawn("events", await material(...(f as typeof E.trams)()), { title: "What happened, and when", strong: [] });
    } catch {
      continue;
    }
    if (!g) continue;
    for (const w of [340, 720]) {
      const L = layout(g, w, { id: "e" }),
        P = L.hits.x.map((x, i) => [x, L.hits.y[i]!] as const);
      if (P.length > 40) continue;
      let near = Infinity;
      P.forEach((a, i) =>
        P.slice(i + 1).forEach((b) => {
          near = Math.min(near, Math.hypot(a[0] - b[0], a[1] - b[1]));
        }),
      );
      is(`events ${k}, ${w} wide: no dot lies on another`, near > 6.5, near);
    }
  }
  /* short names, a long picture */
  {
    const g = drawn("ranked", await material(...R.calls()), { title: "More than a third of calls were about hedgehogs", strong: ["Hedgehog"] })!,
      L = layout(g, 720, { id: "r" });
    is("short names: the picture reaches the right", words(L.svg).some((q) => q.x + q.w > 690) && /running total/.test(L.svg));
    is("short names: the lead's share is said once the total stands beside it", /39%/.test(L.svg));
    is("on a phone it is a list alone", !/running total/.test(layout(g, 340, { id: "r" }).svg));
  }
});
