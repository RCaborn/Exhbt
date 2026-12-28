import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { figure } from "../components/graphs/draw/figure";
import { askedGraph, candidates, printed } from "../lib/graphs/eye";
import { paperOf } from "../lib/graphs/paper";
import {
  PICK_RULES,
  PickSchema,
  TITLE_RULES,
  TitleSchema,
  letterOf,
  newTitle,
  pickMessage,
  plainly,
  printsNew,
  titleMessage,
  type PickAnswer,
  type TitleAnswer,
} from "../lib/graphs/title-ask";
import { marksKey, retitled } from "../lib/graphs/title-last";
import { is } from "./graphs";
import { plan, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { RULES_PICK, RULES_TITLE } from "./fixtures/graphs/cases/where";

/** The title is written last, from the finished picture, and a second reader picks which of the two is printed. All made up. */
test("the title is written last, from the finished picture, and a second reader picks which of the two is printed", async () => {
  is("the rules a title is mended by are the ones that were tried, word for word", readFileSync(RULES_TITLE, "utf8").trim() === TITLE_RULES);
  is("and so are the rules it is picked by", readFileSync(RULES_PICK, "utf8").trim() === PICK_RULES);

  /* 1. What the first reader says, and when it counts. */
  const read = (more: Partial<TitleAnswer>): TitleAnswer => ({
      result: "",
      told: "",
      wrong: [],
      missing: "",
      title: "Ferries ran 4 minutes late in fog, 1 minute in the clear",
      print: "new",
      ...more,
    }),
    side = { told: "", true: "yes", clear: "yes" } as const,
    picked = (pick: "A" | "B", margin: "clear" | "slight"): PickAnswer => ({ A: side, B: side, pick, margin }),
    OLD = "Ferries ran later in fog",
    wrong = [{ said: "later", shows: "4 minutes late" }];
  is(
    "a new title is taken as it stands, without its full stop",
    newTitle(read({ title: " “Ferries ran 4 minutes late in fog.” " }), OLD) === "Ferries ran 4 minutes late in fog",
    String(newTitle(read({ title: " “Ferries ran 4 minutes late in fog.” " }), OLD)),
  );
  is("a reader who would print the old one changes nothing", newTitle(read({ print: "old" }), OLD) === null);
  is("nor does one who only moves a comma or a capital", newTitle(read({ title: "Ferries ran later, in Fog." }), OLD) === null);
  is("nor one with no title", newTitle(read({ title: "  " }), OLD) === null);
  is(
    "nor one longer than a title may be",
    newTitle(read({ title: "Ferries ran 4 minutes late in fog on the harbour route this winter, says the log" }), OLD) === null &&
      newTitle(read({ title: "Ferries ran 4 minutes late in fog on the harbour route this winter" }), OLD) !== null,
  );
  is(
    "a decimal point and a minus count",
    plainly("Fell to −3.5 °C.") !== plainly("Fell to 3.5 °C") && plainly("Fell to 3.5 °C.") === plainly("fell to 3.5 °c"),
  );
  is("picked, and something was wrong: printed, however slight the choice", printsNew(read({ wrong }), picked("B", "slight"), "B"));
  is("picked clearly with nothing wrong: printed", printsNew(read({}), picked("A", "clear"), "A"));
  is("picked by a hair with nothing wrong: the old one stays", !printsNew(read({}), picked("A", "slight"), "A"));
  is("not picked: the old one stays, whatever was wrong", !printsNew(read({ wrong }), picked("A", "clear"), "B"));
  const called = (now: PickAnswer["B"]["true"], was: PickAnswer["A"]["true"]) =>
    printsNew(read({ wrong }), { ...picked("B", "clear"), A: { ...side, true: was }, B: { ...side, true: now } }, "B");
  is(
    "one the second reader calls less true than the old one isn't printed, though it was picked",
    !called("misleading", "yes") && !called("no", "yes") && !called("no", "misleading"),
  );
  is("nor is a false one in place of a false one", !called("no", "no"));
  is("as true as the old one is enough", called("misleading", "misleading") && called("yes", "misleading") && called("yes", "yes"));
  is("a fault with nothing to show for it is none", !printsNew(read({ wrong: [{ said: "later", shows: " " }] }), picked("B", "slight"), "B"));
  const letters = ["Ferries ran late", "Ferries ran later", "Buses ran late", "Trains ran late", "Trams ran 3 minutes late"].map(letterOf);
  is(
    "the new title is now A and now B, and always the same for the same words",
    new Set(letters).size === 2 && letterOf("Ferries ran late") === letters[0],
  );

  /* 2. What is sent. */
  const words = { title: OLD, over: [], on: ["4 minutes", "1 minute"], under: [], behind: [] },
    first = titleMessage({ text: "It was foggy.", words }),
    second = pickMessage({ text: "It was foggy.", titles: { A: OLD, B: "Ferries ran 4 minutes late in fog" } });
  is(
    "the first reader gets the write-up, the picture and the words on it, and nothing of the plan",
    first.filter((p) => "picture" in p).length === 1 && JSON.stringify(first).includes("It was foggy.") && JSON.stringify(first).includes(OLD),
  );
  is(
    "the second gets the write-up and a picture under each title, and never which is new",
    second
      .filter((p) => "picture" in p)
      .map((p) => ("picture" in p ? p.picture : ""))
      .join("") === "AB" && !/\bnew(?:er)?\b|\bold(?:er)?\b/i.test(JSON.stringify(second)),
  );
  is(
    "each answer has a shape of its own",
    TitleSchema.safeParse(read({})).success &&
      PickSchema.safeParse(picked("A", "clear")).success &&
      !PickSchema.safeParse({ ...picked("A", "clear"), pick: "C" }).success,
  );

  /* 3. The picture under another title. */
  const m = await wrote(
      "# Ferries\n\nIn fog the harbour ferry left 4.2 minutes late on average, against 1.3 minutes in clear weather. In rain it was 2.0. The crew say fog slows the ropes.\n",
    ),
    { paper } = paperOf(m),
    asks = plan({
      kind: "dots",
      title: "Ferries left later in fog",
      measure: "Average delay, minutes",
      rows: [
        ["Fog", "4.2"],
        ["Rain", "2.0"],
        ["Clear", "1.3"],
      ],
      oneIs: "kind of weather",
    }),
    was = candidates(paper.m, paper, asks, await askedGraph(paper.m, paper, asks))[0]!.g,
    under = async (title: string) => retitled(paper.m, paper, asks, was, title),
    html = (g: typeof was) => figure(g, [700], { id: "q" }).html,
    now = await under("Ferries left 4.2 minutes late in fog, 1.3 in clear weather");
  is(
    "a new title with the picture's own numbers stands",
    "shown" in now && printed(now.shown.g).title === "Ferries left 4.2 minutes late in fog, 1.3 in clear weather",
    "cant" in now ? now.cant : "",
  );
  is("over the same marks", "shown" in now && marksKey(now.shown.g) === marksKey(was) && html(now.shown.g).length > 500);
  const loose = await under("Ferries left 9.7 minutes late in fog");
  is("one with a number nobody measured doesn't", "cant" in loose && /9\.7/.test(loose.cant), JSON.stringify(loose).slice(0, 160));
  const long = await under(
    "Ferries left the harbour in thick fog 4.2 minutes late on average, which was a good deal later than the 1.3 minutes of clear weather and the rain",
  );
  is("nor one of thirty words", "cant" in long, JSON.stringify(long).slice(0, 160));
});
