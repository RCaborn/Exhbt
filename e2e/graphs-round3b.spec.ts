import { test } from "@playwright/test";
import { again, choose, readAll, settle, type Settled } from "../lib/graphs";
import { figure } from "../components/graphs/draw/figure";
import { GRAPH_CSS } from "../components/graphs/draw/css";
import { cuts, type Box } from "../components/graphs/draw/place";
import { degrees, fill, unit } from "../components/graphs/draw/text";
import { speak, type Checked } from "../components/graphs/draw";
import { filesFor } from "./fixtures/graphs/cases/cases3";
import { CASES4 } from "./fixtures/graphs/cases/cases4";
import { RIGHT4, answer } from "./fixtures/graphs/cases/picks4";
import { is } from "./graphs";

/** Four small things put right before the engine went into the app a third time: the glass, the quicker placing of words, a title that says nothing changed, and one way to print a temperature. */
test("the glass, clear places for words, a title that says nothing changed, and one way to print a temperature", async () => {
  test.setTimeout(90_000);
  /* The glass: the site's one recipe. */
  {
    const css = GRAPH_CSS,
      blurs = [...css.matchAll(/(-webkit-)?backdrop-filter:([^;{}()]*(?:\([^)]*\)[^;{}()]*)*)(?=[;}])/g)].map((q) => `${q[1] ?? ""}${q[2]!.trim()}`),
      glass = css.indexOf("@supports"),
      solid = css.indexOf("@media (prefers-reduced-transparency:reduce)");
    is(
      "the readout and the handle are the site's glass, -webkit- first, and none where it is asked for",
      blurs.join(" | ") === "-webkit-blur(9px) saturate(1.7) | blur(9px) saturate(1.7) | -webkit-none | none",
      blurs.join(" | "),
    );
    is(
      "the blur is only written where the browser has it",
      /@supports \(\(-webkit-backdrop-filter:blur\(1px\)\) or \(backdrop-filter:blur\(1px\)\)\)\{\.gx-tip,\.gx-grip\{/.test(css),
    );
    is(
      "both are solid before that",
      css.slice(0, glass).includes(".gx-grip{background:var(--g-ground") && /\.gx-tip\{[^}]*background:var\(--g-ground/.test(css.slice(0, glass)),
    );
    is(
      "both are solid again for less transparency, more contrast and forced colours",
      solid > glass &&
        /^@media \(prefers-reduced-transparency:reduce\),\(prefers-contrast:more\),\(forced-colors:active\)\{\.gx-tip,\.gx-grip\{background:var\(--g-ground/.test(
          css.slice(solid),
        ),
    );
    is("neither is on paper", /@media print\{[^@]*\.gx-tip,\.gx-grip[^{}]*\{display:none\}/.test(css));
  }

  /* The early way out changes no answer: against a line walked in 4,000 steps. */
  {
    let a = 7;
    const d = () => (a = (a * 48271) % 2147483647) / 2147483647,
      at = () => Math.round(d() * 200);
    let wrong = 0,
      through = 0;
    for (let i = 0; i < 4000; i++) {
      const p = [at(), at(), at(), at()] as const,
        b: Box = { x: at(), y: at(), w: 4 + at() / 4, h: 4 + at() / 4 },
        got = cuts(...p, b);
      let near = Infinity,
        inside = false;
      for (let k = 0; k <= 400; k++) {
        const x = p[0] + ((p[2] - p[0]) * k) / 400,
          y = p[1] + ((p[3] - p[1]) * k) / 400,
          off = Math.max(b.x - x, x - b.x - b.w, b.y - y, y - b.y - b.h);
        if (off <= 0) inside = true;
        near = Math.min(near, Math.abs(off));
      }
      // A line that only grazes a corner can slip between two steps.
      if (got !== inside && near > 1) wrong++;
      if (got) through++;
    }
    is("4,000 lines and boxes: a line cuts a box where it passes through it", wrong === 0 && through > 400, `${wrong} wrong, ${through} cut`);
  }

  /* "Did not change", where the rows run from before to after beside the groups, or the file's own column is the change. */
  {
    const enc = (t: string) => new TextEncoder().encode(t),
      jitter = (i: number) => (((i * 37) % 11) - 5) / 5;
    const grip = (gain: [number, number]) =>
      [
        "Patient,Group,Change in grip (kg)",
        ...Array.from({ length: 32 }, (_, i) => `P${i + 1},${i % 2 ? "Exercise" : "Usual care"},${(gain[i % 2]! + jitter(i)).toFixed(1)}`),
      ].join("\n");
    const of = async (gain: [number, number]): Promise<Settled> =>
      settle(
        await readAll([
          { name: "grip.csv", bytes: enc(grip(gain)) },
          {
            name: "report.md",
            bytes: enc(
              "# Do hand exercises help?\n\n## Results\n\nThere was no clear difference in the change in grip between the exercise group and usual care.\n\n## Method\n\nThirty-two patients, measured twice, eight weeks apart.\n",
            ),
          },
        ]),
      );
    const put = (m: Settled, title: string) => {
      const f = m.facts.find((q) => q.kind === "diff" && q.over === "Group" && q.parts?.[0].kind === "mean")!,
        p = {
          form: "nothing" as const,
          table: "T1",
          x: "",
          y: ["Change in grip (kg)"],
          by: "Group",
          mark: f.id,
          title,
          note: "",
          tested: "",
          line: "",
          names: [],
        },
        o = choose(m, p);
      return { o, kept: !!o.graph && fill(o.graph.recipe.title, o.graph.recipe) === title, asks: again(m, p, o) };
    };
    const up = await of([4, 4.1]),
      still = await of([0, 0.1]);
    for (const t of ["Grip did not clearly change after eight weeks", "Grip stayed the same in both groups", "Hand exercises left grip unchanged"]) {
      const q = put(up, t);
      is(`grip went up in both groups, so this is refused: ${t}`, !q.kept, q.o.misses.map((x) => x.what).join(" | "));
    }
    for (const t of ["No clear difference in grip between the two groups", "Exercise made no clear difference to grip"]) {
      const q = put(up, t);
      is(`and this is kept: ${t}`, q.kept && q.asks === null, q.o.misses.map((x) => x.what).join(" | "));
    }
    const q = put(still, "Grip did not clearly change after eight weeks");
    is("grip that stayed put may say so", q.kept, q.o.misses.map((x) => x.what).join(" | "));
    const a = put(up, "Grip did not clearly change after eight weeks").asks ?? "";
    is(
      "the one follow-up message says what was wrong, and what is unclear",
      a.includes("The rows show it went up. Only the gap between the groups is unclear") && a.split(/\s+/).length <= 90,
      a,
    );
  }

  /* A temperature is printed one way. */
  {
    is(
      "a unit takes a space, and per cent and an angle don't",
      unit("60.6", "°C") === "60.6 °C" && unit("4", "°F") === "4 °F" && unit("45", "°") === "45°" && unit("60", "%") === "60%",
    );
    is("a number and its °C are put one way", degrees("from 60.6°C to 58 °C and 4\u00a0°C") === "from 60.6 °C to 58 °C and 4 °C");
    is(
      "a quote keeps the words as they were typed",
      degrees("“kept at 60°C” she wrote, at 60°C") === "“kept at 60°C” she wrote, at 60 °C" && degrees('"60°C"') === '"60°C"',
    );
    const plain = (g: Checked) =>
      figure(g, [720, 340], { id: "p" })
        .html.replace(/<[^>]+>/g, " ")
        .replace(/\u00a0/g, " ");
    for (const id of ["a4", "d2"]) {
      const m = settle(await readAll(filesFor(CASES4.find((c) => c.id === id)!))),
        q = RIGHT4.find((c) => c[0] === id)!,
        o = answer(m, q[1]),
        seen = plain(o.graph!),
        all = seen.match(/\d[\s\u00a0]?°C/g) ?? [];
      is(`${id} every temperature on the page is printed one way`, all.length > 0 && all.every((t) => t.slice(1) === " °C"), all.join(" | "));
    }
  }

  /* A heading lost or run together. */
  {
    const enc = (t: string) => new TextEncoder().encode(t),
      of = async (name: string, text: string) => settle(await readAll([{ name, bytes: enc(text) }]));
    const beach = (head: string) =>
      `# Do pebbles get rounder downstream?\n\n## Results\n\nMean roundness rose from 0.31 to 0.58 between the top stretch and the bottom one.\n\n${head}\n0-150 m 30 42 0.31\n200-550 m 30 35 0.44\n600-900 m 30 28 0.58\n`;
    const m = await of("beach.txt", beach("Stretch Pebbles Mean long axis (mm) Mean roundness")),
      t = m.tables[0]!;
    is(
      "each capital starts a column's name, where that gives every column one",
      t.cols.map((c) => c.name).join(" | ") === "Stretch | Pebbles | Mean long axis (mm) | Mean roundness",
      t.cols.map((c) => c.name).join(" | "),
    );
    const plain = await of("beach.txt", beach("What we measured, by stretch.")),
      o = choose(plain),
      u = JSON.stringify([o.graph?.recipe, o.options?.map((q) => q.recipe)]);
    is(
      "a column whose heading was lost isn't drawn by code",
      plain.tables[0]!.cols.some((c) => c.name === "Column 2") && !/"(?:x|y|by)":\[?"Column \d/.test(u),
      u.slice(0, 200),
    );
    const id = plain.tables[0]!,
      pick = {
        view: "",
        form: "marks" as const,
        table: id.id,
        x: id.cols[0]!.name,
        y: ["Column 4"],
        by: "",
        mark: "",
        also: [],
        title: "",
        note: "",
        tested: "",
        line: "",
        names: [] as string[],
      },
      bare = choose(plain, pick),
      said = choose(plain, { ...pick, names: ["Stretch", "Mean roundness"] });
    is(
      "nor by the model without saying what it is",
      !bare.graph || !bare.graph.recipe.y.some((c) => /^Column \d/.test(c)),
      bare.misses.map((q) => q.what).join(" | "),
    );
    is(
      "and it is once the model has read what it is",
      !!said.graph && said.graph.recipe.y[0] === "Column 4" && said.graph.recipe.names["Column 4"] === "Mean roundness",
      JSON.stringify([said.misses.map((q) => q.what), said.graph?.recipe.y, said.graph?.recipe.names]),
    );
  }

  /* What a screen reader hears first counts the lines, not the readings, and doesn't call the people asked by the file's name. */
  {
    const enc = (t: string) => new TextEncoder().encode(t),
      laps = await readAll([
        {
          name: "laps.csv",
          bytes: enc("Swimmer,Lap 1,Lap 2,Lap 3,Lap 4\nAda,31.2,32.0,32.4,32.9\nBryn,29.4,31.1,33.0,34.8\nCal,32.8,33.1,33.0,33.2\n"),
        },
        { name: "report.md", bytes: enc("# Who holds their pace?\n\n## Results\n\nBryn slowed from 29.4 s to 34.8 s.\n") },
      ]),
      one = speak(choose(settle(laps)).graph!);
    is("three swimmers over four laps are three swimmers", one.endsWith(" 3 swimmers, one line each."), one);
    const forms = [
        "Form,Status",
        ...Array.from({ length: 80 }, (_, i) => `${i % 2 ? "Online" : "Paper"},${(i * 7) % 20 < (i % 2 ? 17 : 11) ? "Complete" : "Left blank"}`),
      ].join("\n"),
      g = choose(
        settle(
          await readAll([
            { name: "forms.csv", bytes: enc(forms) },
            {
              name: "report.md",
              bytes: enc(
                "# Do people finish the form online?\n\n## Results\n\nOf the online forms, 80% were complete, against 60% of the paper ones.\n",
              ),
            },
          ]),
        ),
      ),
      all = [g.graph, ...(g.options ?? [])].filter((q): q is Checked => !!q && q.recipe.form === "shares" && q.recipe.y.length === 1);
    is(
      "a share of an outcome is called a share, and what splits it stands apart",
      all.length > 0 &&
        all.every((q) => !/^(?:Status|Outcome): /.test(q.recipe.title)) &&
        all.every((q) => speak(q).endsWith(" Paper 24 of 40, Online 32 of 40.")),
      all.map((q) => speak(q)).join(" | "),
    );
  }
});
