import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { AskedSchema, askedAgain } from "../lib/graphs/asked";
import { MAIN_RULES, MainSchema, candidates, chosen, eyeMessage, mainMessage, printed, type EyeAnswer, type MainAnswer } from "../lib/graphs/eye";
import { is } from "./graphs";
import { PLAN, asked, project } from "./fixtures/graphs/cases/r15-eye-kit";
import { RULES_MAIN } from "./fixtures/graphs/cases/where";

/** What the project found decides which picture is shown: a second reader, who never hears what the plan chose, says whether a picture holds it. */
test("what the project found decides which picture is shown", async () => {
  const paper = await project(),
    list = candidates(paper.m, paper, PLAN, { g: asked() });
  type Seen = "yes" | "partly" | "no";
  type Tells = "main" | "piece" | "side";
  const RESULT = "Basil under the lamp grew tallest, 18.0 cm against 12.0 cm by the window.",
    look = (best: string, pictures: Record<string, Seen | [Seen, string, string]>): EyeAnswer => ({
      best,
      why: "A right picture would show each light's height",
      pictures: Object.entries(pictures).map(([letter, p]) => ({
        letter,
        told: `What ${letter} tells.`,
        shows: typeof p === "string" ? p : p[0],
        untrue: typeof p === "string" ? [] : [{ said: p[1], source: p[2] }],
      })),
    }),
    main = (pictures: Record<string, Tells>, more: Partial<MainAnswer> = {}): MainAnswer => ({
      asked: "Under which light does basil grow tallest?",
      result: RESULT,
      needs: ["each light's average height"],
      pictures: Object.entries(pictures).map(([letter, shows]) => ({
        letter,
        holds: [],
        lacks: shows === "main" ? [] : ["the height by the window", "the trays"],
        shows,
      })),
      better: "One row for each light, with its average height",
      ...more,
    }),
    letter = (c: ReturnType<typeof chosen>) => ("g" in c ? c.letter : "none"),
    why = (c: ReturnType<typeof chosen>) => ("cant" in c ? c.cant : "");
  is("there are two pictures to choose from", list.length === 2);

  /* 1. A picture that shows the project's result opens, and one beside it doesn't, whatever the look says of the plan's own finding. */
  is("both show it: the fuller one, as before", letter(chosen(list, look("A", { A: "yes", B: "yes" }), main({ A: "main", B: "main" }))) === "B");
  is("only one shows it: that one", letter(chosen(list, look("B", { A: "yes", B: "yes" }), main({ A: "main", B: "piece" }))) === "A");
  is("and the other way round", letter(chosen(list, look("A", { A: "yes", B: "yes" }), main({ A: "side", B: "main" }))) === "B");
  is("a piece of it isn't enough", letter(chosen(list, look("A", { A: "yes", B: "yes" }), main({ A: "piece", B: "side" }))) === "none");
  is(
    "a finding the look sees in part, and the result whole: it opens",
    letter(chosen(list, look("A", { A: "partly", B: "no" }), main({ A: "main", B: "side" }))) === "A",
  );
  is(
    "marks that show nothing of the plan's don't open",
    letter(chosen(list, look("A", { A: "no", B: "no" }), main({ A: "main", B: "main" }))) === "none",
  );
  is("a picture the second reader says nothing of isn't shown", letter(chosen(list, look("A", { A: "yes", B: "yes" }), main({}))) === "none");
  /* 1b. When no better plan is to come, a "piece" that lacks nothing is enough. */
  {
    const both = look("A", { A: "yes", B: "yes" }),
      whole = main({}, { pictures: [{ letter: "A", holds: ["each light's average height"], lacks: [" "], shows: "piece" }] });
    is("a piece that lacks nothing waits while another plan can come", letter(chosen(list, both, whole)) === "none");
    is("and opens when none can", letter(chosen(list, both, whole, true)) === "A");
    is("one that lacks something never does", letter(chosen(list, both, main({ A: "piece", B: "piece" }), true)) === "none");
    is(
      "nor one beside the matter",
      letter(chosen(list, both, main({}, { pictures: [{ letter: "A", holds: [], lacks: [], shows: "side" }] }), true)) === "none",
    );
    is("nor one that says something untrue", letter(chosen(list, look("A", { A: ["yes", "18.0 cm", "81.0 cm"], B: "no" }), whole, true)) === "none");
  }
  is(
    "a small letter, or the word before it",
    letter(
      chosen(list, look("A", { A: "yes", B: "no" }), { ...main({}), pictures: [{ letter: "Picture a", holds: [], lacks: [], shows: "main" }] }),
    ) === "A",
  );
  is("without a second reader nothing changes", letter(chosen(list, look("A", { A: "yes", B: "partly" }))) === "A");

  /* 2. What is untrue stays the look's own matter. */
  is("untrue: the next one", letter(chosen(list, look("B", { A: "yes", B: ["yes", "12.0", "13.0"] }), main({ A: "main", B: "main" }))) === "A");
  is(
    "but only where that one shows the result",
    letter(chosen(list, look("B", { A: "yes", B: ["yes", "12.0", "13.0"] }), main({ A: "piece", B: "main" }))) === "none",
  );
  const lie = chosen(list, look("A", { A: ["yes", PLAN.title, "it was tallest by the window"], B: "yes" }), main({ A: "main", B: "main" }));
  is(
    "an untrue title on the right picture: none, and that is the reason",
    /says "Basil grew tallest under the lamp", and the source says it was tallest by the window\./.test(why(lie)),
  );
  is("and not that it is beside the matter", !/beside it|project's result/.test(why(lie)));

  /* 3. The next plan hears the result in the write-up's own words, what was missing, and what a better picture would show. */
  const beside = why(chosen(list, look("A", { A: "yes", B: "yes" }), main({ A: "piece", B: "side" })));
  is(
    "the reason, word for word",
    beside ===
      `That plan gave a true picture, but it shows only a part of what the project found, or something beside it. The project's result: "${RESULT}" What the picture lacks: the height by the window; the trays. A better one: One row for each light, with its average height.`,
    beside,
  );
  const next = askedAgain(beside);
  is("it isn't called a plan without a graph", next.startsWith(beside) && !/gave no graph|for this reason/.test(next), next);
  is(
    "nor told to change nothing that was right",
    /learns that result\. Give it everything it has to be compared with/.test(next) && !/change nothing|"none"/.test(next),
  );
  is(
    "a plan that couldn't be drawn hears what it always did",
    /^That plan gave no graph, for this reason: The title says 9\.\n\nPlan it again so that this is put right\./.test(askedAgain("The title says 9")),
  );
  const too = why(chosen(list, look("A", { A: ["yes", "12.0", "13.0"], B: "yes" }), main({ A: "piece", B: "side" })));
  is("something untrue on it as well is said too", too.startsWith(beside) && too.endsWith(' It also says "12.0", and the source says 13.0.'), too);
  const bare = why(
    chosen(list, look("A", { A: "yes", B: "yes" }), { ...main({}), better: "", pictures: [{ letter: "A", holds: [], lacks: [], shows: "side" }] }),
  );
  is(
    "no list of what it lacks: the result is what it lacks",
    bare.endsWith(`The project's result: "${RESULT}" What the picture lacks: that result.`),
    bare,
  );

  /* 4. A special picture in the place of a plan that can't be drawn: both reasons are said. */
  const instead = why(
    chosen([{ ...list[0]!, from: "special", instead: "The title says 9, which is nowhere" }], look("A", { A: "yes" }), main({ A: "side" })),
  );
  is(
    "why the plan couldn't be drawn comes first",
    instead.startsWith("The plan itself couldn't be drawn, for this reason: The title says 9, which is nowhere."),
    instead,
  );
  is("and the result goes with it", instead.includes(`The project's result: "${RESULT}"`));

  /* 5. Only the shape of the student's own graph may be shown: a part of the result is enough there, because that very graph stands there otherwise. */
  const theirs = [
    { ...list[0]!, keeps: true as const },
    { ...list[1]!, waits: true as const },
  ];
  is("a part is enough for theirs", letter(chosen(theirs, look("A", { A: "yes", B: "yes" }), main({ A: "piece", B: "main" }))) === "A");
  is("something beside it isn't", letter(chosen(theirs, look("A", { A: "yes", B: "yes" }), main({ A: "side", B: "main" }))) === "none");

  /* 6. The question: the write-up first, then each picture with its own words, and never what the plan chose. */
  const pictures = list.map((c) => ({ letter: c.letter, words: printed(c.g) })),
    asks = mainMessage({ text: "I grew 18 trays of basil.", pictures }),
    all = asks.map((p) => ("text" in p ? p.text : "")).join("\n");
  is("the write-up opens it", "text" in asks[0]! && asks[0]!.text === "<write_up>\nI grew 18 trays of basil.\n</write_up>");
  is(
    "every picture is in it",
    asks.filter((p) => "picture" in p).length === 2 && all.includes("<printed_on_A>\ntitle: Basil grew tallest under the lamp"),
  );
  is("nothing of the plan's own finding or proof", !all.includes(PLAN.finding) && !all.includes(PLAN.proof) && !/<finding>|<proof>/.test(all));
  const eyes = eyeMessage({ finding: "f", proof: "p", pictures, paper: "x" }).map((p) => ("text" in p ? p.text : `[${p.picture}]`));
  is("the look's own message says the pictures' words the same way", eyes[3] === ("text" in asks[3]! ? asks[3]!.text : ""), eyes[3]);
  is("the rules are the tried ones", MAIN_RULES === readFileSync(RULES_MAIN, "utf8").trim());
  is(
    "the shape of the answer",
    MainSchema.safeParse(main({ A: "main" })).success &&
      !MainSchema.safeParse({ ...main({}), pictures: [{ letter: "A", holds: [], lacks: [], shows: "yes" }] }).success,
  );

  /* 7. The plan says the result before anything else. */
  is("result and needs are asked for first", Object.keys(AskedSchema.shape).slice(0, 4).join() === "result,needs,finding,proof");
});
