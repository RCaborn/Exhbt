import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { is as check } from "./graphs";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { cast, turnedRound, type Named, widest } from "../lib/graphs/forms/curve/naming";
import { layout } from "../components/graphs/draw";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { drawn } from "./fixtures/graphs/cases/forms-kit";

/**
 * Curves a title holds against each other: the first is dark, the other the lighter green, the rest grey, and each is named where the two stand apart. And the step
 * along the bottom that a best, or two numbers of the title, are about. Every project here is made up for this file.
 */
test("curves a title holds against each other", async () => {
  const is = (what: string, good: boolean, got?: unknown) =>
    check(what, good, got === undefined ? "" : (JSON.stringify(got) ?? String(got)).slice(0, 700));
  const none = { table: "", form: "", x: "", y: [], by: "", groups: [], mark: "" };
  const answer = (a: any) => ({
    kind: "picture",
    finding: "",
    rowIs: "reading",
    rowsAre: "readings",
    across: [],
    acrossName: "",
    rows: [],
    strong: [],
    limit: { value: "", name: "", on: "" },
    note: { text: "", on: "", at: "" },
    tested: "",
    file: none,
    ...a,
  });
  const line = (k: number, name: string, ys: number[]): Named => ({ k, name, at: ys.map((y, i) => ({ x: i * 10, y })) });

  /* ---- which is dark ---- */
  {
    const C = [line(0, "Oak", [1, 5, 9, 6]), line(1, "Pine", [1, 7, 12, 5]), line(2, "Ash", [1, 3, 4, 7])],
      of = (t: string, hot: number[], L = C) => {
        const q = cast(t, L, hot);
        return q && `${q.first}>${q.second}`;
      };
    is("than", of("Pine burned hotter than oak", [0, 1]) === "1>0");
    is("beat", of("Oak beat ash for the first hour", [0, 2]) === "0>2");
    is("unlike", of("Ash burned slowly, unlike pine", [1, 2]) === "2>1");
    is("while", of("Pine flared up while ash glowed", [2, 1]) === "1>2");
    const D = [line(0, "Shop brand", [2, 8, 9, 9.5]), line(1, "Mix A", [2, 7.6, 8.9, 9.4]), line(2, "Mix B", [1, 3, 5, 7])];
    is(
      "only one came out like the one named",
      of("Only the mix with more yeast rose like the shop brand", [1, 2], D) === "1>0",
      of("Only the mix with more yeast rose like the shop brand", [1, 2], D),
    );
    // Near misses.
    is("two together", of("Oak and pine burned hottest", [0, 1]) === null);
    is("both against a third", of("Oak and pine both beat ash", [0, 1]) === null);
    is("one picked out", of("Pine burned hotter than the rest", [1]) === null);
    is("two curves have a rule of their own", of("Pine burned hotter than oak", [0, 1], C.slice(0, 2)) === null);
    is("nobody named", of("Hardwoods burned longer than softwoods", [0, 1]) === null, of("Hardwoods burned longer than softwoods", [0, 1]));
  }
  /* ---- when names at the far end mislead ---- */
  {
    const a = line(0, "a", [1, 6, 9, 5]),
      far = (ys: number[]) => turnedRound(a, line(1, "b", ys), 0.5);
    is("the two have changed places", far([1, 3, 5, 6]));
    is("they lie on each other there", far([1, 3, 5, 4.8]));
    is("changed places the other way", far([1, 8, 13, 3]));
    is("met at the end", far([1, 9, 12, 5]));
    is("the widest gap is at the peak", widest(a, line(1, "b", [1, 3, 5, 6])) === 20);
    is("still in their order", !far([1, 3, 5, 2]));
    is("in their order above", !far([1, 9, 13, 8]));
    is("widest at the end itself", !far([1, 6, 8.9, 1]));
    is("the same all along", !far([1, 6, 9, 5]));
  }

  /* ---- on a page ---- */
  const XS = Array.from({ length: 19 }, (_, i) => i * 5),
    /** A rise to `top` at `peak` minutes and a slow fall to `last`. */
    rise = (from: number, top: number, peak: number, last: number) =>
      XS.map((x) => (x <= peak ? from + (top - from) * Math.sin(((x / peak) * Math.PI) / 2) : top + ((last - top) * (x - peak)) / (90 - peak))),
    page = async (what: string, names: string[], of: number[][], told: { title: string; strong: string[]; measure: string }) => {
      const rows = names.flatMap((n, k) =>
          Array.from({ length: 6 }, (_, p) => of[k]!.map((v, j) => [n, XS[j]!, Number((v + ((p * 3 + j * 2) % 5) * 0.2 - 0.4).toFixed(1))])).flat(),
        ),
        m = await readAll([
          csv("runs.csv", [["Sort", "Time (min)", told.measure], ...rows]),
          file("report.md", `# ${what}\n\nEach was read at 0 to 90 minutes, six goes each. ${told.measure} was read every time.\n`),
        ]),
        g = drawn("curve", m, told);
      if (!g) return is(`${what}: drawn as curves`, false);
      for (const w of [340, 720]) {
        const svg = layout(g, w).svg,
          shades = [...svg.matchAll(/gx-run gx-s-(strong|soft|quiet)/g)].map((q) => q[1]!),
          t = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]!.replace(/<[^>]+>/g, "").toLowerCase());
        is(
          `${what}, ${w}: one dark, one lighter, the rest grey`,
          ["strong", "soft", "quiet"].every((q) => shades.includes(q)),
          shades,
        );
        is(
          `${what}, ${w}: every line has its name once`,
          names.every((n) => t.filter((q) => q === n.toLowerCase()).length === 1),
          t,
        );
      }
    };
  await page("Drinks", ["Tea", "Cola", "Water"], [rise(60, 72, 30, 62), rise(60, 78, 30, 59), rise(60, 61, 45, 60)], {
    title: "Cola pushed the pulse higher than tea did",
    strong: ["Tea", "Cola"],
    measure: "Pulse (bpm)",
  });
  await page("Kilns", ["Brick", "Steel", "Clay"], [rise(20, 62, 60, 55), rise(20, 71, 35, 41), rise(20, 45, 85, 45)], {
    title: "Steel heated faster than brick",
    strong: ["Brick", "Steel"],
    measure: "Heat, degrees",
  });
  /* ---- the best step, and both ends of a fall ---- */
  const cloud = async (files: any[], a: any) => {
    const { paper } = await planOf(files);
    {
      const d = graphOf(paper.m, paper, answer({ ...a, file: { ...none, table: "T1", form: "cloud", ...a.at } })),
        g = [d.every, d.plain].find((q) => q?.recipe.form === "cloud");
      if (g) return g;
    }
    return null;
  };
  {
    const at = [2, 4, 6, 8, 10],
      grip = [
        [5.1, 5.4, 5.6],
        [7.0, 7.3, 7.1],
        [8.6, 8.9, 9.1],
        [7.6, 7.9, 8.0],
        [6.2, 6.0, 6.4],
      ],
      files = [
        file("grip.csv", `Tread depth (mm),Grip (N)\n${at.flatMap((x, i) => grip[i]!.map((v) => `${x},${v}`)).join("\n")}\n`),
        file(
          "report.md",
          "# Tyre tread\n\nGrip was highest at 6 mm, with a mean of 8.9 N, above 4 mm (7.1 N) and 8 mm (7.8 N). At 4 mm the mean was 7.1 N and we checked 4 mm twice.\n",
        ),
      ],
      g = await cloud(files, {
        measure: "Grip, N",
        at: { x: "Tread depth (mm)", y: ["Grip (N)"] },
        title: "Best grip came at the middle tread depth",
        finding: "Grip was highest at 6 mm (8.9 N), above 4 mm (7.1 N) and 8 mm (7.8 N).",
      }),
      f = g?.recipe.facts.find((q) => q.id === g.recipe.mark);
    is("the best is at 6 mm", f?.where === "Tread depth (mm) = 6", [g?.recipe.title, f?.where, f?.text]);
    const h = await cloud(files, {
      measure: "Grip, N",
      at: { x: "Tread depth (mm)", y: ["Grip (N)"] },
      title: "A tread of 4 mm gripped less than one of 6 mm",
      finding: "Grip was highest at 6 mm (8.9 N).",
    });
    is("a title about two depths picks no best", !!h, h?.recipe.mark);
    // Two groups, and a title that gives where one of them began and ended.
    const wear = file(
        "wear.csv",
        `Load (kg),Oil,Wear (um)\n${[10, 20, 30, 40].flatMap((x, i) => ["new", "old"].flatMap((o, k) => [0, 1, 2].map((j) => `${x},${o},${(k ? [22, 25, 31, 40] : [12, 13, 15, 18])[i]! + j - 1}`))).join("\n")}\n`,
      ),
      note = file("report.md", "# Oil and wear\n\nWith old oil the mean wear rose from 22 um at 10 kg to 40 um at 40 kg.\n"),
      p = await cloud([wear, note], {
        measure: "Wear, um",
        at: { x: "Load (kg)", y: ["Wear (um)"], by: "Oil" },
        strong: ["old"],
        title: "Wear with old oil rose from 22 um at 10 kg to 40 um at 40 kg",
        finding: "Wear with old oil rose from 22 um to 40 um.",
      });
    for (const w of [340, 720]) {
      const l = p && layout(p, w),
        t = l ? [...l.scene.below, ...[...l.svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]!.replace(/<[^>]+>/g, ""))] : [];
      is(
        `${w}: both numbers of the title stand at their marks`,
        ["22", "40"].every((n) => t.some((q) => new RegExp(`^${n}(?:\\.0)?\\s?(?:um|\u00b5m|\u03bcm)(?: at \\d+ kg)?$`).test(q))),
        t,
      );
    }
  }
});
