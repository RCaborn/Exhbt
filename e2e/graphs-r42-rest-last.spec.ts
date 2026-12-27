import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { isRest } from "../lib/graphs/asked-numbers";
import { is } from "./graphs";
import { ask, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-rest-last", async () => {
  /** What gathers up the rest stands last, however large it is. Every project here is made up. */

  for (const [name, yes] of [
    ["Other 14 villages", true],
    ["The other 6", true],
    ["All others (31)", true],
    ["Other (9 flavours)", true],
    ["Remaining 12 flavours", true],
    ["20 others", true],
    ["11 other flavours", true],
    ["Other Side", false],
    ["Other people's money", false],
    ["Rest home", false],
    ["12 Other Street", false],
    ["Remaining balance", false],
    ["Restaurant 12", false],
  ] as const)
    is(`"${name}" ${yes ? "is" : "isn't"} what is left over`, isRest(name) === yes);

  const try1 = async (last: string) => {
      const rows = [
        [last, "212"],
        ["Vanilla", "96"],
        ["Mint", "71"],
        ["Rhubarb", "40"],
        ["Fig", "12"],
      ] as [string, string][];
      return ask(
        await wrote(`# Ices\n\n| Flavour | Tubs |\n|---|---|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n\nVanilla sold 96 tubs.`),
        {
          title: "Vanilla was the best seller, 96 tubs",
          measure: "Tubs sold in August",
          rows,
          strong: ["Vanilla"],
        },
      );
    },
    order = (q: Awaited<ReturnType<typeof try1>>, names: string[]): string => {
      const svg = q.g ? layout(q.g, 720, { id: "q" }).svg.replace(/\u00a0/g, " ") : "",
        high = (n: string): number => Number(new RegExp(` y="([\\d.]+)"[^>]*>${n}<`).exec(svg)?.[1] ?? NaN);
      return [...names].sort((a, b) => high(a) - high(b)).join(", ");
    };
  {
    const q = await try1("Other 14 flavours");
    is(
      "it stands under the smallest that has a name",
      order(q, ["Vanilla", "Other 14 flavours", "Fig"]) === "Vanilla, Fig, Other 14 flavours",
      order(q, ["Vanilla", "Other 14 flavours", "Fig"]) + q.cant,
    );
  }
  {
    const q = await try1("Other Side Mix");
    is(
      "a thing with such a name stands where its size puts it",
      order(q, ["Vanilla", "Other Side Mix", "Fig"]) === "Other Side Mix, Vanilla, Fig",
      order(q, ["Vanilla", "Other Side Mix", "Fig"]) + q.cant,
    );
  }
});
