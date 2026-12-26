import { test } from "@playwright/test";
import { formOf } from "../lib/graphs/forms/all";
import { fewIn, fewest, tallied } from "../lib/graphs/forms/ranked-read";
import { besideNames, figure } from "../components/graphs/draw/figure";
import { layout, type Checked } from "../components/graphs/draw";
import { fill } from "../components/graphs/draw/text";
import { Graph } from "../components/graphs/draw/scene";
import * as Z from "./fixtures/graphs/cases/zd-ranked";
import { drawn, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** The form `ranked`: many things in order of how many each has, in every shape a file counts them, and the tables that count nothing. */
test("the ranked form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const form = formOf("ranked")!,
    title = (g: Checked | null) => (g ? fill(g.recipe.title, g.recipe) : ""),
    G = (g: Checked) => new Graph(g.recipe, g.data!),
    make = async (d: Z.Set1, told: { title: string; strong?: string[] }) => drawn("ranked", await material(...d), told),
    fact = (g: Checked | null, key: string) => g && form.facts(G(g)).find((f) => f.key === key)?.value,
    dots = (g: Checked, w = 720) => (layout(g, w, { id: "n" }).svg.match(/a[\d.]+/g) ?? []).length;
  const all: Record<string, Checked> = {};
  /** The names of the rows are no part of the forty words. */
  const kept = (n: string, g: Checked | null, o: { edit?: { part: string; row: number; to: number }; spare?: string[] } = {}) => {
    if (g) all[n] = g;
    keeps(n, g, { ...o, spare: [...(o.spare ?? []), "words"] });
    if (g)
      for (const w of [340, 720]) {
        const h = figure(g, [w], { id: "v" })
          .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
          .replace(/<div class="gx-sr">[\s\S]*$/, " ")
          .replace(/ aria-label="[^"]*"/g, "");
        is(`${n}: forty words beside the names at ${w}`, besideNames(h) <= 40, `${besideNames(h)}: ${seen(g, w)}`);
      }
  };
  const CASES = { spare: ["edit"] }; // Each row of the data is one case with no number of its own, so there is no cell to type over.

  const bf = await make(Z.breakfast(), { title: "Six in ten skip breakfast because they aren't hungry that early", strong: ["Not hungry early"] });
  kept("breakfast", bf, CASES);
  if (bf) {
    is(
      "breakfast: a count is out of the people asked",
      fact(bf, "all") === 150 && Math.round(fact(bf, "share:Not hungry early")!) === 59,
      `${fact(bf, "all")} ${fact(bf, "share:Not hungry early")}`,
    );
    is("breakfast: it is said that a person can have several", /can (?:have|tick|give) several/i.test(seen(bf)), seen(bf));
    is(
      "breakfast: what isn't a reason stands last",
      form
        .table(G(bf))
        .rows.slice(-2)
        .every((r) => /Other|None/.test(r[0]!)),
      JSON.stringify(form.table(G(bf)).rows),
    );
    is("breakfast: no running total where counts overlap", !/running total/.test(seen(bf)));
  }
  const bad = await make(Z.breakfast(), { title: "Three quarters skip breakfast because they have no time", strong: ["No time"] });
  is("breakfast: a title the counts deny gives way", !/Three quarters/.test(title(bad)), title(bad));
  const kitty = await make(Z.kit(), { title: "A tent pole broke on 41 of 96 trips", strong: ["tent pole"] });
  kept("kit", kitty, CASES);
  if (kitty) {
    is(
      "kit: a comma inside an answer doesn't cut it in two",
      fact(kitty, "n:Stove, gas or petrol") === 29,
      JSON.stringify(form.table(G(kitty)).rows),
    );
    is("kit: out of the trips", fact(kitty, "all") === 96, fact(kitty, "all"));
    is("kit: nothing broke isn't ranked", !/nothing/i.test(form.table(G(kitty)).rows[0]![0]!));
  }
  const cod = await make(Z.codes(), { title: "Waiting times came up in 27 of 34 interviews", strong: ["Waiting times"] });
  kept("codes", cod, CASES);
  if (cod) is("codes: out of the people and not the mentions", fact(cod, "all") === 34, fact(cod, "all"));
  const mo = await make(Z.moths(), { title: "Three of 18 species made up 73% of the catch" });
  kept("moths", mo);
  if (mo) {
    is("moths: the total is no species", fact(mo, "all") === 1238 && !/total/i.test(JSON.stringify(form.table(G(mo)).rows)), fact(mo, "all"));
    is("moths: more than 700 are not a dot each, and what a dot is stands there", /each dot is|a dot for|one dot for/i.test(seen(mo)), seen(mo));
    is("moths: the running total is drawn", /running total/.test(seen(mo)));
    is("moths: the names of the three are dark", form.speak(G(mo)).includes("Large yellow underwing"));
  }
  const lie = await make(Z.moths(), { title: "Two species made up 73% of the catch" });
  is("moths: the wrong few gives way", !/^Two/.test(title(lie)), title(lie));
  const so = await make(Z.songs(), { title: "Love was the commonest word, used 1,840 times", strong: ["love"] });
  kept("songs", so);
  if (so) is("songs: a dot is for so many", dots(so) < 900, dots(so));
  const ba = await make(Z.barriers(), { title: "Fear of traffic stopped 38 of the 60 people", strong: ["Fear of traffic"] });
  kept("barriers", ba);
  if (ba) {
    is("barriers: out of the people from a finished table alone", fact(ba, "all") === 60, fact(ba, "all"));
    is("barriers: no barrier isn't ranked", form.table(G(ba)).rows.at(-1)![0] === "No barrier");
  }
  const tr = await make(Z.trains(), { title: "Four causes made up 78% of late trains" });
  kept("trains", tr, CASES);
  if (tr) {
    is("trains: the codes read as their key says", /Signal fault/.test(seen(tr)) && !/\bSIG\b/.test(seen(tr)), seen(tr));
    is("trains: other stands at the foot, though others are smaller", form.table(G(tr)).rows.at(-1)![0] === "Other");
  }
  const ca = await make(Z.calls(), { title: "More than a third of calls were about hedgehogs", strong: ["Hedgehog"] });
  kept("calls", ca, CASES);
  if (ca) is("calls: a name typed two ways is one", fact(ca, "n:Hedgehog") === 118, fact(ca, "n:Hedgehog"));
  for (const [t, ok] of [
    ["Hedgehogs were in 118 of 303 calls", 1],
    ["The rescue line gets three hedgehogs for every fox", 1],
    ["Hedgehogs and pigeons were most of the calls", 1],
    ["Nobody rang about a hedgehog", 0],
    ["Foxes were the most common call", 0],
    ["Bats, owls and deer had 20 calls between them", 1],
    ["Half the calls were about hedgehogs", 0],
    ["Two in five calls were about hedgehogs", 1],
  ] as [string, number][]) {
    const g = await make(Z.calls(), { title: t });
    is(`calls: "${t}" ${ok ? "stands" : "gives way"}`, !!g && (title(g) === t) === !!ok, title(g));
  }

  const few = tallied([
    { name: "a", n: 50 },
    { name: "b", n: 20 },
    { name: "c", n: 10 },
    { name: "d", n: 9 },
    { name: "e", n: 6 },
    { name: "f", n: 5 },
  ]);
  is(
    "the few a title speaks of are found by their share",
    fewIn("Two shops take 70% of the trade", few, 100) === 2 &&
      fewIn("Two shops take 40% of the trade", few, 100) === 0 &&
      fewIn("Shops take 70%", few, 100) === 0,
  );
  is(
    "a few that hold most are found by themselves",
    fewest([{ n: 60 }, { n: 20 }, ...Array.from({ length: 8 }, () => ({ n: 2 }))], 96) === 2 &&
      fewest(
        Array.from({ length: 9 }, () => ({ n: 5 })),
        45,
      ) === 0,
  );

  /* tables that count nothing, or that are something else */
  const R = (n: number, f: (i: number) => Z.Cell[]) => Array.from({ length: n }, (_, i) => f(i)),
    N = ["Ash", "Beech", "Cedar", "Elm", "Fir", "Hazel", "Larch", "Maple", "Oak", "Pine"],
    none: Record<string, [Z.Cell[][], string]> = {
      design: [
        [["plot", "tree", "height"], ...R(80, (i) => [i + 1, N[i % 10]!, 10 + (i % 7)])],
        "I grew 8 trees of each of ten kinds. Ash grew most.",
      ],
      heights: [[["Tree", "Height, m"], ...N.map((n, i) => [n, 30 - i])], "Ash was the tallest at 30 m."],
      prices: [[["Item", "Price"], ...N.map((n, i) => [n, `£${40 - i * 3}`])], "Ash cost the most, £40."],
      people: [[["Town", "Population"], ...N.map((n, i) => [n, 90000 - i * 7000])], "Ash is the largest town with 90,000 people."],
      marks: [[["student", "mark"], ...R(40, (i) => [i + 1, 40 + ((i * 7) % 50)])], "The mean mark was 63."],
      answers: [
        [["id", "I feel safe"], ...R(90, (i) => [i + 1, ["Strongly agree", "Agree", "Neither", "Disagree", "Strongly disagree"][(i % 7) % 5]!])],
        "Agree was the most common answer.",
      ],
      four: [[["id", "way"], ...R(90, (i) => [i + 1, ["Bus", "Bus", "Bus", "Car", "Walk", "Bike"][i % 6]!])], "Most came by bus, 45 of 90."],
      years: [[["Year", "Cases"], ...R(12, (i) => [2010 + i, 200 - i * 12])], "Cases fell from 200 in 2010."],
      teams: [[["Team", "Won", "Drawn", "Lost", "Points"], ...N.map((n, i) => [n, 20 - i, 4, i, 64 - 3 * i])], "Ash came top with 64 points."],
      two: [[["Species", "Wood", "Field"], ...N.map((n, i) => [n, 40 - i * 4, i * 3])], "Ash was the most common in the wood, with 40."],
      flat: [[["Species", "Count"], ...N.map((n, i) => [n, 21 - (i % 3)])], "Ash was the most common with 21."],
      links: [
        [["asks", "asked"], ...R(90, (i) => [N[i % 10]!, N[(i * i + 3 * i + (i % 3 ? 0 : 1)) % 4 ? (i * 3) % 7 : 0]!])],
        "Ash was asked the most.",
      ],
      numbered: [[["No.", "Case"], ...R(20, (i) => [i + 1, `Re ${N[i % 10]} ${i}`])], "Re Pine 19 is number 20 and the most recent."],
      visits: [
        [["Site", "Visit 1", "Visit 2", "Visit 3", "Visit 4"], ...N.map((n, i) => [n, 30 - 3 * i, 28 - 2 * i, 40 - 4 * i, 9])],
        "Ash had the most birds, 40 on visit 3.",
      ],
      unsaid: [[["id", "town", "score"], ...R(120, (i) => [i + 1, i % 2 ? N[0]! : N[i % 10]!, i % 9])], "The mean score was 4."],
    };
  for (const [n, [rows, text]] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, `# A study\n\n${text}`);
    is(
      `${n}: nothing is ranked`,
      m.tables.every((t) => !form.offers(t, m).length),
      JSON.stringify(m.tables.flatMap((t) => form.offers(t, m)).map((o) => o.says)),
    );
  }
});
