import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { figure } from "../components/graphs/draw/figure";
import { fill } from "../components/graphs/draw/text";
import { Graph } from "../components/graphs/draw/scene";
import { type Checked } from "../components/graphs/draw";
import { rowsOf } from "../lib/graphs/forms/pyramid";
import { step } from "../lib/graphs/forms/pyramid-read";
import * as Z from "./fixtures/graphs/cases/zo-pyramid";
import { drawn, inView, keeps, material, seen, type Keep } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The form `pyramid`: two groups back to back down the same steps, in every shape a file has them, and the tables that only look like one. */
test("the pyramid form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const form = formOf("pyramid")!,
    title = (g: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    rows = (g: Checked) => rowsOf(new Graph(g.recipe, g.data!));
  const all: Record<string, Checked> = {};
  /** Every dot of every row, counted off the picture itself. */
  const dots = (g: Checked, w: number): number => {
    let n = 0;
    const h = figure(g, [w], { id: "d" }).html.replace(/<g class="gx-till-finding">[\s\S]*?<\/g>/g, "");
    for (const m of h.matchAll(/stroke-dasharray:([\d.]+) ([\d.]+)" d="([^"]*)"/g))
      for (const l of m[3]!.matchAll(/h(-?[\d.]+)/g)) n += Math.round(Number(l[1]) / (Number(m[1]) + Number(m[2])) + 0.6);
    return n;
  };
  type Case = { set: Z.Set1; title: string; strong?: string[]; n: number; keep?: Keep; steps: number };
  const CASES: Record<string, Case> = {
    isle: { set: Z.isle(), title: "In their early twenties there are 44 men to 31 women", strong: ["20-24"], n: 3010, steps: 19 },
    valley: { set: Z.valley(), title: "People aged 60 or over have nearly doubled since 1981", n: 121800, steps: 9 },
    bands: { set: Z.bands(), title: "From Band 8b up, men outnumber women two to one", strong: ["Band 8b", "Band 9"], n: 630, steps: 9 },
    goals: { set: Z.goals(), title: "The team conceded 19 goals in the last 15 minutes and scored 5", n: 107, steps: 6 },
    town: { set: Z.town(), title: "At 75 and over there are 1,180 women and 760 men", n: 16260, steps: 7 },
    trick: { set: Z.trick(), title: "A quarter of patients are in their 20s", n: 4901, steps: 9 },
    shares: { set: Z.shares(), title: "52.7% of the men were aged 25 to 44", n: 200, steps: 7 },
    club: { set: Z.club(), title: "The women are younger than the men", n: 240, steps: 12, keep: { spare: ["edit"] } },
    answers: {
      set: Z.answers(),
      title: "59 of 99 night staff disagreed that they are listened to",
      strong: ["Strongly disagree", "Disagree"],
      n: 214,
      steps: 5,
    },
    years: { set: Z.years(), title: "Women outnumber men from about 60", n: 0, steps: 19, keep: { spare: ["edit"] } },
    nation: { set: Z.nation(), title: "Women outnumber men at 80 and over", n: 0, steps: 19, keep: { spare: ["edit"] } },
  };
  // Spared the edit: a row a person and single years have no cell for a step, and no one age can turn who is ahead at 80 and over.
  for (const [k, c] of Object.entries(CASES)) {
    const m = await material(...c.set),
      g = drawn("pyramid", m, { title: c.title, ...(c.strong ? { strong: c.strong } : {}) });
    is(`${k}: its own title stands`, title(g) === c.title, title(g));
    if (!g) continue;
    all[k] = g;
    keeps(k, g, c.keep ?? {});
    const R = rows(g),
      sum = Math.round(R.reduce((n, r) => n + r.a + r.b, 0));
    is(`${k}: every row is a step, and none is a total`, R.length === c.steps, R.map((r) => r.name).join(" "));
    if (c.n) is(`${k}: nobody is lost or counted twice`, sum === c.n, sum);
    for (const w of [340, 720]) {
      is(`${k}: at most forty words in view at ${w}`, inView(g, w) <= 40, inView(g, w));
      const u = Number(/A dot is ([\d,]+) /.exec(seen(g, w))?.[1]?.replace(/,/g, "") ?? 1),
        want = R.reduce((n, r) => n + Math.max(r.a > 0 ? 1 : 0, Math.round(r.a / u)) + Math.max(r.b > 0 ? 1 : 0, Math.round(r.b / u)), 0);
      if (k !== "shares" && k !== "town")
        is(`${k}: a dot for each, counted off the picture at ${w}`, dots(g, w) === want, `${dots(g, w)} of ${want}`);
      is(`${k}: nothing below nothing is written at ${w}`, !/[-\u2212]\d/.test(seen(g, w).replace(/\d-\d/g, "")), seen(g, w).slice(0, 300));
    }
  }
  is(
    "trick: it is said that the minus signs were the spreadsheet's",
    !!all["trick"]?.recipe.notes?.some((n) => /below nothing/.test(n)),
    all["trick"]?.recipe.notes?.join(" | "),
  );
  is(
    "town: uneven steps are told",
    !!all["town"]?.recipe.notes?.some((n) => /different lengths/.test(n)) && /Taller rows/.test(seen(all["town"]!)),
    all["town"]?.recipe.notes?.join(" | "),
  );
  is("shares: each side's own hundred is said", /its own side/.test(seen(all["shares"]!)), seen(all["shares"]!));
  is("valley: the earlier date is the line", /The line is 1981/.test(seen(all["valley"]!)), seen(all["valley"]!));
  is("isle: women stand on the left, as the file has them first", rows(all["isle"]!)[4]!.a === 31, rows(all["isle"]!)[4]!.a);

  /* titles a student might write: 1 is true and stays, 0 is false and gives way */
  const TRY: Record<string, [string, 0 | 1][]> = {
    isle: [
      ["There are more women than men among the over-85s", 1],
      ["The largest age group is 65 to 69, with 293 residents", 1],
      ["21% of residents are 70 or over", 1],
      ["20.8% of the island is 70 or over", 1],
      ["Four in ten residents are under 40", 0],
      ["Men outnumber women in their early twenties", 1],
      ["Women outnumber men in their early twenties", 0],
      ["The largest age group is 40 to 44", 0],
      ["Two women for every man at 85 and over", 1],
      ["Three men for every woman at 90 and over", 0],
      ["40% of residents are 65 or over", 0],
      ["There are 19 women aged 90 or over and 6 men", 1],
      ["There are 19 men aged 90 or over and 6 women", 0],
      ["There are 91 residents aged over 90", 0],
    ],
    bands: [
      ["Women are 77% of the staff", 1],
      ["Women hold two thirds of Band 7 posts", 1],
      ["Band 5 is the largest band", 1],
      ["Band 2 is the largest band", 0],
      ["Men outnumber women in Band 8b and above", 1],
      ["Men outnumber women in every band", 0],
      ["Women outnumber men in Band 9", 0],
      ["Five of the six people in Band 9 are men", 1],
      ["Women are 60% of the staff", 0],
      ["Men are 77% of the staff", 0],
    ],
    goals: [
      ["The team conceded 19 of its 60 goals after 75 minutes", 1],
      ["In the final 15 minutes it conceded nearly four times what it scored", 1],
      ["The team conceded 12 goals in the last 15 minutes", 0],
      ["The team scored 47 goals and conceded 60", 1],
      ["The team scored 60 goals and conceded 47", 0],
      ["Most goals came in the first half", 0],
    ],
    valley: [
      ["The valley has 17,600 more people aged 60 or over than in 1981", 1],
      ["People aged 60 or over have trebled since 1981", 0],
      ["There are 38,800 people aged 60 or over, up from 21,200", 1],
      ["The number under 20 fell from 38,200 to 23,600", 1],
      ["The number under 20 rose since 1981", 0],
    ],
    answers: [
      ["Night staff disagreed three times as often as day staff", 1],
      ["Most day staff agreed that they are listened to", 1],
      ["Most night staff agreed that they are listened to", 0],
      ["73 of the 115 day staff agreed or strongly agreed", 1],
    ],
    desk: [
      ["There are more under-5s than over-85s", 1],
      ["Women outnumber men at every age over 70", 1],
      ["There are fewer men than women over 85", 1],
      ["There are fewer women than men over 85", 0],
      ["Among patients aged 90 and over, women outnumber men by more than two to one", 1],
      ["Women are 51% of the list", 1],
      ["Men are 51% of the list", 0],
      ["Nearly two thirds of patients aged 85 or over are women", 1],
      ["From 70 there are 184 more men than women", 0],
    ],
    club: [
      ["The men are older than the women", 1],
      ["The men are younger than the women", 0],
      ["The women are older than the men", 0],
    ],
    town: [
      ["The town has 16,260 residents", 1],
      ["61% of those aged 75 or over are women", 1],
      ["Men outnumber women at 75 and over", 0],
    ],
    shares: [
      ["45.5% of the women were aged 25 to 44", 1],
      ["45.5% of the men were aged 25 to 44", 0],
    ],
    nation: [
      ["There are 2.3 million women aged 80 or over", 1],
      ["There are 2.3 million men aged 80 or over", 0],
      ["The country has 65 million people", 0],
      ["Men outnumber women at 80 and over", 0],
    ],
  };
  for (const [k, list] of Object.entries(TRY)) {
    const m = await material(...(k === "desk" ? Z.desk() : CASES[k]!.set));
    for (const [t, ok] of list) {
      const g = drawn("pyramid", m, { title: t }),
        was = title(g);
      is(`${k}: "${t}" ${ok ? "stands" : "gives way"}`, (was === t) === !!ok, was);
      if (g && !g.recipe.misses.length) keeps(`${k}/${t}`, g, { spare: ["edit"] });
    }
  }

  is(
    "valley: a fall is drawn as those who went",
    await (async () => {
      const g = drawn("pyramid", await material(...Z.valley()), { title: "The number under 20 fell from 38,200 to 23,600" });
      return !!g && /the fall since/.test(seen(g));
    })(),
  );

  /* messier files: what is left out, put right or left aside is said */
  const SAID: Record<string, RegExp> = {
      unknown: /7 recorded as .Unknown. aren.t drawn/,
      excel: /05-Sep.*5\u20139/,
      threeyears: /Only 2021 is drawn/,
    },
    OUT = ["regions", "codes", "wealth"];
  for (const [k, [rows1, text, t]] of Object.entries(Z.MESSY)) {
    const m = await material(`${k}.csv`, rows1, text);
    if (OUT.includes(k)) {
      is(
        `${k}: no pyramid is offered`,
        m.tables.every((x) => !form.offers(x, m).length),
      );
      continue;
    }
    const g = drawn("pyramid", m, { title: t });
    is(`${k}: "${t}" stands`, title(g) === t, title(g));
    if (g) {
      all[k] = g;
      keeps(k, g, { spare: ["edit"] });
      if (SAID[k]) is(`${k}: it says what was done`, !!g.recipe.notes?.some((n) => SAID[k]!.test(n)), g.recipe.notes?.join(" "));
    }
  }

  /* tables that aren't one */
  for (const [k, d] of Object.entries(Z.NOT)) {
    const m = await material(...d);
    is(
      `${k}: no pyramid is offered`,
      m.tables.every((t) => !form.offers(t, m).length),
      JSON.stringify(m.tables.flatMap((t) => form.offers(t, m))),
    );
  }
  for (const [k, [r, t]] of Object.entries(Z.NEAR)) {
    const m = await material(`${k}.csv`, r, `# A study\n\n${t}`);
    is(
      `${k}: no pyramid is offered`,
      m.tables.every((x) => !form.offers(x, m).length),
      JSON.stringify(m.tables.flatMap((x) => form.offers(x, m))),
    );
  }
  {
    const m = await material(
      "quiet.csv",
      [["Age", "Women", "Men"], ...["0-9", "10-19", "20-29", "30-39", "40-49", "50+"].map((a, i): Z.Cell[] => [a, 140 + i * 21, 150 + i * 9])],
      "# A study\n\nWomen were 53% of each older age group.",
    );
    is(
      "quiet: counts over a hundred are counts, whatever per cent is said of them",
      m.tables.some((x) => form.offers(x, m).length > 0),
    );
  }
  /* how a step is read */
  for (const [raw, lo, hi] of [
    ["0-4", 0, 4],
    ["85+", 85, null],
    ["Under 5", null, 5],
    ["90 and over", 90, null],
    ["75 to 79", 75, 79],
    ["65\u201374 years", 65, 74],
  ] as [string, number | null, number | null][]) {
    const q = step(raw);
    is(`"${raw}" is read as a step`, !!q && (lo === null || q.lo === lo) && (hi === null || q.hi === hi), JSON.stringify(q));
  }
});
