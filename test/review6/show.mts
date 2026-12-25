/** What a reader meets in the cases named, word for word: tsx test/review6/show.mts C1,R5 */
import { report, run, shades, type Case } from "./kit";
const only = (process.argv[2] ?? "").split(",");
for (const f of [
  "cells",
  "circles2",
  "dollar4",
  "dollar5",
  "first",
  "lines1",
  "lines2",
  "lines2b",
  "more1",
  "more2",
  "more3",
  "more4",
  "more5",
  "rows1",
  "rows2",
  "words1",
  "words2",
  "words3",
])
  for (const c of (await import(`./${f}`)).default as Case[]) {
    if (!only.includes(c.id)) continue;
    const { d } = await run(c);
    console.log(`\n${c.id}  ${c.why}; ${d.show} comes first`);
    for (const q of ["plain", "every"] as const) {
      const g = d[q];
      if (g) console.log(`-- ${q}\n   ${report(g).join("\n   ")}\n   dark  : ${shades(g).strong.join(" / ")}`);
    }
  }
