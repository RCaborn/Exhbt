import { test } from "@playwright/test";
import { graphOf, planOf } from "../lib/graphs/graph5";
import { fill } from "../components/graphs/draw/text";
import { is } from "./graphs";

/** With no answer to draw, code chooses no picture and writes no title of its own, however plain the file is: the person is asked. Every project here is made up. */
test("with no answer to draw, code chooses no picture and writes no title of its own, however plain the file is", async () => {
  const enc = new TextEncoder(),
    f = (n: string, t: string) => ({ name: n, bytes: enc.encode(t) }),
    wob = (i: number, k = 1) => ((((i * 7919) % 11) - 5) / 5) * k,
    mean = (l: number[]) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
  type Row = (string | number)[];
  async function go(
    name: string,
    want: string,
    md: (a: (g: string) => string) => string,
    cols: string,
    rows: Row[],
    g: number,
    y: number,
    only?: (r: Row) => boolean,
  ) {
    const a = (k: string) => mean(rows.filter((r) => String(r[g]) === k && (!only || only(r))).map((r) => Number(r[y]))),
      { paper } = await planOf([f("report.md", md(a)), f("data.csv", `${cols}\n${rows.map((r) => r.join(",")).join("\n")}`)]),
      d = graphOf(paper.m, paper, undefined),
      gr = d.show === "none" ? undefined : d[d.show],
      t = gr ? fill(gr.recipe.title, gr.recipe) : "";
    is(`${name}: nothing is drawn that nobody asked for`, d.show === "none" && !t.includes(want), t);
    is(
      `${name}: and the person is asked what they found`,
      d.questions.some((q) => /one sentence/.test(q)),
      d.questions.join(" "),
    );
  }
  const R = (n: number, fn: (i: number) => (string | number)[]) => Array.from({ length: n }, (_, i) => fn(i));
  await go(
    "yeast",
    "without honey and",
    (a) =>
      `# Does honey help dough rise?\n\n## Results\nI baked 36 loaves. Loaves with honey averaged ${a("with honey")} cm and loaves without honey averaged ${a("without honey")} cm in height.`,
    "loaf,recipe,height_cm",
    R(36, (i) => [i + 1, i % 2 ? "with honey" : "without honey", ((i % 2 ? 9 : 7.5) + wob(i, 0.6)).toFixed(1)]),
    1,
    2,
  );
  await go(
    "busk",
    "highest at the station",
    (a) =>
      `# Where should a busker stand?\n\n## Findings\nI counted coins over 30 sessions. Takings averaged £${a("station")} at the station, £${a("market")} at the market and £${a("park")} in the park.`,
    "session,spot,takings_gbp",
    R(30, (i) => [i + 1, ["station", "market", "park"][i % 3]!, ([30, 22, 14][i % 3]! + wob(i, 3)).toFixed(1)]),
    1,
    2,
  );
  await go(
    "soap",
    "at 20 °C to",
    (a) =>
      `# Does hotter water clean better?\n\n## Results\nI washed five cloths at each of four temperatures. The mean stain score fell from ${a("20")} at 20 degrees to ${a("80")} at 80 degrees.`,
    "cloth,temperature_c,stain_score",
    R(20, (i) => [i + 1, 20 * ((i % 4) + 1), (8 - (i % 4) * 1.5 + wob(i, 0.4)).toFixed(1)]),
    1,
    2,
  );
  await go(
    "piano",
    "in the fast group",
    (a) =>
      `# Does slow practice pay off?\n\n## Results\nTwenty pianists practised for six weeks, ten slowly and ten at full speed. By week 6 the slow group made ${a("slow")} mistakes on average and the fast group ${a("fast")}.`,
    "pianist,practice,week,mistakes",
    R(120, (i) => [
      `m${(i % 20) + 1}`,
      i % 2 ? "slow" : "fast",
      Math.floor(i / 20) + 1,
      Math.round(30 - Math.floor(i / 20) * (i % 2 ? 4 : 1) + wob(i, 3)),
    ]),
    1,
    3,
    (r) => r[2] === 6,
  );
  await go(
    "tie",
    "No clear difference in trust,",
    (a) =>
      `# Does a tie make people trust you?\n\n## Results\nForty people scored me out of 100. The average was ${a("tie")} with the tie and ${a("no tie")} with no tie, which is no real difference.`,
    "person,look,trust",
    R(40, (i) => [i + 1, i % 2 ? "tie" : "no tie", Math.round(60 + wob(i, 12) + (i % 2))]),
    1,
    2,
  );
  await go(
    "bus",
    "on route 4",
    (a) =>
      `# Which route runs late?\n\n## Results\nBuses on route 4 were ${a("4")} minutes late on average, and on route 9 they were ${a("9")} minutes late.`,
    "bus,route,delay_min",
    R(40, (i) => [i + 1, i % 2 ? 4 : 9, ((i % 2 ? 8 : 3) + wob(i, 2)).toFixed(1)]),
    1,
    2,
  );
  {
    // Nothing says what A and B are, so nobody writes a title about them.
    const { paper } = await planOf([
        f("report.md", "# Which one is better?\n\nI gave each a score. One did better than the other."),
        f(
          "data.csv",
          `n,version,score\n${R(30, (i) => [i + 1, i % 2 ? "A" : "B", (i % 2 ? 60 : 40) + wob(i, 4)])
            .map((r) => r.join(","))
            .join("\n")}`,
        ),
      ]),
      d = graphOf(paper.m, paper, undefined),
      g = d.show === "none" ? undefined : d[d.show],
      t = g ? fill(g.recipe.title, g.recipe) : "";
    is("letters nobody explains make no title", !/ for A\b/.test(t), t);
  }
  {
    // The middles are level: a title about them would say the graph shows nothing, when nobody has said that.
    const { paper } = await planOf([
        f("report.md", "# Is the new bus quicker?\n\nI timed trips on the old bus and the new bus."),
        f(
          "data.csv",
          `n,bus,time_min\n${R(60, (i) => [i + 1, i % 2 ? "old" : "new", 20 + (Math.floor(i / 2) % 5)])
            .map((r) => r.join(","))
            .join("\n")}`,
        ),
      ]),
      d = graphOf(paper.m, paper, undefined),
      g = d.show === "none" ? undefined : d[d.show],
      t = g ? fill(g.recipe.title, g.recipe) : "";
    is("two that are level aren't set against each other", !/averaged .* and /.test(t) || /No clear/.test(t), t);
  }
  {
    // The write-up's sentence gives a number the picture hasn't got, so it is no title for it.
    const { paper } = await planOf([
        f("report.md", "# Did the reading club help?\n\n## Results\n\nThe mean went from 14.1 words at the start to 21.4 words now."),
        f(
          "data.csv",
          `child,words now\n${R(25, (i) => [`c${i + 1}`, [21, 22, 20, 24, 20][i % 5]!])
            .map((r) => r.join(","))
            .join("\n")}`,
        ),
      ]),
      d = graphOf(paper.m, paper, undefined),
      g = d.show === "none" ? undefined : d[d.show],
      t = g ? fill(g.recipe.title, g.recipe) : "";
    is("a number that isn't drawn makes no title", !/14\.1/.test(t), t);
  }
});
