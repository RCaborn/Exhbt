import { test } from "@playwright/test";
import { is } from "./graphs";
import { namesIn } from "../lib/graphs/forms/kit";
import { byCode } from "../lib/graphs/forms/told-apart";
import { readAll } from "../lib/graphs/read-all";

/** A workbook's own key, "type | tape" over "1 | A - insignia cloth", gives the codes of the column it names their names. All made up. */
test("A workbook's own key, 'type | tape' over '1 | A - insignia cloth', gives the codes of the column it names their names", async () => {
  const file = (name: string, s: string) => ({ name, bytes: new TextEncoder().encode(s) }),
    RACK = ["patch,type,days", ...Array.from({ length: 24 }, (_, i) => `${i + 1},${(i % 3) + 1},${20 + ((i * 7) % 31)}`)].join("\n"),
    levels = async (key: string, data = RACK, col = "type") =>
      ((await readAll([file("report.md", "# Rack\n\nI timed three tapes on a rack.\n"), file("rack.csv", data), file("key.csv", key)])).tables
        .find((t) => t.n > 12)!
        .cols.find((c) => c.name === col)?.levels ?? []) as string[];
  const same = (a: readonly string[], b: readonly string[]): boolean => a.join("|") === b.join("|");

  const long = await levels('type,tape\n1,"A - insignia cloth, acrylic glue"\n2,"B - woven repair tape, rubber glue on both"\n3,C - clear film\n');
  is(
    "each code is called what the key calls it, all of them cut alike",
    same(long, ["A - insignia cloth", "B - woven repair tape", "C - clear film"]),
    long.join("|"),
  );
  const noted = await levels("type,tape\n1,Insignia cloth\n2,Woven tape\n3,Clear film\nrack checked daily,\n");
  is("a remark under the key is no code", same(noted, ["Insignia cloth", "Woven tape", "Clear film"]), noted.join("|"));
  const wide = await levels("type,glue,tape\n1,acrylic,Insignia cloth\n2,rubber,Woven tape\n3,rubber,Clear film\n");
  is("the name is the first column of words that are each their own", same(wide, ["Insignia cloth", "Woven tape", "Clear film"]), wide.join("|"));

  const other = await levels("kind,tape\n1,Insignia cloth\n2,Woven tape\n3,Clear film\n");
  is("a key of another column says nothing of this one", same(other, ["1", "2", "3"]), other.join("|"));
  const short = await levels("type,tape\n1,Insignia cloth\n2,Woven tape\n");
  is("a code the key doesn't have: none of them is renamed", same(short, ["1", "2", "3"]), short.join("|"));
  const twice = await levels("type,glue\n1,Acrylic\n2,Rubber\n3,Rubber\n");
  is("two codes with one name keep their codes", same(twice, ["1", "2", "3"]), twice.join("|"));
  const steps = await levels("type,load\n1,Low\n2,Medium\n3,High\n");
  is("names with a size in them stand in their order", same(steps, ["Low", "Medium", "High"]), steps.join("|"));

  const people = ["student,score", ...Array.from({ length: 24 }, (_, i) => `${(i % 3) + 1},${40 + ((i * 7) % 31)}`)].join("\n"),
    own = await levels("student,name\n1,Hanna Vogel\n2,Tom Ashby\n3,Priya Nair\n", people, "student");
  is("nobody's own name is taken from a key", !/Hanna|Ashby|Nair/.test(own.join("|")), own.join("|"));

  /* What looks like one and isn't. */
  const typesOf = async (key: string, data: string, col: string, said = "I counted.") => {
    const c = (await readAll([file("report.md", `# Work\n\n${said}\n`), file("rack.csv", data), file("key.csv", key)])).tables
      .find((t) => t.from.file === "rack.csv")!
      .cols.find((q) => q.name === col)!;
    return `${c.type}${c.ordered ? " in order" : ""}${c.num ? " with its numbers" : ""}: ${(c.levels ?? []).join("|")}`;
  };
  const results = await typesOf("club,visits\nChess,12\nDrama,22\n", "club,visits\nChess,12\nDrama,22\nChess,12\n", "visits");
  is("two clubs and their visits are results: a 12 isn't called Chess", /^number/.test(results), results);
  const before = await typesOf("visits,club\n12,Chess\n22,Drama\n", "day,visits\n1,12\n2,22\n3,12\n", "visits");
  is("nor where the visits stand first", /^number/.test(before), before);
  const once = await typesOf("plot,crop\n1,Barley\n2,Oats\n3,Beans\n", "plot,yield\n1,5.1\n2,4.4\n3,3.9\n", "plot");
  is("codes that come once in the data are no groups", !/Barley/.test(once), once);
  const weeks = await typesOf(
    "week,date\n1,3 October\n2,10 October\n3,17 October\n",
    ["week,moths", ...Array.from({ length: 18 }, (_, i) => `${(i % 3) + 1},${10 + ((i * 7) % 13)}`)].join("\n"),
    "week",
  );
  is("weeks stay weeks", !/October/.test(weeks), weeks);

  /* Order, where the names have one. */
  const pots = (col: string) => [`${col},height`, ...Array.from({ length: 24 }, (_, i) => `${(i % 3) + 1},${20 + ((i * 7) % 31)}`)].join("\n"),
    doses = await typesOf("feed,what\n1,Seaweed 10 ml\n2,Seaweed 20 ml\n3,Seaweed 40 ml\n", pots("feed"), "feed");
  is(
    "names that climb stand in their order, and have no size to average",
    doses === "group in order: Seaweed 10 ml|Seaweed 20 ml|Seaweed 40 ml",
    doses,
  );
  const marks = await typesOf("rating,meaning\n1,Dull\n2,Bearable\n3,Lovely\n", pots("rating"), "rating");
  is("ratings keep their numbers beside their names", marks === "group in order with its numbers: Dull|Bearable|Lovely", marks);

  /* What the write-up calls them. */
  const sites = "site,name\n1,Long Meadow\n2,Mill Lane\n3,Top Field\n",
    spoken = await typesOf(sites, pots("site"), "site", "Site 3 had the most bees, against 9 at site 1."),
    unspoken = await typesOf(sites, pots("site"), "site", "Top Field had the most bees.");
  is("a write-up that says site 3 keeps its number", !/Meadow/.test(spoken), spoken);
  is("one that says Top Field gets the names", unspoken === "group: Long Meadow|Mill Lane|Top Field", unspoken);
  const whoever = await typesOf("code,name\n1,Hanna Vogel\n2,Tom Ashby\n3,Priya Nair\n", pots("code"), "code");
  is("under a bare code a name may be anybody's", !/Vogel/.test(whoever), whoever);

  for (const head of ["id", "ID", "pid", "respondent", "nurse"]) {
    const who = await typesOf(`${head},name\n1,Hanna Vogel\n2,Tom Ashby\n3,Priya Nair\n`, pots(head), head);
    is(`nobody's own name comes in under "${head}"`, !/Vogel/.test(who), who);
  }

  /* Such names are said by their codes. */
  const tapes = ["A - polyester insignia cloth", "B - woven repair tape", "C - clear film tape"],
    said = (title: string, names: readonly string[] = tapes): string =>
      namesIn(names, title)
        .map((n) => n.slice(0, 1))
        .join("");
  is(
    "by their codes, though tape is a word of two others",
    said("Tape A still held 92% of patches at 90 days, C none") === "AC",
    said("Tape A still held 92% of patches at 90 days, C none"),
  );
  is(
    "one by its code and one by its words",
    said("Tape A held on, the clear film tape didn't") === "AC",
    said("Tape A held on, the clear film tape didn't"),
  );
  is(
    "an A that opens the title is the article",
    !said("A patch of clear film tape came off first").includes("A"),
    said("A patch of clear film tape came off first"),
  );
  is("whose it is", said("B's patches lasted twice as long as C's") === "BC", said("B's patches lasted twice as long as C's"));
  is(
    "the code may stand behind",
    said("Tape A held on", ["Insignia cloth (A)", "Woven tape (B)"]) === "I",
    said("Tape A held on", ["Insignia cloth (A)", "Woven tape (B)"]),
  );
  is("a letter in a word or before a dash is no code", !byCode(["C - clear", "D - dark"], "Vitamin C-rich plots grew more, by CD4 count").length);
  is("names without codes are found as before", namesIn(["Red clover", "White clover"], "Red clover set more seed").join() === "Red clover");
});
