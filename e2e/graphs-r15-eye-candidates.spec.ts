import { test } from "@playwright/test";
import { figure } from "../components/graphs/draw/figure";
import { EYE_RULES, askedGraph, candidates, eyeAsk, printed } from "../lib/graphs/eye";
import { is } from "./graphs";
import { PLAN, REPORT, asked, odds, oddsPlan, project } from "./fixtures/graphs/cases/r15-eye-kit";

/** Which pictures Haiku is shown, and the question that goes with them. */
test("which pictures Haiku is shown, and the question that goes with them", async () => {
  const paper = await project(),
    list = candidates(paper.m, paper, PLAN, { g: asked() }),
    from = (l: typeof list) => l.map((c) => c.from).join(", ");

  /* 1. The one as asked comes first, then the same numbers with every record. */
  is("the picture as asked, then every tray", from(list) === "asked, every record", from(list));
  is("they are lettered in order", list.map((c) => c.letter).join("") === "AB");
  is("every record is drawn", list[1]!.g.data?.rows === 18, list[1]!.g.data?.rows);
  is(
    "both have the plan's own title",
    list.every((c) => printed(c.g).title === PLAN.title),
  );
  is("what can't be drawn as asked has no picture at all", !candidates(paper.m, paper, PLAN, { cant: "The file has no such column." }).length);

  /* 2. Rows that don't give the copied numbers back are not the same numbers. */
  const wrong = { ...PLAN, rows: [...PLAN.rows.slice(0, 2), { name: "Shade", values: ["9.5"] }] };
  is("a copied number the trays don't give back: no second picture", from(candidates(paper.m, paper, wrong, { g: asked() })) === "asked");
  const swapped = { ...PLAN, rows: [{ name: "Window", values: ["18.0"] }, { name: "Lamp", values: ["12.0"] }, PLAN.rows[2]!] };
  is("numbers on each other's rows: no second picture", from(candidates(paper.m, paper, swapped, { g: asked() })) === "asked");

  /* 3. The special kinds: only of the column the plan measures. */
  const o = await odds(),
    kinds = (y: string, also: string[]) => {
      const plan = oddsPlan(y, also);
      return candidates(o.m, o, plan, { g: asked({ title: plan.title }) }).map((c) => (c.from === "special" ? c.g.recipe.form : c.from));
    };
  is("the ranges of the odds the plan measures", kinds("Odds ratio", ["O1"]).join() === "asked,ranges", kinds("Odds ratio", ["O1"]).join());
  is("the same picture found without Haiku naming it", kinds("Odds ratio", []).join() === "asked,ranges");
  is("named by Haiku, but of another measure: not shown", kinds("Children asked", ["O1"]).join() === "asked", kinds("Children asked", ["O1"]).join());
  is("a code that isn't on the list draws nothing", kinds("Children asked", ["O9"]).join() === "asked");

  /* 4. One picture is shown once, and there are four at most. */
  is(
    "two that look the same are one",
    new Set(list.map((c) => figure(c.g, [720], { id: "t" }).drawings[0]!.svg)).size === list.length && list.length <= 4,
  );

  /* 5. The question. */
  const ask = eyeAsk(PLAN, paper, list),
    slots = ask.parts.flatMap((p) => ("picture" in p ? [p.picture] : [])),
    text = ask.parts.map((p) => ("text" in p ? p.text : "")).join("\n");
  is("the rules are the system's words", ask.system === EYE_RULES);
  is("one slot for each picture, in order", slots.join("") === "AB");
  is("the finding and its proof", text.includes(PLAN.finding) && text.includes(PLAN.proof));
  is("the write-up", text.includes(REPORT.split("\n")[2]!));
  is("each picture's words by where they stand", text.includes("over it: 18 trays, one dot each.") && text.includes("title: Basil grew tallest"));
  is(
    "the rules name every field of the answer",
    ["told", "shows", "untrue", "said", "source", "best", "why"].every((k) => EYE_RULES.includes(`${k}:`)),
  );
  is("nothing says which picture code would take", !/best picture|we suggest|every record|special/i.test(text));

  /* 6. Until asked.ts is joined there is one plain line, and no picture of code's own. */
  const none = await askedGraph(paper.m, paper, PLAN).catch(() => null);
  is("the join gives a graph or one plain line", none === null || "g" in none || /\.$/.test(none.cant));
});
