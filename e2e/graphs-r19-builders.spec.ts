import { test } from "@playwright/test";
import { besideCount, readLook } from "../components/graphs/draw/look";
import { EYE_RULES, EyeSchema, eyeMessage } from "../lib/graphs/eye-ask";
import * as eye from "../lib/graphs/eye";
import { bind } from "../lib/graphs/forms/kit";
import { PLAN, asked, project } from "./fixtures/graphs/cases/r15-eye-kit";
import { is } from "./graphs";
import "../lib/graphs/forms/all";

/** What the site's builders asked for: a number tied to the right fact, the reader's own word for a try, a note no look drops, and marks called what they are. */
test("what the site's builders asked for", async () => {
  /* A length of time only where the title speaks of one. */
  const F = [
    {
      key: "gap:0",
      value: 5,
      dp: 0,
      says: "years gap between Rent Act and Housing Act protection took it away without no passed later apart longest",
    },
    { key: "side:1", value: 5, dp: 0, says: "Acts less protection", of: 17, whole: "all" },
    { key: "side:0", value: 12, dp: 0, says: "Acts more protection", of: 17, whole: "all" },
  ];
  const law = bind("12 Acts gave private renters protection and 5 took it away", F);
  is(
    "5 counts Acts, not years",
    law.facts.some((f) => f.key === "side:1") && !law.facts.some((f) => f.key === "gap:0"),
    JSON.stringify(law.facts.map((f) => f.key)),
  );
  const wait = bind("Renters waited 5 years for the next Act", F);
  is(
    "5 years is a length of time",
    wait.facts.some((f) => f.key === "gap:0"),
    JSON.stringify(wait.facts.map((f) => f.key)),
  );
  const only = bind("The longest wait was 5", [F[0]!]);
  is(
    "with nothing else to be, it is still the wait",
    only.facts.some((f) => f.key === "gap:0"),
    JSON.stringify(only.facts),
  );

  /* What stands beside a count. */
  const look = (soft: string, strong: string) => readLook((n) => ({ "--g-soft-shape": soft, "--g-strong-shape": strong })[n]);
  is("dots", besideCount(look("disc", "disc")) === "dots");
  is("strokes, slanted or upright", besideCount(look("stroke", "slash")) === "strokes");
  is("two shapes: the count alone", besideCount(look("stroke", "square")) === "");

  /* The question about pictures stands in a file of its own, and it is the same question. */
  is("one set of rules", eye.EYE_RULES === EYE_RULES && eye.EyeSchema === EyeSchema);
  const paper = await project(),
    list = eye.candidates(paper.m, paper, PLAN, { g: asked() }),
    ask = eye.eyeAsk(PLAN, paper, list),
    again = eyeMessage({
      finding: PLAN.finding,
      proof: PLAN.proof,
      pictures: list.map(({ letter, g }) => ({ letter, words: eye.printed(g) })),
      paper: (ask.parts.at(-1) as { text: string }).text,
    });
  is("pictures to ask about", list.length > 0, list.length);
  is("one message", JSON.stringify(again) === JSON.stringify(ask.parts));
});
