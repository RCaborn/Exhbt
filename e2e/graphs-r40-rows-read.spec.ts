import { test } from "@playwright/test";
import { is as says } from "./graphs";
import { headed, readCsv } from "../lib/graphs/read";
import { readAll } from "../lib/graphs/read-all";
import { toTable } from "../lib/graphs/table";
import { ask } from "./fixtures/graphs/cases/r15-asked-kit";
import { file } from "./fixtures/graphs/cases/book";

/**
 * Round 40, the rows under the headings: a heading typed again, notes at the foot, a name given once for a block of rows, a name on a line of its own over each group. Each
 * beside a file that looks like it and stays as it was. Every file here is made up.
 */
test("round 40, the rows under the headings", async () => {
  const is = (name: string, ok: boolean, got?: unknown) => says(name, ok, typeof got === "string" ? got : JSON.stringify(got)),
    lines = (...l: string[]) => l.join("\n"),
    csv = (...l: string[]) => readCsv(lines(...l), "a.csv")[0]!,
    col = (t: { head: string[]; rows: string[][] }, name: string) => t.rows.map((r) => r[t.head.indexOf(name)] ?? "?").join(",");

  /* A short last row after a gap, whose readings are missing. */
  {
    const t = csv("site,newts,by", ...Array.from({ length: 9 }, (_, i) => `S${i},${3 + i},Jo`), "", "Mill pond,,Sam");
    is("a site nobody could count is a site", t.rows.length === 10, t.rows.at(-1));
  }
  /* A name over the headings, and the next name over the headings again. */
  {
    const day = (k: number) => ["Mon", "Tue", "Wed", "Thu"].map((d, i) => `${d},${30 + ((i * 7 + k) % 11)},${9 + ((i + k) % 5)}`),
      t = csv("Stall one", "day,cups,cakes", ...day(1), "Stall two", "day,cups,cakes", ...day(4), "Stall three", "day,cups,cakes", ...day(6));
    is(
      "each stall's days are its own",
      t.rows.length === 12 && col(t, "group") === ["one", "two", "three"].flatMap((s) => Array(4).fill(`Stall ${s}`)).join(),
      t,
    );
    // The opposite: a title over a table whose headings come again without a name of their own.
    const u = csv("What the stall sold", "day,cups,cakes", ...day(1), "day,cups,cakes", ...day(4));
    is("a title is no stall", u.rows.length === 8 && !u.head.includes("group"), u);
  }
  /* Two who never came, one of them on the first line. */
  {
    const came = (l: string[], k: number) => l.map((s, i) => `${s},y,${9 + ((i * 4 + k) % 7)}`),
      t = csv("name,came,score", "Alice,,", ...came(["Bob", "Cara", "Dan"], 1), "Eve,,", ...came(["Fay", "Gus", "Hal"], 3));
    is("somebody with an empty line is no group of the others", !t.head.includes("group"), t);
    const u = csv("name,came,score", "Monday club:,,", ...came(["Bob", "Cara", "Dan"], 1), "Friday club:,,", ...came(["Fay", "Gus", "Hal"], 3));
    is("a name with a colon is", col(u, "group").startsWith("Monday club,Monday club"), u);
  }
  /* A name written once over its block, where one of the block has no reading. */
  {
    const t = csv("Block,Feed,Yield", "A,None,4.1", ",N,5.2", ",P,4.8", "B,None,3.9", ",N,", ",P,4.6", "C,None,4.4", ",N,5.0", ",P,5.1");
    is("a plot that failed still has its block", col(t, "Block") === "A,A,A,B,B,B,C,C,C", t);
    // "None" is the group that got none, on each of its rows.
    const u = toTable(csv("Primer,Coat,Score", "None,Oil,1.5", ",Gloss,2.5", ",Wax,3", "Zinc,Oil,2.5", ",Gloss,3.5", ",Wax,4"), "T1", [])!;
    is("none is a primer when it is one of two", u.cols[0]!.type === "group" && u.cols[0]!.levels?.join() === "None,Zinc", u.cols[0]);
  }
  /* What was worked out, under the table. */
  {
    const rows = Array.from({ length: 6 }, (_, i) => `${10 + i * 5},${1 + i / 10},${1.2 + i / 10}`),
      t = csv("length,first,second", ...rows, "", "Slope =,0.02,", "R =,0.99,");
    is("a slope under the readings is none of them", t.rows.length === 6 && !!t.over?.some((s) => /Slope/.test(s)), t);
    const u = csv("length,first,second", ...rows, "Slope =,0.02,");
    is("with no gap over it, it stays", u.rows.length === 7, u.rows.at(-1));
  }
  /* The heading once more. */
  {
    const a = csv("tree,girth,height", "T1,59,10", "T2,91,11", "T3,80,9", "tree,girth,height", "T4,70,8", "T5,66,7");
    is("a heading typed again further down is no row", a.rows.length === 5 && !!a.notes?.some((n) => /typed once more/.test(n)), a);
    const b = csv("word,said,heard", "tree,9,10", "word,4,11", "girth,8,9", "height,7,8");
    is("a row that shares a word with the headings is one", b.rows.length === 4 && !b.notes, b);
  }
  /* Notes under a CSV, whose commas made cells of them. */
  {
    const eggs = Array.from({ length: 9 }, (_, i) => `${i + 1},${20 + i},${5 + i / 10}`),
      a = csv("week,eggs,feed_kg", ...eggs, "", "Note: hens moved on 3 May, feed changed, so week 7 is odd");
    is("a note under the table is no week", a.rows.length === 9 && /hens moved/.test(a.over?.join(" ") ?? ""), a);
    const b = csv("week,eggs,feed_kg", ...eggs, "", "some of these were counted by Sam, others by Jo, all at noon");
    is("nor is a sentence after a blank row", b.rows.length === 9, b.rows.at(-1));
    // The opposites: a last week when nothing could be weighed, and a second part after a blank row.
    const c = csv("week,eggs,feed_kg", ...eggs, "10,none,not weighed");
    is("a last week without numbers is a week", c.rows.length === 10 && !c.notes, c.rows.at(-1));
    const d = csv("week,eggs,feed_kg", ...eggs, "", "10,31,6.1", "11,30,6.0");
    is("so is one after a blank row", d.rows.length === 11 && !d.notes, d.rows.length);
  }
  /* A name given once for the rows under it. */
  {
    const days = ["Mon", "Tue", "Wed"],
      a = csv("site,day,bags", ...["Pier", "Cove", "Dunes"].flatMap((s, k) => days.map((d, i) => `${i ? "" : s},${d},${3 * k + i + 1}`)));
    is(
      "a site written once stands for its days",
      col(a, "site") === "Pier,Pier,Pier,Cove,Cove,Cove,Dunes,Dunes,Dunes" && a.notes?.length === 1,
      col(a, "site"),
    );
    const b = csv(
      "site,day,bags",
      ...["Pier", "Cove", "Dunes"].flatMap((s, k) => [...days.map((d, i) => `${i ? "" : s},${d},${3 * k + i + 1}`), "Subtotal,,9"]),
    );
    is(
      "and a subtotal between them stays a subtotal",
      col(b, "site").startsWith("Pier,Pier,Pier,Subtotal,Cove") && toTable(b, "T1", [])!.n === 9,
      col(b, "site"),
    );
    // The opposites: a remark beside some of the rows, and a name that somebody forgot.
    const c = csv("seen,day,bags", "gulls,1,4", ",2,5", ",3,7", "seal,4,6", ",5,3", ",6,8");
    is("a remark beside a row is about that row", col(c, "seen") === "gulls,,,seal,,", col(c, "seen"));
    const d = csv("site,day,bags", "Pier,Mon,4", ",Tue,5", "Pier,Wed,7", "Cove,Mon,6", "Cove,Tue,3", "Cove,Wed,8");
    is("a blank among names that are written out is a blank", col(d, "site") === "Pier,,Pier,Cove,Cove,Cove", col(d, "site"));
    // Cells joined down say it by themselves, whatever stands beside them.
    const rows = [
        ["plot", "weight", "by"],
        ["North", "4", "Jo"],
        ["", "7", ""],
        ["South", "5", "Sam"],
        ["", "6", ""],
        ["", "9", "Al"],
      ],
      e = headed(
        rows,
        { kind: "sheet", file: "a.xlsx" },
        { down: (r, c) => (c ? undefined : r === 2 ? { row: 1, name: "North" } : r > 3 ? { row: 3, name: "South" } : undefined) },
      )[0]!;
    is("joined cells stand for all their rows", col(e, "plot") === "North,North,South,South,South", col(e, "plot"));
    is("and a blank in another column stays one", col(e, "by") === "Jo,,Sam,,Al", col(e, "by"));
  }
  /* A name on a line of its own over each group. */
  {
    const pots = (k: number) => Array.from({ length: 4 }, (_, i) => `${i + 1},${10 + 4 * k + i},${5 + i}`),
      text = lines("pot,height_cm,leaves", "Control,,", ...pots(0), "Seaweed feed,,", ...pots(1), "Worm tea,,", ...pots(2)),
      a = readCsv(text, "pots.csv")[0]!;
    is("each pot has the name over its group", a.head.at(-1) === "group" && a.rows.length === 12 && a.rows[5]!.at(-1) === "Seaweed feed", a);
    const m = await readAll([file("pots.csv", text)]);
    is(
      "a line tells the planner what the column is called",
      !!m.grids?.some((g) => g.joined && /^group: Control, Seaweed feed, Worm tea\./.test(g.lines?.[0] ?? "")),
      m.grids?.map((g) => g.name),
    );
    const g = ask(m, {
      kind: "dots",
      title: "Pots fed with worm tea grew tallest",
      measure: "Height, cm",
      oneIs: "pot",
      file: { table: "pots.csv", y: "height_cm", by: "group", how: "average" },
    });
    is("and a graph can be drawn by it", /Worm tea/.test(g.words) && /19\.5/.test(g.words), g.cant || g.words.slice(0, 200));
    const d = readCsv(
      lines("time,temp,cone", "4 March,,", "08:00,168,", "11:00,773,6", "14:00,796,", "5 March,,", "08:00,968,", "11:00,1073,6", "14:00,1096,"),
      "kiln.csv",
    )[0]!;
    is("days on lines of their own are the date", d.head.at(-1) === "date" && d.rows[4]!.at(-1) === "5 March", d);
    // The opposites: names with nothing beside them among the rows, and what comes after a blank row, which no name is over.
    const b = csv("shop,2023,2024", "Bakery,40,44", "Butcher,,", "Chemist,31,30", "Florist,,", "Grocer,52,55", "Tailor,12,11");
    is("shops with no numbers are shops", !b.head.includes("group") && b.rows.length === 6, b.head);
    const c = csv(
      "line,code,sum",
      "Sales,,",
      "Cafe,1,40",
      "Shop,2,30",
      "Tours,3,20",
      "",
      "Costs,,",
      "Wages,4,20",
      "Rent,5,10",
      "Power,6,10",
      "",
      "LEFT OVER,,50",
    );
    is("a sum after a blank row is in no group", c.rows.at(-1)!.at(-1) === "" && c.rows[4]!.at(-1) === "Costs", c.rows);
  }
});
