import { test } from "@playwright/test";
import { noFinding } from "../lib/graphs/no-finding";
import { is } from "./graphs";

/** A title that any numbers would bear out says nothing. */
test("a title that any numbers would bear out says nothing", async () => {
  const EMPTY = [
      "We measured four sails in the wind tunnel",
      "This study compared three kinds of bread flour",
      "The rooms had different numbers of visitors",
      "Queue times varied between shops",
      "Loaf height differed by oven",
      "I surveyed 60 bus passengers",
      "The graph shows visitors by room",
      "Heights were different across the plots",
    ],
    SAYS = [
      "Queue times varied most on Fridays",
      "We measured four sails and the spinnaker dragged most",
      "Loaf height differed by oven, not by flour",
      "Rooms differed more than days did",
      "Visitors differed twofold between rooms",
      "The maps room had the most visitors",
      "Two in three passengers were late",
      "Different ovens gave the same loaf",
      "Different flours rose to different heights only in the old oven",
      "Bakers and brewers said dough differently, millers did not",
      "The survey found half of passengers late",
      "We cut queue times by a third",
      "Spinnaker drag varied by 12% with wind",
    ];
  for (const t of EMPTY) is(`says nothing: ${t}`, noFinding(t) !== null);
  for (const t of SAYS) is(`says something: ${t}`, noFinding(t) === null, noFinding(t));
});
