import { test } from "@playwright/test";
import { is as says } from "./graphs";
import { readCsv } from "../lib/graphs/read";
import { toTable } from "../lib/graphs/table";

/**
 * Round 40, what a sheet works out under its own rows: "SD", "Min" and "n" beneath the marks, an "AVG" with an arrow, a sum that nobody named. The numbers have to come out of
 * the rows over them, so somebody called Max keeps their row. Every file here is made up.
 */
test("round 40, what a sheet works out under its own rows", async () => {
  const is = (name: string, ok: boolean, got?: unknown) => says(name, ok, typeof got === "string" ? got : JSON.stringify(got)),
    A = [70, 62, 59, 67, 53, 71, 52, 66],
    B = [166, 165, 180, 175, 160, 161, 163, 181],
    names = ["Ann", "Bo", "Cy", "Di", "Ed", "Flo", "Gus", "Hal"],
    table = (...foot: string[]) =>
      toTable(readCsv(["who,rest,peak", ...names.map((n, i) => `${n},${A[i]},${B[i]}`), ...foot].join("\n"), "a.csv")[0]!, "T1", [])!,
    n = (...foot: string[]) => table(...foot).n,
    avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length,
    sd = (l: number[]) => Math.sqrt(l.reduce((a, b) => a + (b - avg(l)) ** 2, 0) / (l.length - 1)),
    both = (f: (l: number[]) => number, dp: number) => `${f(A).toFixed(dp)},${f(B).toFixed(dp)}`,
    min = (l: number[]) => Math.min(...l),
    max = (l: number[]) => Math.max(...l);

  is("a block of them under the marks", n(`Mean,${both(avg, 1)}`, `SD,${both(sd, 1)}`, `Min,${both(min, 0)}`, `Max,${both(max, 0)}`, "n,8,8") === 8);
  is("spreads by themselves, where their numbers come out", n(`St dev,${both(sd, 2)}`) === 8);
  is("a lowest and a highest", n(`Min,${both(min, 0)}`, `Max,${both(max, 0)}`) === 8);
  is(
    "an average with an arrow in the last column",
    toTable(
      readCsv(["rest,peak,notes", ...A.map((a, i) => `${a},${B[i]},${i ? "" : "new watch"}`), `${both(avg, 2)},<- avg`].join("\n"), "a.csv")[0]!,
      "T1",
      [],
    )!.n === 8,
  );
  is("a sum that nobody named", n(`,${A.reduce((a, b) => a + b)},${B.reduce((a, b) => a + b)}`) === 8);
  {
    const t = table(`SD,${both(sd, 1)}`, `Max,${both(max, 0)}`);
    is(
      "what was left out is said",
      t.notes.some((q) => q === 'The "SD" and "Max" rows are worked out from the rows over them and are left out.'),
      t.notes,
    );
  }
  {
    const t = toTable(
      readCsv(
        [
          "for,Budget,Spent,Left",
          '"Staff","£12,000","£11,450",£550',
          '"Hall","£3,500","£3,900",(£400)',
          "Print,£800,£620,£180",
          '"Vans","£1,200","£1,310",(£110)',
          '"","£17,500","£17,280",£220',
        ].join("\n"),
        "a.csv",
      )[0]!,
      "T1",
      [],
    )!;
    is("a sum over losses in brackets", t.n === 4, t.notes);
  }
  // What looks like it and is none of it.
  is("a runner called Max", n("Max,58,170") === 9);
  is("Max, over a spread", n("Max,58,170", `SD,${[...A, 58].map(Number) && sd([...A, 58]).toFixed(1)},${sd([...B, 170]).toFixed(1)}`) === 9);
  is("a runner called Max who was as fast as the fastest", n(`Max,${both(max, 0)}`) === 9);
  {
    const at = (head: string, ...l: string[]) => toTable(readCsv([head, ...l].join("\n"), "a.csv")[0]!, "T1", [])!.n;
    is(
      "a no in the seventh week, after six people",
      at("who,weeks,left", "A,1,yes", "B,2,yes", "C,2,no", "D,3,yes", "E,4,no", "F,5,yes", "G,6,no", "H,6,no") === 8,
    );
    is("a letter that other rows have too", at("who,weeks,left", "A,1,y", "B,2,y", "C,2,n", "D,3,y", "E,4,n", "F,5,y", "G,6,n", "H,6,n") === 8);
    is("the south east, whose one number could be a spread", at("place,shops", "N,12", "NE,20", "E,9", "S,6", "SE,6") === 5);
    is("somebody without a name, who is just as old as the average", at("who,age", "Ann,30", "Bo,40", "Cy,50", "Di,40", ",40") === 5);
    is("and a sum without one", at("for,cost", "Paint,30", "Wood,40", "Nails,50", "Hire,40", ",160") === 4);
    is("the middle dose", at("dose,rate", "None,3", "Low,5", "High,9", "Med,5") === 4);
  }
  is("a row without a name whose numbers are its own", n(",58,170") === 9);
  {
    // How far people agree, counted: "SD" is "strongly disagree".
    const t = toTable(readCsv(["answer,men,women", "SA,12,15", "A,20,22", "N,9,8", "D,6,4", "SD,3,2"].join("\n"), "a.csv")[0]!, "T1", [])!;
    is("strongly disagree is an answer", t.n === 5, t.n);
  }
  {
    const t = toTable(readCsv(["statistic,rest,peak", "Mean,62.5,169", "SD,7.4,8.8", "Min,52,160", "Max,71,181"].join("\n"), "a.csv")[0]!, "T1", []);
    is("a table that holds nothing else keeps what it has", (t?.n ?? 0) >= 3, t?.n);
  }
  {
    // "Total food" under the pies and the cakes, and the accounts that look like it.
    const at = (...l: string[]) => toTable(readCsv(["stall,Mon,Tue", ...l].join("\n"), "a.csv")[0]!, "T1", [])!,
      list = at(
        "Pies,40,44",
        "Cakes,30,28",
        "Teas,22,25",
        "Total food,92,97",
        "Cards,12,9",
        "Candles,20,25",
        "Pots,8,11",
        "Total craft,40,45",
        "Grand total,132,142",
      );
    is(
      "a sum half way down and one at the foot",
      list.n === 6 && list.notes.includes('The "Total food" and "Total craft" rows add up the rows over them and are left out.'),
      list.notes,
    );
    const off = at("Pies,40,44", "Cakes,30,28", "Teas,22,25", "Total solids,9,7", "Cards,12,9", "Candles,20,25", "Pots,8,11");
    is("a total that somebody measured", off.n === 7, off.notes);
    const accounts = at(
      "Pies,40,44",
      "Cakes,30,28",
      "Teas,22,25",
      "Total sales,92,97",
      "Flour,12,9",
      "Rent,20,25",
      "Total costs,32,34",
      "Profit,60,63",
    );
    is("accounts that go on from their totals keep them", accounts.n === 8, accounts.notes);
  }
});
