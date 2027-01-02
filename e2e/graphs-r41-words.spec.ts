import { test } from "@playwright/test";
import { chosen, printed, type EyeAnswer } from "../lib/graphs/eye";
import { keyIn } from "../lib/graphs/key";
import { meanings } from "../lib/graphs/traced";
import { is } from "./graphs";
import { ask, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** A name that lost its last bracket on the way out of a file's own remark, and a line about the small dots in which only the word for them was wrong. */
test("a name that lost its last bracket on the way out of a file's own remark, and a line about the small dots in which only the word for them was wrong", async () => {
  const words = (s: string): string => [...(keyIn(s)?.to ?? new Map<string, string>())].map(([a, b]) => `${a}=${b}`).join(" | ");
  is(
    "a word keeps its own brackets",
    words("grp 1 = L1 (home language), 2 = adult learner") === "1=L1 (home language) | 2=adult learner",
    words("grp 1 = L1 (home language), 2 = adult learner"),
  );
  is(
    "the brackets round the whole key are nobody's",
    words("read on (1=paper 2=screen)") === "1=paper | 2=screen",
    words("read on (1=paper 2=screen)"),
  );
  is(
    "both at once",
    words("shift (1 = day (07:00), 2 = night (19:00))") === "1=day (07:00) | 2=night (19:00)" ||
      !words("shift (1 = day (07:00), 2 = night (19:00))").includes("(07"),
    words("shift (1 = day (07:00), 2 = night (19:00))"),
  );
  is("a bracket that never closes is left behind", words("1 = paper (A4, 2 = screen") === "1=paper | 2=screen", words("1 = paper (A4, 2 = screen"));
  is("an answer and what it means", words("1 = yes (agree), 0 = no") === "1=yes (agree) | 0=no", words("1 = yes (agree), 0 = no"));
  const said = meanings([], "Codes: grp1 = home (from birth), grp2 = learnt later.");
  is("in a sentence of the write-up too", said.get("grp1")?.[0] === "home (from birth)", JSON.stringify([...said]));

  /* ---------- The small dots keep a line of their own ---------- */
  const runs: (string | number)[][] = [["way", "n", "ms"]];
  for (const [way, k] of [
    ["pairs", 9],
    ["set", 2],
  ] as const)
    for (let i = 0; i < 12; i++) runs.push([way, 100, k * 10 + ((i * 7) % 11)]);
  const m = await withFile(
      "timings.csv",
      runs.map((r) => r.map(String)),
      "I timed each way of looking for doubles twelve times on a list of 100 names. The pairwise way took longer: a median of 95 ms against 25 ms for the set. Each timed size was run twelve times.",
    ),
    drawn = ask(m, {
      kind: "dots",
      title: "The pairwise way took longer than the set",
      finding: "The pairwise way took longer.",
      measure: "Time for one check, ms, median",
      file: { table: "timings.csv", y: "ms", x: "way", how: "median", rowIs: "timed size" },
      oneIs: "way",
    });
  is("a graph with its runs behind the medians", !!drawn.g, drawn.cant ?? "");
  if (drawn.g) {
    const lines = () => {
      const p = printed(drawn.g!);
      return [...p.over, ...p.under, ...p.behind].join(" ");
    };
    is("the word the plan chose stands on it", /12 timed sizes behind each median/.test(lines()), lines());
    const look = (quote: string): EyeAnswer => ({
        best: "A",
        why: "",
        pictures: [
          {
            letter: "A",
            told: "The pairwise way took longer.",
            shows: "yes",
            untrue: [{ said: quote, source: "They are twelve runs of one size." }],
          },
        ],
      }),
      list = [{ letter: "A", from: "asked", g: drawn.g }] as Parameters<typeof chosen>[0],
      got = chosen(list, look("12 timed sizes behind each median")),
      now = "g" in got ? printed(got.g) : null,
      all = now ? [...now.over, ...now.under, ...now.behind].join(" ") : "";
    is("the picture stays", !!now, "cant" in got ? got.cant : "");
    is("the dots keep their line, with the plain word", /12 readings behind each median/.test(all), all);
    is("and the wrong word is gone", !/timed size/.test(all), all);
  }
});
