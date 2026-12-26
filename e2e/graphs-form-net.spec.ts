import { test } from "@playwright/test";
import { fill } from "../components/graphs/draw/text";
import { formOf, read } from "../lib/graphs/forms/all";
import { recounted } from "../lib/graphs/recount";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { csv, file } from "./fixtures/graphs/cases/book";
import { is } from "./graphs";
import { readAll } from "../lib/graphs/read-all";
import { layout, type Checked } from "../components/graphs/draw";

/** Who is linked to whom: a row for each link, a grid, a list of choices, two kinds of thing, with groups and without. */
test("the net form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  const out: Record<string, Checked> = {};
  const f = formOf("net")!,
    T = (g: Checked | null): string => (g ? fill(g.recipe.title, g.recipe) : ""),
    keep = (n: string, g: Checked | null, o?: Parameters<typeof keeps>[2]) => {
      if (g) out[n] = g;
      keeps(n, g, o);
    };
  /** The same numbers every time, for tables too long to type. */
  const dice = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  type Rows = (string | number)[][];

  /* 1. streets that meet, with a name for each junction */
  const J = [
      "Mill Square",
      "Station Rd",
      "Church Lane",
      "Bridge St",
      "High St",
      "Park Row",
      "Quay Side",
      "Elm Grove",
      "Castle Hill",
      "North Gate",
      "South Gate",
      "Abbey Walk",
      "Long Acre",
      "Rope Yard",
      "Orchard Way",
      "Water Lane",
    ],
    road: [string, string, number][] = [
      ["Mill Square", "Station Rd", 210],
      ["Mill Square", "Church Lane", 90],
      ["Mill Square", "Bridge St", 160],
      ["Mill Square", "High St", 120],
      ["Mill Square", "Park Row", 240],
      ["Mill Square", "Quay Side", 310],
      ["Mill Square", "Elm Grove", 180],
      ["Station Rd", "North Gate", 280],
      ["Church Lane", "Abbey Walk", 75],
      ["Bridge St", "Quay Side", 130],
      ["High St", "Castle Hill", 200],
      ["High St", "South Gate", 340],
      ["Park Row", "Long Acre", 150],
      ["Long Acre", "Rope Yard", 95],
      ["Rope Yard", "Water Lane", 110],
      ["Elm Grove", "Orchard Way", 140],
      ["Orchard Way", "Water Lane", 220],
      ["North Gate", "Castle Hill", 260],
      ["Quay Side", "Water Lane", 190],
    ];
  const town = await material(
      "streets.csv",
      [["From junction", "To junction", "Metres"], ...road],
      "# Walking the old town\n\nI drew the streets as a network. Mill Square meets 7 of the other 15 junctions.",
    ),
    g1 = drawn("net", town, {
      title: "Mill Square joins 7 of the town's 15 other junctions",
      strong: ["Mill Square"],
      rowIs: "junction",
      rowsAre: "junctions",
    });
  keep("streets", g1, { edit: { part: "n", row: J.length, to: 0 } });

  /* 2. friends in two year groups, one row for each person and their choices in one cell */
  const r2 = dice(11),
    kids = Array.from({ length: 26 }, (_, i) => `P${String(i + 1).padStart(2, "0")}`),
    year = (i: number) => (i < 14 ? "Year 9" : "Year 10"),
    pick = kids.map((_, i) => {
      const own = kids.map((__, k) => k).filter((k) => k !== i && year(k) === year(i)),
        s = new Set<number>();
      while (s.size < 3) s.add(own[Math.floor(r2() * own.length)]!);
      if (i === 3) s.add(18);
      if (i === 16) s.add(5);
      return [...s];
    });
  const friends = await material(
      "friends.csv",
      [["Pupil", "Year", "Best friends"], ...kids.map((k, i) => [k, year(i), pick[i]!.map((x) => kids[x]!).join("; ")])],
      "# Who sits with whom\n\nI asked 26 pupils to name their friends.",
    ),
    total = pick.reduce((n, p) => n + p.length, 0),
    g2 = drawn("net", friends, {
      title: `Only 2 of ${total} friendships cross between the two years`,
      strong: [],
      rowIs: "pupil",
      rowsAre: "pupils",
    });
  keep("friends", g2, { edit: { part: "n", row: kids.length + 3 * 3 + 3, to: 0 } });
  is("friends: the two that cross are counted", !!g2 && seen(g2).includes(`of ${total}`), g2 ? seen(g2) : "");
  is("friends: Year is the group", g2?.recipe.names.side === "Year", JSON.stringify(g2?.recipe.names));

  /* 3. bees and flowers: two kinds, many of them never seen together */
  const bees = [
      "Buff-tailed bumblebee",
      "Honeybee",
      "Red mason bee",
      "Tawny mining bee",
      "Hoverfly",
      "Garden bumblebee",
      "Leafcutter bee",
      "Wool carder bee",
    ],
    plants = ["Comfrey", "Lavender", "Clover", "Foxglove", "Bramble", "Ivy", "Oxeye daisy", "Thyme", "Knapweed", "Dandelion"],
    met: Rows = [];
  const r3 = dice(5);
  bees.forEach((b, i) =>
    plants.forEach((p, k) => {
      if (i === 0 ? k < 8 : r3() < 0.27 || k === i) met.push([b, p, 1 + Math.floor(r3() * 14)]);
    }),
  );
  const nb = met.filter((m) => m[0] === bees[0]).length,
    meadow = await material("visits.csv", [["pollinator", "plant", "visits"], ...met], "# A meadow as a network\n\nWho visits what in one meadow."),
    g3 = drawn("net", meadow, {
      title: `The buff-tailed bumblebee visited ${nb} of the 10 plants`,
      strong: ["Buff-tailed bumblebee"],
      rowIs: "visit",
      rowsAre: "visits",
    });
  keep("meadow", g3, { edit: { part: "n", row: bees.length + plants.length, to: 0 } });
  is("meadow: two kinds face each other", g3?.recipe.set?.two === true);

  /* 4. a grid of noughts and ones, the same both ways, with notes on top */
  const isles = ["Arran", "Bute", "Coll", "Danna", "Eigg", "Fuday", "Gigha", "Hoy", "Iona", "Jura", "Kerrera"],
    ferry = new Set(["0-1", "0-2", "0-3", "0-4", "0-5", "0-6", "1-2", "3-4", "6-7", "7-8", "8-9", "9-10", "5-10", "2-8"]),
    has = (a: number, b: number) => (ferry.has(`${a}-${b}`) || ferry.has(`${b}-${a}`) ? 1 : 0);
  const boats = await readAll([
      file(
        "ferries.csv",
        `Ferry links in my model,,,\n1 = a boat runs,,,\n,${isles.join(",")}\n${isles.map((n, a) => `${n},${isles.map((_, b) => has(a, b)).join(",")}`).join("\n")}`,
      ),
      file("report.md", "# Boats\n\nA made-up set of islands and the boats between them."),
    ]),
    g4 = drawn("net", boats, { title: "Arran has a boat to 6 of the 10 other islands", strong: ["Arran"], rowIs: "island", rowsAre: "islands" });
  keep("ferries", g4, { edit: { part: "n", row: isles.length, to: 0 } });
  is("ferries: one line for a boat both ways", g4?.data?.rows === isles.length + ferry.size, String(g4?.data?.rows));

  /* 5. who cites whom, 220 papers: past 150 the quiet ones are counted, not drawn */
  const r5 = dice(77),
    papers = Array.from({ length: 220 }, (_, i) => `Paper ${i + 1}`),
    cites: Rows = [],
    had = new Set<string>();
  for (let i = 1; i < 220; i++)
    for (let k = 0; k < 2; k++) {
      const j = r5() < 0.22 ? 11 : Math.floor(r5() * i);
      if (j === i || had.has(`${i}-${j}`)) continue;
      had.add(`${i}-${j}`);
      cites.push([papers[i]!, papers[j]!]);
    }
  const n11 = cites.filter((c) => c[1] === "Paper 12").length;
  const refs = await material("citations.csv", [["citing", "cited"], ...cites], "# Reading lists\n\nA citation network."),
    g5 = drawn("net", refs, { title: `${n11} papers cite the same one`, strong: ["Paper 12"], rowIs: "paper", rowsAre: "papers" });
  keep("citations", g5, { edit: { part: "n", row: papers.length + cites.findIndex((c) => c[1] === "Paper 12"), to: 0 } });
  is(
    "citations: those left out are counted in view",
    !!g5 && /70 with the fewest links aren.t drawn/.test(seen(g5)),
    g5 ? seen(g5).slice(0, 200) : "",
  );

  /* 6. three departments, the group of each end kept in its own column, a name that is linked to itself and a gap */
  const dept = ["Wards", "Labs", "Pharmacy"],
    staff = Array.from({ length: 24 }, (_, i) => ({ id: `K${i + 10}`, d: dept[i % 3]! })),
    r6 = dice(3),
    mail: Rows = [
      ["K10", "K10", 4, "Wards", "Wards"],
      ["K11", "", 2, "Labs", ""],
    ],
    sent = new Set<string>();
  while (mail.length < 62) {
    const a = staff[Math.floor(r6() * 24)]!,
      b = staff[Math.floor(r6() * 24)]!;
    if (a === b || sent.has(a.id + b.id) || (a.d !== b.d && r6() < 0.86)) continue;
    sent.add(a.id + b.id);
    mail.push([a.id, b.id, 1 + Math.floor(r6() * 9), a.d, b.d]);
  }
  const crossed = mail.slice(2).filter((m) => m[3] !== m[4]).length,
    post = await material(
      "emails.csv",
      [["sender", "receiver", "emails", "sender dept", "receiver dept"], ...mail],
      "# Emails in one week\n\nWho wrote to whom.",
    ),
    g6 = drawn("net", post, {
      title: `${crossed} of ${mail.length - 2} links were between departments`,
      strong: [],
      rowIs: "person",
      rowsAre: "staff",
    });
  keep("emails", g6, { edit: { part: "n", row: 24 + mail.slice(2).findIndex((m) => m[3] !== m[4]), to: 0 } });
  is("emails: what was left out is said", (g6?.recipe.notes ?? []).length >= 2, JSON.stringify(g6?.recipe.notes));

  /* 7. the known shape: one person between two sites, codes only, the group in another table */
  const r7 = dice(19),
    who = Array.from({ length: 30 }, (_, i) => ({ id: `N${String(i + 1).padStart(2, "0")}`, site: i < 17 ? "Dover" : "Calais" })),
    asks: Rows = [],
    done = new Set<string>(),
    add = (a: number, b: number) => {
      const k = `${a}-${b}`;
      if (a === b || done.has(k)) return;
      done.add(k);
      asks.push([who[a]!.id, who[b]!.id]);
    };
  for (let i = 0; i < 90; i++) {
    const a = Math.floor(r7() * 30),
      own = who.map((_, k) => k).filter((k) => who[k]!.site === who[a]!.site);
    add(a, own[Math.floor(r7() * own.length)]!);
  }
  for (let k = 18; k < 29; k++) add(4, k);
  add(1, 20);
  add(25, 9);
  add(12, 28);
  const cross7 = asks.filter(([a, b]) => who.find((w) => w.id === a)!.site !== who.find((w) => w.id === b)!.site).length,
    port = await readAll([
      csv("calls.csv", [["who asked", "answered by"], ...asks]),
      csv("staff.csv", [["code", "port", "years"], ...who.map((w, i) => [w.id, w.site, 1 + (i % 9)])]),
      file("report.md", "# Two ports\n\nWho asks whom for help in Dover and Calais."),
    ]),
    g7 = drawn("net", port, {
      title: `One clerk holds 11 of the ${cross7} links between the ports`,
      strong: ["N05"],
      rowIs: "clerk",
      rowsAre: "clerks",
    });
  keep("ports", g7, {
    edit: { part: "n", row: who.length + asks.findIndex((a) => a[0] === "N05" && Number(a[1]!.toString().slice(1)) > 17), to: 0 },
  });
  is("ports: the number is that clerk's own", g7?.recipe.facts.some((x) => x.key === "cross:N05") === true, JSON.stringify(g7?.recipe.facts));
  if (g7) {
    const row = who.length + asks.findIndex((a) => a[0] === "N05" && done.has("4-18") && a[1] === "N19"),
      e = recounted(edited(g7, { part: "n", row, to: 0 }));
    is("ports: a link taken away is one fewer", T(e).includes("10 of the"), T(e));
    is("ports: the same picture every time", layout(g7, 720, { id: "a" }).svg === layout(JSON.parse(JSON.stringify(g7)), 720, { id: "a" }).svg);
  }
  /* with nobody named the number says who */
  const g7b = drawn("net", port, {
    title: `One clerk holds 11 of the ${cross7} links between the ports`,
    strong: [],
    rowIs: "clerk",
    rowsAre: "clerks",
  });
  is("ports: the number alone finds the clerk", !!g7b && seen(g7b).includes("N05"), g7b ? seen(g7b) : "");
  const g8 = drawn("net", port, { title: "N02 has the most links of anyone", strong: ["N02"], rowIs: "clerk", rowsAre: "clerks" });
  is("a wrong claim to have the most is not kept", !!g8 && !/most/.test(T(g8)), T(g8));

  /* 8. money from where to where */
  const purse: Rows = [
    ["Source", "Spent on", "Amount (£)"],
    ["Student loan", "Rent", 2400],
    ["Student loan", "Food", 380],
    ["Part-time job", "Food", 720],
    ["Part-time job", "Travel", 310],
    ["Part-time job", "Going out", 460],
    ["Parents", "Rent", 600],
    ["Parents", "Books", 90],
  ];
  const g9 = drawn("net", await material("budget.csv", purse, "# My term's money\n\nWhere it came from and where it went."), {
    title: "Rent took £3,000 of the £4,960 I had",
    strong: ["Rent"],
    rowIs: "payment",
    rowsAre: "payments",
  });
  keep("budget", g9, { edit: { part: "n", row: 8, to: 2000 } });
  is("budget: a line is a round amount", !!g9 && /every £\d+/.test(f.count(read(g9), false)), g9 ? f.count(read(g9), false) : "");

  /* 9. people between places: counts, a line for each, the finding on the left */
  const moves: Rows = [
    ["notes: from the housing office"],
    [],
    ["Moved from", "Moved to", "Households"],
    ["Eastfield", "Hillside", 34],
    ["Eastfield", "Quayside", 21],
    ["Eastfield", "Out of town", 18],
    ["Old Mill", "Hillside", 6],
    ["Old Mill", "Quayside", 9],
    ["Station Road", "Hillside", 4],
    ["Station Road", "Out of town", 7],
    ["Station Road", "Quayside", 3],
  ];
  const g10 = drawn("net", await material("moves.csv", moves, "# Where they went\n\nHouseholds that moved after the flood."), {
    title: "73 of the 102 households that moved were from Eastfield",
    strong: ["Eastfield"],
    rowIs: "move",
    rowsAre: "moves",
  });
  keep("moves", g10, { spare: ["edit"] });

  /* what is nothing of the kind */
  const none: Record<string, Rows> = {
    heard: [
      ["played", "heard"],
      ...Array.from({ length: 60 }, (_, i) => {
        const N = ["C", "D", "E", "F", "G", "A", "B", "C sharp"],
          a = i % 8;
        return [N[a]!, N[i % 3 ? a : (a + 1 + (i % 2)) % 8]!];
      }),
    ],
    trees: [
      ["step", "joins", "with", "height"],
      ...Array.from({ length: 11 }, (_, i) => [
        i + 1,
        i ? `cluster ${i}` : "Ash",
        ["Elm", "Oak", "Yew", "Fir", "Bay", "Box", "Gum", "Fig", "Nut", "Pine", "Teak"][i]!,
        i + 2,
      ]),
    ],
    crossed: [["site", "month", "count"], ...["A", "B", "C", "D"].flatMap((s) => ["May", "June", "July", "August"].map((m, i) => [s, m, i * 3 + 1]))],
    far: [
      ["town", "Ayr", "Bath", "Cork", "Derby", "Ely", "Fife", "Goole"],
      ...["Ayr", "Bath", "Cork", "Derby", "Ely", "Fife", "Goole"].map((n, a) => [n, ...Array.from({ length: 7 }, (_, b) => Math.abs(a - b) * 31)]),
    ],
    survey: [
      ["pupil", "house", "club", "score"],
      ...Array.from({ length: 30 }, (_, i) => [
        `P${i}`,
        ["Red", "Blue", "Green", "Gold"][i % 4]!,
        ["Chess", "Art", "Film", "Judo", "Choir"][i % 5]!,
        40 + i,
      ]),
    ],
    switched: [
      ["voted 2019", "voted 2024"],
      ...Array.from({ length: 40 }, (_, i) => [["Red", "Blue", "Gold"][i % 3]!, ["Red", "Blue", "Gold"][(i * 7) % 3]!]),
    ],
  };
  for (const [n, rows] of Object.entries(none)) {
    const m = await material(`${n}.csv`, rows, "# A\n\nMy network of words.");
    is(
      `${n}: no net is offered`,
      m.tables.every((t) => !f.offers(t, m).length),
      m.tables.flatMap((t) => f.offers(t, m).map((o) => o.says)).join(),
    );
  }

  /* Two offices and one adviser between them, in a title that gives no name. "Two" is the offices, and nobody with two links of their own. */
  {
    const rows: Rows = [["asks", "asked", "asks office", "asked office"]],
      L = Array.from({ length: 10 }, (_, i) => `L${i + 1}`),
      H = Array.from({ length: 10 }, (_, i) => `H${i + 1}`);
    L.forEach((n, i) => rows.push([n, L[(i + 1) % 10]!, "Leeds", "Leeds"], [n, L[(i + 3) % 10]!, "Leeds", "Leeds"]));
    H.forEach((n, i) => rows.push([n, H[(i + 1) % 10]!, "Hull", "Hull"], [n, H[(i + 4) % 10]!, "Hull", "Hull"]));
    // L4 is on ten of the thirteen links that cross, and L7 on two.
    H.forEach((n) => rows.push(["L4", n, "Leeds", "Hull"]));
    rows.push(["L7", "H2", "Leeds", "Hull"], ["L7", "H5", "Leeds", "Hull"], ["L9", "H6", "Leeds", "Hull"]);
    const m = await material("links.csv", rows, "# Who asks whom\n\nOne adviser holds 10 of the 13 links between the two offices.");
    for (const title of [
      "Between the two offices one adviser holds 10 of the 13 links",
      "Two offices are joined by one adviser, on 10 of the 13 links between them",
      "One adviser holds 10 of the 13 links between the two offices",
    ]) {
      const g = drawn("net", m, { title, strong: [], rowIs: "adviser", rowsAre: "advisers" });
      is(`"${title}" marks the one with ten`, !!g && /L4/.test(seen(g)) && !/L7/.test(seen(g)), g ? seen(g).slice(0, 260) : "not drawn");
    }
  }
});
