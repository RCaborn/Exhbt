import { test } from "@playwright/test";
import { EyeSchema, candidates, chosen, printed, type Candidate, type EyeAnswer } from "../lib/graphs/eye";
import { is } from "./graphs";
import { PLAN, asked, project } from "./fixtures/graphs/cases/r15-eye-kit";

/** What is shown after Haiku has looked: the best true picture, a line of ours taken off, the next one, or none and one line that says why. */
test("what is shown after Haiku has looked", async () => {
  const paper = await project(),
    list = candidates(paper.m, paper, PLAN, { g: asked({ note: "Watered daily", noteOn: "Lamp", tested: "Six trays under each light" }) }),
    say = (letter: string, shows: "yes" | "partly" | "no", ...untrue: [string, string][]): EyeAnswer["pictures"][number] => ({
      letter,
      told: `What ${letter} tells.`,
      shows,
      untrue: untrue.map(([said, source]) => ({ said, source })),
    }),
    look = (best: string, ...pictures: EyeAnswer["pictures"]) =>
      chosen(list, { pictures, best, why: "A right picture would show each light's height" }),
    letter = (c: ReturnType<typeof look>) => ("g" in c ? c.letter : "none"),
    words = (c: Pick<Candidate, "g">) => {
      const p = printed(c.g);
      return [p.title, ...p.over, ...p.under, ...p.behind, ...p.on].join(" | ");
    };
  is("there are two pictures to choose from", list.length === 2);

  /* 1. The best one, as it is. */
  const best = look("B", say("A", "yes"), say("B", "yes"));
  is("the best is shown", letter(best) === "B");
  is("untouched", "g" in best && best.g === list[1]!.g && !best.off.length);
  is("a small letter, or the word before it", letter(look("b", say("Picture A", "yes"), say("Picture B", "yes"))) === "B");

  /* 2. An untrue line of ours goes, and the picture stays. */
  const line = look("A", say("A", "yes", ["3 lights, one dot each", "18 trays were measured"]), say("B", "partly"));
  is("the picture is kept", letter(line) === "A");
  is("without the line, wherever it stood", "g" in line && !/3 lights/.test(words(line)), "g" in line ? words(line) : "");
  is("and with its other words", "g" in line && /not zero/.test(words(line)) && line.g.recipe.tested === "Six trays under each light");
  const note = look("A", say("A", "yes", ["Watered daily", "watered on the same days"]), say("B", "partly"));
  is("an untrue note goes", letter(note) === "A" && "g" in note && note.g.recipe.note === undefined && note.g.recipe.noteOn === undefined);
  const test = look("A", say("A", "yes", ["Six trays under each light", "five"]), say("B", "partly"));
  is("so does the line on the test", letter(test) === "A" && "g" in test && !/Six trays/.test(words(test)));

  /* 3. What can't go takes its picture with it. */
  is("an untrue number on the picture: the next one", letter(look("B", say("A", "yes"), say("B", "yes", ["12.0", "13.0"]))) === "A");
  is("an untrue scale: the next one", letter(look("A", say("A", "yes", ["Average height, cm", "millimetres"]), say("B", "yes"))) === "B");
  is("the next one only where it shows the finding", letter(look("A", say("A", "yes", ["12.0", "13.0"]), say("B", "partly"))) === "none");
  is(
    "words nobody printed: the picture isn't shown on a guess",
    letter(look("A", say("A", "yes", ["40 pupils timed", "30"]), say("B", "yes"))) === "B",
  );
  is("a number is a whole word: 6 isn't in 16 or 2026", letter(look("B", say("A", "no"), say("B", "yes", ["8", "80"]))) === "none");

  /* 4. The title is on every picture. */
  const title = look("A", say("A", "yes", ["Basil grew tallest under the lamp", "it was tallest by the window"]), say("B", "yes"));
  is("an untrue title: no picture", letter(title) === "none");
  is(
    "and Haiku is told what it says and what the source says",
    "cant" in title && /says "Basil grew tallest under the lamp", and the source says it was tallest by the window\./.test(title.cant),
  );

  /* 5. None that shows it. */
  const none = look("none", say("A", "no"), say("B", "partly"));
  is("none is shown", letter(none) === "none");
  is(
    "one plain line with what the marks tell and what was wanted",
    "cant" in none &&
      none.cant ===
        "The picture of this plan was looked at and isn't shown. Its marks tell this: What A tells. A right picture would show each light's height.",
    "cant" in none ? none.cant : "",
  );
  is("best says A and A says no: A isn't shown", letter(look("A", say("A", "no"), say("B", "yes"))) === "B");
  is("a picture Haiku said nothing of isn't shown", letter(look("A", say("B", "partly"))) === "none");
  is("no pictures at all is a line, and no fault", "cant" in chosen([], { pictures: [], best: "none", why: "Nothing was drawn" }));

  /* 6. The shape of the answer. */
  is("the answer's shape", EyeSchema.safeParse({ pictures: [say("A", "yes")], best: "A", why: "" }).success);
  is("shows is one of three words", !EyeSchema.safeParse({ pictures: [{ ...say("A", "yes"), shows: "mostly" }], best: "A", why: "" }).success);
});
