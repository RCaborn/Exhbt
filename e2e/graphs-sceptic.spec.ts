import { test } from "@playwright/test";
import { choose, readAll, settle, type Outcome, type Settled } from "../lib/graphs";
import { figure } from "../components/graphs/draw/figure";
import { type Checked } from "../components/graphs/draw";
import { filesFor } from "./fixtures/graphs/cases/cases3";
import { CASES4 } from "./fixtures/graphs/cases/cases4";
import { CASES5, CASES6, CASES7, RIGHT5, RIGHT6, RIGHT7, WRONG5, WRONG6, WRONG7 } from "./fixtures/graphs/cases/cases5";
import { MORE_RIGHT4, MORE_WRONG4, RIGHT4, WRONG4, answer, titleOf, type Q4 } from "./fixtures/graphs/cases/picks4";
import { is } from "./graphs";

/**
 * The sceptic's 56 projects, each with a true answer and a false or careless one, and twelve more of each on the first 24.
 * A true title has to reach the page as written, with its own graph. A false one may not. Then one check for each thing
 * the sceptic found printed wrongly, so it can't come back.
 */
test("fifty-six made-up projects: true titles are kept and false ones are refused", async () => {
  test.setTimeout(120_000);
  const ms = new Map<string, Settled>();
  for (const c of [...CASES4, ...CASES5, ...CASES6, ...CASES7]) ms.set(c.id, settle(await readAll(filesFor(c))));
  const kept = (o: Outcome) => !!o.graph && ["ai", "ai-repaired"].includes(o.origin) && !o.misses.some((x) => /^title|no title/.test(x.what));
  const why = (o: Outcome) => `${o.origin} "${titleOf(o)}" ${o.misses.map((x) => x.what).join(" | ")}`;
  const good = (l: [string, Q4, string?][]) => {
    for (const [c, q, want] of l) {
      const o = answer(ms.get(c)!, q);
      is(`${c} a true title is kept: ${q.title}`, kept(o) && (want === undefined || titleOf(o) === want), why(o));
    }
  };
  const bad = (l: [string, Q4][]) => {
    for (const [c, q] of l) {
      const o = answer(ms.get(c)!, q);
      is(`${c} a false title is refused: ${q.title}`, !kept(o), why(o));
    }
  };
  good(RIGHT4);
  good(MORE_RIGHT4);
  good(RIGHT5);
  good(RIGHT6);
  // Two true titles of the last set are still turned away, and this says so, so the count can't be read as better than it is.
  const AWAY = { h1: "Most of the cress was up by day 9", h2: "The main road saved 12 minutes over the hill" };
  good(RIGHT7.filter(([c]) => !(c in AWAY)));
  for (const [c, t] of Object.entries(AWAY)) {
    const q = RIGHT7.find((x) => x[0] === c)!,
      o = answer(ms.get(c)!, q[1]);
    is(`${c} known: "${t}" gives way to a true label`, !kept(o) && !!o.graph && /by day|for each route/.test(titleOf(o)), why(o));
  }
  bad(WRONG4);
  bad(MORE_WRONG4);
  bad(WRONG5);
  bad(WRONG6);
  bad(WRONG7);
  bad([
    ["h3", { view: "V1", title: "Milk rose less than bananas" }],
    ["g3", { view: "V1", title: "Humidity fell more in the lounge than in the kitchen" }],
  ]);
  good([
    ["h3", { view: "V1", title: "Eggs rose more than bread" }],
    ["g3", { view: "V1", title: "Humidity fell more in the kitchen than in the lounge" }],
  ]);

  /* ---- what was printed wrongly ---- */
  const plain = (h: string) =>
    h
      .replace(/<style[\s\S]*?<\/style>/g, "")
      .replace(/<br\s*\/?>/g, " ")
      .replace(/<[^>]+>/g, " | ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ");
  const page = (g: Checked, w = 720) => {
    const [seen, hidden] = figure(g, [w], { id: "p" }).html.split('<div class="gx-sr">');
    return { seen: plain(seen!), hidden: plain(hidden ?? ""), html: seen! };
  };
  const code = (id: string) => choose(ms.get(id)!),
    right = (id: string) => {
      const q = [...RIGHT4, ...RIGHT5, ...RIGHT6, ...RIGHT7].find((x) => x[0] === id)!;
      return answer(ms.get(id)!, q[1]);
    };
  const p = (id: string, w = 720) => page(code(id).graph!, w),
    P = (id: string, w = 720) => page(right(id).graph!, w);
  const order = (h: string, l: string[]) => {
    const s = [...h.split("</svg>")[0]!.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]).join(" ");
    return l.every((x, i) => !i || s.indexOf(x) > s.indexOf(l[i - 1]!)) && l.every((x) => s.includes(x));
  };

  is(
    "a year is never printed with a comma",
    !/\b[12],\d{3}\b(?! g)/.test(p("a7").seen.replace(/\d+,\d+ (?:visits|g)/g, "")) && /2014/.test(p("a7").seen),
    p("a7").seen.slice(0, 300),
  );
  is("a heading keeps its thousands", /thousands/.test(p("a7").seen), p("a7").seen.slice(0, 300));
  is("days keep the week's order", order(p("a2").html, ["Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]));
  is(
    "a pair is later minus earlier",
    ms.get("a3")!.facts.some((f) => /2024 minus 2023, Textiles/.test(f.words) && f.value === -185),
  );
  for (const id of ["a3", "f3"]) {
    const h = p(id).html;
    is(`${id}: a row that goes the other way keeps both its shades`, !/class="[^"]*gx-quiet/.test(h.split("<text")[0]!));
  }
  is(
    "a step in sheets is said in sheets",
    /122 g for each sheet/.test(P("a5").seen) && !/for each step/.test(P("a5").seen),
    P("a5").seen.slice(0, 400),
  );
  for (const id of ["d1", "c3", "f5", "g4"])
    is(
      `${id}: the page says what its tall ticks are, in one word beside the first number or a line under the graph`,
      /(?:Tall ticks|Ticks) are (?:averages|medians)|\d[^|]{0,8}(?: \|)+ (?:average|median) \|/.test(P(id).seen),
      P(id).seen.slice(0, 600),
    );
  for (const id of ["a6", "e4", "f3"])
    is(`${id}: a cut scale says so`, /scale starts at [^,|]*\d[^,|]*, not zero/i.test(P(id).seen), P(id).seen.slice(-300));
  for (const c of [...CASES4, ...CASES5, ...CASES6, ...CASES7])
    for (const o of [code(c.id), right(c.id)])
      for (const w of [720, 340]) {
        if (!o.graph) continue;
        const q = page(o.graph, w);
        is(
          `${c.id} at ${w}: no code in the hidden table`,
          !/ >= | <= | != |\bF\d+\b|\bS\d+\b|undefined|NaN|\bminus undefined/.test(q.hidden.replace(/\bS\d+ /g, "")),
          q.hidden.slice(0, 300),
        );
        is(`${c.id} at ${w}: no number stands alone under the picture`, !/\. [\d.,]+%?\. \|/.test(q.seen), q.seen.slice(-200));
        is(`${c.id} at ${w}: nothing was typed`, !/what was typed/.test(q.seen));
      }
  for (const id of ["f7", "d3", "g6"]) {
    const h = p(id).hidden;
    is(`${id}: the hidden table gives every group's count, whole and share`, /Out of/.test(h) && !/Median/.test(h), h.slice(0, 300));
  }
  is(
    "f7: 41 of 60 and 12 of 40",
    /Weekday \|[ |]*41 \|[ |]*60 \|[ |]*68\.3%/.test(p("f7").hidden) && /Weekend \|[ |]*12 \|[ |]*40 \|[ |]*30\.0%/.test(p("f7").hidden),
    p("f7").hidden,
  );
  is("ticking all that apply is counted by answer", !!ms.get("c4")!.tables.find((t) => t.rowName === "answer"));
  is(
    "what a graph is measured in is on it",
    /Lead, µg\/l/.test(p6("f12")) && /Drainage, mm\/h/.test(p6("f6")) && /Leaf area, cm/.test(p6("g5")),
    `${p6("f12").slice(0, 200)} ${p6("f6").slice(0, 200)}`,
  );
  is("the limit in the write-up is drawn", /Limit|limit/.test(P("f12").html.split("<text").slice(1).join("")), P("f12").seen.slice(0, 300));
  is("rows aren't called the thing they are grouped by or count", !/32 hulls/.test(P("f5").seen) && !/40 words/.test(P("g4").seen));
  is("26 leaves, not leafs", /26 leaves/.test(P("g5").seen), P("g5").seen.slice(0, 200));
  is("a winter's months run over the new year", order(p("f4").html, ["Nov", "Dec", "Jan", "Feb", "Mar"]) && code("f4").graph!.recipe.small === "run");
  is(
    "a month keeps its capital in a label",
    /\bMarch\b/.test(P("g3").seen) && /\bJune\b/.test(P("g3").seen) && !/\b(?:march|june)\b/.test(P("g3").seen),
    P("g3").seen.slice(0, 200),
  );
  is("and the write-up's own finding is the title", titleOf(code("g3")) === "The bathroom fell most, by 18 points", titleOf(code("g3")));
  is("an event on the edge of a bunch is owned up to", !/The \d+ include/.test(P("e2").seen) || /itself/.test(P("e2").seen));
  const mo = (id: string, bit: string) => {
    const q = MORE_RIGHT4.find((x) => x[0] === id && x[1].title.includes(bit))!;
    return answer(ms.get(id)!, q[1]);
  };
  is(
    "the picture picks out the thing the title is about, whichever number was marked",
    /32\.8 s/.test(page(mo("b1", "Cal").graph!).seen) &&
      !/36\.9 s/.test(page(mo("b1", "Cal").graph!).seen) &&
      /93\.1%/.test(page(mo("b3", "7D").graph!).seen),
    titleOf(mo("b1", "Cal")),
  );
  is("two readings that differ aren't rounded into one", titleOf(mo("b1", "Cal")).endsWith("32.8 s then 32.7 s"), titleOf(mo("b1", "Cal")));
  is(
    "both ends of a fall in the title are in the picture",
    ["91.5%", "86.9%"].every((t) => P("b3").seen.split("one line each")[1]!.includes(t) && P("b3", 340).seen.split("one line each")[1]!.includes(t)),
  );
  {
    const g = right("d2").graph!,
      r = g.recipe,
      w = r.window!,
      c = g.data!.cols,
      T = c.find((q) => q.name === "Time")!.v!,
      Y = c.find((q) => q.name === "Temperature (\u00b0C)")!,
      at = T.findIndex((t, i) => t! >= 19919 && Y.v![i]! / 10 ** (Y.dp ?? 0) === 32.1);
    is("a largest reading is in the close-up its number points into", at >= 0 && T[at]! >= w[0] && T[at]! <= w[1], JSON.stringify([w, T[at]]));
    is("and the number is printed there", /32\.1/.test(P("d2").seen.split("one dot each")[1]!));
  }
  is(
    "counts in a title are the counts in the picture",
    /120 of 260/.test(page(mo("d4", "More").graph!).seen.split("against")[1]!) &&
      /165 of 260/.test(page(mo("d4", "More").graph!).seen.split("against")[1]!),
  );
  is(
    "two numbers in one sentence are named for what they are of",
    /Phone app/.test(P("g7").seen) && /Laser/.test(P("g7").seen) && !/Figure \d/.test(P("g7").seen),
    P("g7").seen.slice(0, 300),
  );
  {
    const r = right("h3").graph!.recipe;
    is(
      "a figure two rows share marks the row the title names",
      r.facts.some((f) => f.id === r.mark && /Eggs/.test(f.where ?? "")),
      JSON.stringify(r.facts.find((f) => f.id === r.mark)),
    );
  }
  is(
    "a unit in letters is said once over a long list of pairs",
    (P("f3").seen.split("How the data was read")[0]!.match(/wpm/g) ?? []).length === 1 && /122|72/.test(P("f3").seen),
    P("f3").seen,
  );
  is("a scale of whole people has whole ticks", / \| 15 \| /.test(P("e1").seen) && !/\d\.0\b/.test(P("e1").seen), P("e1").seen);
  is("a plural doesn't start", /The scale starts at/.test(P("f2").seen) && ["f2", "g9"].every((id) => !/(?:Hives|Swimmers) starts/.test(P(id).seen)));
  is("swimmers nearly halved: the scale is from zero, and nothing is said of where it starts", !/scale starts/i.test(P("g9").seen), P("g9").seen);
  function p6(id: string): string {
    return P(id).seen;
  }
});
