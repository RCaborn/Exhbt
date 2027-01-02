import { test } from "@playwright/test";
import { readAll } from "../lib/graphs/read-all";
import { is } from "./graphs";

/** A row that was done over again, and a write-up that counts it once: the repeat goes and the first one stays. */
test("a row that was done over again, and a write-up that counts it once", async () => {
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) }),
    rack = (over: string[]) =>
      [
        "tile,ash,run",
        "T15,30,0",
        "T16,30,0",
        "T17,30,1.6",
        ...over,
        "T18,30,4.1",
        "T19,40,0",
        "T20,40,2.5",
        "T21,40,8.4",
        "T22,50,6.7",
        "T23,50,9.9",
        "T24,50,10.4",
        "T25,60,12",
      ].join("\n"),
    gone = async (over: string[], said: string) => {
      const t = (
        await readAll([file("report.md", `# Glazes\n\nI fired the tiles once and measured each run.\n\n${said}\n`), file("rack.csv", rack(over))])
      ).tables.find((q) => q.from.file === "rack.csv")!;
      return t.left.map((l) => l.name).join("|");
    };
  for (const [over, said, want] of [
    [["T17 redo,30,11.5"], "One tile stuck to the shelf, and the repeat of T17 is not counted.", "T17 redo"],
    [["T17 repeat,30,11.5"], "T17\u2019s repeat was left out.", "T17 repeat"],
    [["T17 (repeat),30,11.5"], "The second go of T17 was left out.", "T17 (repeat)"],
    [["T17 redo,30,11.5", "T20 redo,40,3.1"], "The repeats of T17 and T20 are not used.", "T17 redo|T20 redo"],
    [[], "The repeat of T17 is not counted.", ""],
    [["T17 redo,30,11.5"], "I left out T17 because its glaze ran off the edge.", "T17"],
    [["T17 redo,30,11.5"], "I left out T17 redo because its glaze ran off the edge.", "T17 redo"],
  ] as const) {
    const got = await gone([...over], said);
    is(`"${said}" leaves out ${want || "nothing"}`, got === want, got || "nothing");
  }
});
