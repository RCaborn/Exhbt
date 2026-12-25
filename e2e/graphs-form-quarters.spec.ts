import { test } from "@playwright/test";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { layout, rowsOf } from "../components/graphs/draw";
import { Graph } from "../components/graphs/draw/scene";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { cutOf, find, lineOf, valuesOf } from "../lib/graphs/forms/quarters-read";
import { recounted } from "../lib/graphs/recount";
import { offersOf } from "../lib/graphs/offers";
import { readAll } from "../lib/graphs/read-all";
import { PLOT_LIMITS } from "../lib/graphs/recipe";
import { file } from "./fixtures/graphs/cases/book";
import { drawn, edited, keeps, material, seen, type Keep } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";
import { NOT, TABLES, WRITTEN } from "./fixtures/graphs/cases/quarters-tables";

/** Named things on two scales: read however a table holds them, drawn through everything a form keeps, and never offered for what isn't a crossing people make. */
test("the quarters form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  type G = NonNullable<ReturnType<typeof drawn>>;
  const graph = (g: G): Graph => new Graph(g.recipe, rowsOf(g));
  const f = formOf("quarters")!,
    title = (g: G | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    only = undefined as string | undefined;
  /** The names of up to sixteen things don't count towards the forty words (FORMS.md), and the common check counts them, so they are taken out here first. */
  const view = (g: G, w: number) =>
    besideNames(
      figure(g, [w], { id: "v" })
        .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
        .replace(/<div class="gx-sr">[\s\S]*$/, " ")
        .replace(/ aria-label="[^"]*"/g, ""),
    );
  const check = (name: string, g: G | null, o: Keep = {}) => {
    keeps(name, g, { ...o, spare: [...(o.spare ?? []), "words"] });
    if (g)
      for (const w of [340, 720])
        is(
          `${name}: words beside the names are ${PLOT_LIMITS.seenWords} at most at ${w}`,
          view(g, w) <= PLOT_LIMITS.seenWords,
          `${view(g, w)}: ${seen(g, w)}`,
        );
  };
  const all = Object.fromEntries(
    await Promise.all(
      Object.entries(TABLES).map(async ([k, v]) => {
        const m = await material(`${k}.csv`, v.rows, v.report);
        return [k, { v, m, g: drawn("quarters", m, { strong: [], ...v }) }] as const;
      }),
    ),
  );
  for (const [k, { m, g, v }] of Object.entries(all)) {
    if (only && only !== k) continue;
    const o = offersOf(m).filter((q) => q.form === "quarters");
    is(`${k}: one offer, in 14 words at most`, o.length === 1 && o[0]!.says.split(/\s+/).length <= 14, o.map((q) => q.says).join(" | "));
    is(`${k}: the title given stands`, title(g) === v.title, `${title(g)} (${g?.recipe.misses.join("; ")})`);
    check(k, g, /\{F/.test(g?.recipe.title ?? "") ? {} : { /* its title gives no number for an edit to change */ spare: ["edit"] });
  }
  if (!only) {
    for (const [k, rows] of Object.entries(NOT)) {
      const m = await material("t.csv", rows, "# A project\n\nSome words about it.");
      is(
        `${k}: no corners are offered`,
        m.tables.every((t) => !f.offers(t, m).length),
      );
    }
    {
      const m = await readAll([file("report.md", WRITTEN.report)]),
        g = drawn("quarters", m, { title: WRITTEN.title });
      is("a table in the write-up alone", title(g) === WRITTEN.title, `${title(g)} ${g?.recipe.misses.join("; ")}`);
      check("written", g);
    }
    /* what was read */
    const two = (k: string) => find(all[k]!.m.tables[0]!, all[k]!.m)!,
      at = (k: string, n: string) => two(k).things.find((t) => t.name === n)!;
    is("the words name a risk, and not its code", two("festival").things[0]!.name === "Heavy rain floods the field");
    is(
      "words on a scale stand in their order",
      at("kitchen", "Blocked fire door").x === 4 &&
        at("kitchen", "Blocked fire door").y === 4 &&
        at("kitchen", "Paper cuts").x === 5 &&
        at("kitchen", "Paper cuts").y === 1,
    );
    is(
      "a row for each scale of each thing",
      at("library", "Quiet floor").x === 2 && at("library", "Quiet floor").y === 8 && two("library").things.length === 10,
    );
    is("the things along the top", at("charity", "Website").x === 2 && at("charity", "Website").y === 4);
    is("one answer to a row, averaged", two("answers").each === 24 && at("answers", "Battery life").y > 5);
    is("the scores before controls, not after", at("bridge", "Ground softer than surveyed").x === 4 && two("bridge").before);
    is("3 - Possible and 5 (Certain)", JSON.stringify(valuesOf(["3 - Possible", "5 (Certain)", "1: Rare", "2 - Unlikely"], "")?.v) === "[3,5,1,2]");
    is("a word that is on no ladder is no scale", valuesOf(["Low", "High", "Purple", "Low"], "") === null);
    /* the ways people head the two scales */
    {
      const N1 = ["Late delivery", "Staff off sick", "Site floods", "Data lost", "Budget cut", "Bad press"],
        V = [
          [4, 3],
          [3, 2],
          [1, 5],
          [2, 5],
          [3, 4],
          [2, 2],
        ] as const,
        read = async (x: string, y: string, said = "I scored six things.", put = (v: number): string | number => v) => {
          const m = await material(
              "t.csv",
              [["Item", x, y, "Weeks open"], ...N1.map((n, i) => [n, put(V[i]![0]), put(V[i]![1]), i + 2])],
              `# A project\n\n${said}`,
            ),
            q = m.tables.map((t) => find(t, m)).find(Boolean);
          return q ? `${q.pair.id}: ${q.X}, ${q.Y}, ${q.things[0]!.x} ${q.things[0]!.y}` : "";
        };
      for (const [x, y, want] of [
        ["Likelihood (L)", "Impact (I)", "risk: Likelihood, Impact, 4 3"],
        ["Prob.", "Sev.", "risk: Probability, Severity, 4 3"],
        ["Inherent likelihood", "Inherent impact", "risk: Inherent likelihood, Inherent impact, 4 3"],
        ["Chance of happening", "How bad?", "risk: Chance of happening, How bad, 4 3"],
        ["Influence on project", "Interest in project", "holders: Interest in project, Influence on project, 3 4"],
        ["Importance", "Performance", "deliver: Performance, Importance, 3 4"],
      ] as const) {
        const got = await read(x, y);
        is(`${x} against ${y}`, got === want, got);
      }
      is(
        "L and I where the write-up says what they are",
        (await read("L", "I", "I scored each for likelihood and impact.")) === "risk: Likelihood, Impact, 4 3",
      );
      is("and not where it doesn't", (await read("L", "I")) === "");
      const five = await read("Likelihood", "Impact", undefined, (v) => `${v}/5`);
      is("4/5 is four of five", five === "risk: Likelihood, Impact, 4 3", five);
    }
    /* where it is divided */
    const cut = (k: string, text = all[k]!.v.report) => cutOf(two(k), text);
    is("averages where the write-up says so", cut("museum").how === "mean" && Math.abs(cut("museum").y - 3.81) < 1e-9);
    is(
      "its own line where it gives one",
      cut("bypass", "I split the grid at 6 on both scales.").x === 6 && cut("museum", "I counted 4 or more as high.").how === "said",
      JSON.stringify([cut("bypass", "I split the grid at 6 on both scales."), cut("museum", "I counted 4 or more as high.")]),
    );
    is("the middle of the scale where it says nothing", cut("bypass").x === 5.5);
    is("averages where there is no scale", cut("bakery").how === "mean");
    is("scores of 12 or more", lineOf(two("festival"), all.festival!.v.report) === 12);
    is("over 12 is 13 or more, which here is 15 or 16 alike", lineOf(two("festival"), "Risks scoring over 12 got a plan.") === 13);
    is("the file's own high ones, where the write-up gives no score", lineOf(two("bridge"), all.bridge!.v.report) === 15);
    is("no line where nobody speaks of one", lineOf(two("kitchen"), all.kitchen!.v.report) === 0);
    /* none on another, and each beside its own */
    for (const [k, { g }] of Object.entries(all))
      for (const w of [340, 520, 720]) {
        const h = layout(g!, w, { id: "q" }).hits,
          d = Math.min(...h.x.flatMap((x, i) => h.x.slice(i + 1).map((y, j) => Math.hypot(x - y, h.y[i]! - h.y[i + 1 + j]!))));
        is(`${k}: no dot on another at ${w}`, d > 7.5, d.toFixed(1));
      }
    /* titles a student might write, and some the data can't bear out */
    const say = (k: string, t: string, strong: string[] = []) => {
      const g = drawn("quarters", all[k]!.m, { ...all[k]!.v, title: t, strong });
      return [g, title(g)] as const;
    };
    for (const [k, t, s] of [
      ["festival", "4 of the 12 risks scored 12 or more"],
      ["festival", "A third of the risks scored 12 or more"],
      ["festival", "Rain, scanners and a lost child scored highest, at 16"],
      ["festival", "A crowd crush is serious but unlikely", ["Crowd crush at the gate"]],
      ["festival", "Half of the risks are unlikely"],
      ["kitchen", "Two of the ten hazards are likely and serious"],
      ["kitchen", "An allergen on a shared board was the most serious", ["Allergen on a shared board"]],
      ["museum", "Seats scored 2.6 for performance and 4.2 for importance", ["Seats to rest on"]],
      ["museum", "The gift shop is done well but matters least", ["Gift shop"]],
      ["bypass", "The MP is powerful but not interested", ["MP"]],
      ["bakery", "Vegan brownies grew by 16.1% with a small share", ["Vegan brownies"]],
      ["library", "A quiet floor was the biggest gain for little effort", ["Quiet floor"]],
      ["bridge", "3 of the 20 risks were rated high"],
    ] as [string, string, string[]?][]) {
      const [g, got] = say(k, t, s);
      is(`"${t}" stands`, got === t, `${got} (${g?.recipe.misses.join("; ")})`);
      if (g) check(t, g, { spare: ["edit"] });
    }
    for (const [k, t, s] of [
      ["festival", "Six of the 12 risks scored 12 or more"],
      ["festival", "Most risks are likely and serious"],
      ["festival", "Most of the risks are unlikely"],
      ["designs", "A clip-on light is easy to make and wanted most", ["Clip-on light"]],
      ["designs", "A smart lock is easy to make and widely wanted", ["Smart lock"]],
      ["topics", "Office moves matter more to residents than to the council", ["Office moves"]],
      ["tasks", "Booking the hall is important but can wait", ["Book the hall"]],
      ["festival", "Litter is likely and serious", ["Litter left on the green"]],
      ["kitchen", "None of the hazards is likely and serious"],
      ["kitchen", "Gas left on is the most likely hazard", ["Gas left on"]],
      ["museum", "Friendly staff are important but done badly", ["Friendly staff"]],
      ["bypass", "Five of the eleven stakeholders are powerful and interested"],
      ["bakery", "White sliced grew fast from a small share", ["White sliced"]],
      ["library", "All the ideas give a big gain for little effort"],
      ["festival", "What could go wrong at a festival"],
    ] as [string, string, string[]?][])
      is(`"${t}" can't stand`, say(k, t, s)[1] !== t);
    /* what "matter" means, and what a press on a risk tells */
    {
      const g = all.courses!.g!,
        F = f.facts(graph(g)),
        has = (key: string) => F.find((q) => q.key === key)?.value;
      is(
        "things that matter and disappoint, and not all that disappoint",
        has("in:lh") === 7 && layout(g, 720, { id: "m" }).svg.includes("7 of 20"),
        String(has("in:lh")),
      );
    }
    is(
      "a title that not everything named bears out",
      title(say("courses", "Food on campus matters and is disappointing")[0]) !== "Food on campus matters and is disappointing",
    );
    {
      const g = graph(all.bridge!.g!),
        r = f
          .press(g, 0)
          .rows.map((q) => q.text)
          .join(" | "),
        t = f.table(g);
      is(
        "the scores afterwards are told on a press and in the table",
        r.endsWith("Afterwards: likelihood 3, impact 5") &&
          t.heads.includes("Afterwards") &&
          t.rows.every((q) => q.length === t.heads.length) &&
          !f.table(graph(all.festival!.g!)).heads.includes("Afterwards"),
        r,
      );
    }
    /* an edit */
    const g = recounted(edited(say("festival", "4 of the 12 risks scored 12 or more")[0]!, { part: "x", row: 0, to: 1 }));
    is("a score put right moves the risk and the count", /3 of the 12/.test(title(g)), title(g));
    const half = recounted(edited(all.festival!.g!, { part: "x", row: 0, to: 3.5 }));
    is("a score between two squares opens the field", layout(half, 720, { id: "h" }).height > 200);
  }
});
