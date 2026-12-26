import { test } from "@playwright/test";
import { namesIn } from "../lib/graphs/forms/kit";
import { is } from "./graphs";

/** Only what a title names is dark: which names a title is about (forms/kit.ts `namesIn`). */
test("only what a title names is dark", async () => {
  const SAID: [names: string[], title: string, about: string[]][] = [
    // Two rows share a word with a third, and are said in full.
    [
      ["Food sales", "Drinks sales", "Food and drink bought in", "Wages", "Gas and electricity"],
      "Food sales and wages, not energy, caused most of the shortfall",
      ["Food sales", "Wages"],
    ],
    // One word in common isn't enough where another row is said nearly whole.
    [
      ["Not enough time with supervisor", "Staffing on the ward", "Placement not ready"],
      "Not enough supervisor time was the most common placement comment theme",
      ["Not enough time with supervisor"],
    ],
    // "Runners" is about none of eleven numbered runners.
    [["Runner 1", "Runner 2", "Lifter 1"], "Runners got the least protein", []],
    [["Boys", "Boys' school"], "The boys' school did best", ["Boys' school"]],
    // A part of a name will do where no other row has the word and nothing fits better.
    [["Cost of the bus", "Weather", "Time"], "Cost kept most people off the bus", ["Cost of the bus"]],
    [["Inner London", "Outer London"], "Inner boroughs had more fountains", ["Inner London"]],
    [["Cache off", "Cache on"], "Pages loaded faster with the cache on", ["Cache on"]],
    [["Red clover", "White clover", "Oxeye daisy"], "Bees chose white clover over oxeye daisy", ["White clover", "Oxeye daisy"]],
  ];
  for (const [names, title, about] of SAID) {
    const got = namesIn(names, title);
    is(title, got.join("|") === about.join("|"), `${got.join(", ") || "nothing"}, and not ${about.join(", ") || "nothing"}`);
  }
});
