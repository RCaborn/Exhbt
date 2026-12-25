import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf } from "../lib/graphs/forms/all";
import { treeOf } from "../lib/graphs/forms/joins";
import { recounted } from "../lib/graphs/recount";
import { type Checked } from "../components/graphs/draw";
import { readAll } from "../lib/graphs/read-all";
import { csv, file } from "./fixtures/graphs/cases/book";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** What is most like what, from joins kept four ways, and what belongs to what. */
test("the tree form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const out: Record<string, Checked> = {};
  const f = formOf("tree")!,
    T = (g: Checked | null): string => (g ? fill(g.recipe.title, g.recipe) : ""),
    keep = (n: string, g: Checked | null, o?: Parameters<typeof keeps>[2]) => {
      if (g) out[n] = g;
      keeps(n, g, o);
    },
    dice = (seed: number) => () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
  type Rows = (string | number)[][];

  /* 1. soils, last step first, other headings, no unit */
  const soils: Rows = [
    ["merge no", "left", "right", "distance"],
    [8, "node 6", "node 7", 9.4],
    [7, "node 4", "node 5", 6.1],
    [6, "node 1", "node 3", 4.8],
    [5, "Clay pit", "Marsh", 3.9],
    [4, "Beech wood", "node 2", 3.2],
    [3, "Beach", "Dune", 2.6],
    [2, "Oak wood", "Pine wood", 1.7],
    [1, "Heath", "Moor", 1.2],
  ];
  const g1 = drawn("tree", await material("soil_joins.csv", soils, "# Nine soils\n\nI grouped nine soils by what is in them."), {
    title: "Sandy soils stand 9.4 apart from the woods and wet ground",
    strong: [],
    rowIs: "soil",
    rowsAre: "soils",
  });
  keep("soils", g1);
  is("soils: the last join is the finding", g1?.recipe.facts[0]?.key === "h:join 8", JSON.stringify(g1?.recipe.facts));

  /* 2. as R prints them, with the names in a second table */
  const tea = ["Assam", "Ceylon", "Darjeeling", "Keemun", "Lapsang", "Matcha", "Sencha"],
    mergeR: Rows = [
      ["merge1", "merge2", "height"],
      [-6, -7, 2.1],
      [-1, -2, 2.4],
      [-3, 2, 3.3],
      [-4, -5, 4.0],
      [3, 4, 5.2],
      [1, 5, 8.7],
    ];
  const g2 = drawn(
    "tree",
    await readAll([
      csv("hclust.csv", mergeR),
      csv("teas.csv", [["tea", "steeped, min"], ...tea.map((t, i) => [t, 2 + (i % 4)])]),
      file("report.md", "# Seven teas\n\nI tasted seven teas and grouped them."),
    ]),
    { title: "Two green teas taste least like the other 5", strong: ["Matcha", "Sencha"], rowIs: "tea", rowsAre: "teas" },
  );
  keep("teas", g2, { edit: { part: "h", row: 12, to: 1 }, spare: ["edit"] });

  /* 3. as Python prints them */
  const zip: Rows = [
    ["idx1", "idx2", "distance", "count"],
    [0, 1, 11, 2],
    [2, 3, 14, 2],
    [6, 4, 19, 3],
    [7, 5, 22, 3],
    [8, 9, 41, 6],
  ];
  const g3 = drawn(
    "tree",
    await readAll([
      csv("linkage.csv", zip),
      csv("songs.csv", [
        ["song", "beats a minute"],
        ["Alder", 92],
        ["Briar", 95],
        ["Cedar", 140],
        ["Damson", 143],
        ["Elder", 99],
        ["Furze", 151],
      ]),
      file("report.md", "# Six songs\n\nWhich of my songs sound alike."),
    ]),
    { title: "Alder and Briar are the most alike, 11 apart", strong: ["Alder", "Briar"], rowIs: "song", rowsAre: "songs" },
  );
  keep("songs", g3);
  is("songs: a pair's own fork is the finding", g3?.recipe.facts[0]?.key === "h:join 1", JSON.stringify(g3?.recipe.facts));

  /* 4. only the differences, with the way they were joined in the write-up */
  const fish = ["Brill", "Cod", "Dab", "Eel", "Flounder", "Gurnard", "Hake", "Ling"],
    place = [2, 20, 3, 60, 4, 34, 22, 19],
    D: Rows = [["fish", ...fish], ...fish.map((n, a) => [n, ...fish.map((_, b) => (a === b ? 0 : Math.abs(place[a]! - place[b]!) + 1))])],
    words = "# Eight fish\n\nI measured how far apart eight fish are in shape and joined them by average linkage.";
  const m4 = await material("fish.csv", D, words),
    g4 = drawn("tree", m4, {
      title: `The eel stands ${Math.round(place.reduce((n, p) => n + (p === 60 ? 0 : 61 - p), 0) / 7)} apart from the other 7`,
      strong: ["Eel"],
      rowIs: "fish",
      rowsAre: "fish",
    });
  keep("fish", g4);
  const t4 = treeOf(m4.tables[0]!, m4);
  is(
    "fish: seven joins, each no lower than the one before",
    !!t4 && t4.nodes.slice(8).length === 7 && t4.nodes.slice(9).every((n, i) => n.h! >= t4.nodes[8 + i]!.h! - 1e-9),
    JSON.stringify(t4?.nodes.slice(8)),
  );
  is(
    "fish: no tree when nobody says how they were joined",
    !f.offers(
      (await material("fish.csv", D, "# Eight fish\n\nHow far apart they are.")).tables[0]!,
      await material("fish.csv", D, "# Eight fish\n\nHow far apart they are."),
    ).length,
  );

  /* 5. who reports to whom */
  const club: Rows = [
    ["Role", "Reports to", "Hours"],
    ["Chair", "", 10],
    ["Treasurer", "Chair", 6],
    ["Secretary", "Chair", 7],
    ["Head coach", "Chair", 12],
    ["Under 9s coach", "Head coach", 4],
    ["Under 11s coach", "Head coach", 4],
    ["Under 13s coach", "Head coach", 5],
    ["Physio", "Head coach", 3],
    ["Kit manager", "Secretary", 2],
    ["Fixtures", "Secretary", 3],
    ["Bar lead", "Treasurer", 5],
    ["Raffle", "Bar lead", 1],
  ];
  const g5 = drawn("tree", await material("club.csv", club, "# How the club runs\n\nWho answers to whom."), {
    title: "The head coach has 4 of the club's 7 end roles",
    strong: ["Head coach"],
    rowIs: "role",
    rowsAre: "roles",
  });
  keep("club", g5, { spare: ["edit"] });

  /* 6. ranks across the page, 48 kinds: too many to name them all */
  const r6 = dice(8),
    fam: Record<string, string> = {
      Finches: "Songbirds",
      Tits: "Songbirds",
      Warblers: "Songbirds",
      Ducks: "Waterfowl",
      Geese: "Waterfowl",
      Gulls: "Shorebirds",
      Plovers: "Shorebirds",
    },
    F6 = Object.keys(fam),
    birds: Rows = Array.from({ length: 48 }, (_, i) => {
      const k = F6[i < 7 ? i : r6() < 0.4 ? 2 : Math.floor(r6() * 7)]!;
      return [`Bird ${i + 1}`, k, fam[k]!];
    }),
    song = birds.filter((b) => b[2] === "Songbirds").length;
  const g6 = drawn("tree", await material("birds.csv", [["Species", "Family", "Order"], ...birds], "# Birds on the estuary\n\nEvery kind I saw in a year."), {
    title: `${song} of the 48 kinds were songbirds`,
    strong: ["Songbirds"],
    rowIs: "species",
    rowsAre: "species",
  });
  keep("birds", g6, { spare: ["edit"] });
  is("birds: the branch is the title's", g6?.recipe.facts.some((x) => x.key === "under:Songbirds") === true, JSON.stringify(g6?.recipe.facts));

  /* 7. ninety samples: every line is there and no name is */
  const r7 = dice(21),
    live = Array.from({ length: 90 }, (_, i) => `S${i + 1}`),
    big: Rows = [["step", "a", "b", "height"]];
  let h = 0;
  for (let k = 1; live.length > 1; k++) {
    h += r7() * 0.4;
    if (live.length === 2) h += 6;
    const a = live.splice(Math.floor(r7() * live.length), 1)[0]!,
      b = live.splice(Math.floor(r7() * live.length), 1)[0]!;
    big.push([k, a, b, Math.round(h * 100) / 100]);
    live.push(`step ${k}`);
  }
  const top = Number(big.at(-1)![3]),
    g7 = drawn("tree", await material("samples.csv", big, "# Ninety samples\n\nGrouped by what grew in them."), {
      title: `The samples split into two groups ${top} apart`,
      strong: [],
      rowIs: "sample",
      rowsAre: "samples",
    });
  keep("samples", g7);
  is("samples: all ninety are there", (g7?.data?.rows ?? 0) === 179);

  if (g1) {
    const e = recounted(edited(g1, { part: "h", row: 16, to: 7.7 }));
    is("a height typed over is in the title", T(e).includes("7.7"), T(e));
    is("and on the picture", seen(e).includes("7.7"), seen(e));
  }
  const g8 = drawn("tree", await material("soil_joins.csv", soils, "# Nine soils\n\nI grouped nine soils."), {
    title: "Beach and dune are the most alike",
    strong: ["Beach", "Dune"],
    rowIs: "soil",
    rowsAre: "soils",
  });
  is("a wrong claim to be most alike is not kept", !!g8 && !/most alike/.test(T(g8)), T(g8));

  const none: Record<string, Rows> = {
    links: [["from", "to"], ...Array.from({ length: 12 }, (_, i) => [`A${i}`, `A${(i * 5 + 1) % 12}`])],
    teams: [["name", "team", "score"], ...Array.from({ length: 12 }, (_, i) => [`N${i}`, ["Red", "Blue"][i % 2]!, i])],
    heights: [["child", "mother's height", "height"], ...Array.from({ length: 12 }, (_, i) => [`C${i}`, 150 + i, 110 + i])],
    broken: [
      ["step", "joins", "with", "height"],
      [1, "Ash", "Elm", 2],
      [2, "cluster 1", "Oak", 3],
      [3, "cluster 1", "Yew", 4],
      [4, "Fir", "Bay", 5],
      [5, "Box", "Gum", 6],
    ],
  };
  for (const [n, rows] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, "# A\n\nWords.");
    is(
      `${n}: no tree is offered`,
      m.tables.every((t) => !f.offers(t, m).length),
    );
  }
});
