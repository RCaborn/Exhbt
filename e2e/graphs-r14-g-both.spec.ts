import { test } from "@playwright/test";
import { bothMove } from "../lib/graphs/both";
import { is } from "./graphs";

/** Both of two things a title sets moving are the finding. */
test("both of two things a title sets moving are the finding", async () => {
  const at = (t: string, n: string) => ({ name: n, at: t.toLowerCase().indexOf(n.toLowerCase()) }),
    T: [string, string, string, boolean][] = [
      ["Hedges thinned as ditches filled", "Hedges", "Ditches", true],
      ["Rents rose while wages stayed flat", "Rents", "Wages", true],
      ["Oxygen fell when algae grew", "Oxygen", "Algae", true],
      ["Vinyl came back and downloads faded", "Vinyl", "Downloads", true],
      ["Heron numbers climbed but coot numbers halved", "Heron", "Coot", true],
      ["Ayr had more rain than Hull", "Ayr", "Hull", false],
      ["Rents rose faster than wages did", "Rents", "Wages", false],
      ["Milk peaked after feed did", "Milk", "Feed", false],
      ["Rents rose as far as wages allowed", "Rents", "Wages", false],
      ["Rents and wages both rose", "Rents", "Wages", false],
      ["Oxygen fell because algae grew", "Oxygen", "Algae", false],
    ];
  for (const [t, a, b, want] of T) is(`${want ? "both" : "not both"}: ${t}`, bothMove(t, at(t, a), at(t, b)) === want);
});
