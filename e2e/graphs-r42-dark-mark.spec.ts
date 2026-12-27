import { test } from "@playwright/test";
import { darkRows, marksOf, names, partKey, toldParts } from "../components/graphs/draw/asked/marks";
import { read } from "../lib/graphs/forms/all";
import { is } from "./graphs";
import { ask, type Out, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-dark-mark", async () => {
  /** What is dark is what the title is about. Every project here is made up. */

  const dark = (q: Out): string =>
      q.g
        ? darkRows(read(q.g))
            .map((k) => names(read(q.g!))[k])
            .join(", ")
        : q.cant,
    table = (head: string, rows: [string, ...string[]][]): string =>
      `| ${head} |\n|${"---|".repeat(rows[0]!.length)}\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}`,
    buses = async (title: string, strong: string[], rows: [string, string][]) =>
      ask(await wrote(`# Buses\n\nWho was on time, by route.\n\n${table("Route | On time, %", rows)}\n\nTrams were on time more often than buses.`), {
        title,
        measure: "Services on time, %",
        rows,
        strong,
      });
  {
    const rows: [string, string][] = [
        ["Trams", "81"],
        ["Night buses", "62"],
        ["School buses", "62"],
        ["Ferries", "70"],
      ],
      q = await buses("Trams were on time more often, 81% against 62% of buses", ["Trams", "Night buses"], rows);
    is("of two rows with one number and one name in the title neither is dark by itself", dark(q) === "Trams", dark(q));
    const named = await buses("Trams were on time more often, 81% against 62% of night buses", ["Trams", "Night buses"], rows);
    is("one that the title names in full is dark", dark(named) === "Trams, Night buses", dark(named));
    const apart = await buses(
      "Trams were on time more often, 81% against 62% of buses",
      ["Trams", "Night buses"],
      [
        ["Trams", "81"],
        ["Night buses", "62"],
        ["School buses", "66"],
        ["Ferries", "70"],
      ],
    );
    is("and so is one whose number is its own", dark(apart) === "Trams, Night buses", dark(apart));
  }
  {
    const rows: [string, ...string[]][] = [
        ["Year 7", "44", "46", "10"],
        ["Year 9", "38", "8", "54"],
        ["Year 11", "9", "30", "61"],
      ],
      lunches = async (title: string) => {
        const q = ask(
          await wrote(
            `# Lunch\n\nShare of each year's lunches, %.\n\n${table("Year | Hot meal | Packed | Bought out", rows)}\n\nBought out went from 10% to 61%.`,
          ),
          {
            kind: "whole",
            title,
            measure: "Share of each year's lunches, %",
            across: ["Hot meal", "Packed", "Bought out"],
            rows,
            strong: ["Year 11"],
          },
        );
        if (!q.g) return q.cant;
        const G = read(q.g);
        return marksOf(G)
          .filter((m) => toldParts(G).has(partKey(G, m)))
          .map((m) => partKey(G, m))
          .join(", ");
      };
    const under = await lunches("Year 11 bought 61% of lunches out; hot meals fell under 10%");
    is("a bound in the title is about no part that happens to have that number", under === "Year 11|Bought out", under);
    const both = await lunches("Year 11 bought 61% of lunches out, Year 7 only 10%");
    is("a number that the title gives for a part still is", both === "Year 7|Bought out, Year 11|Bought out", both);
  }
});
