import { test } from "@playwright/test";
import { is } from "./graphs";
import { ask, type Out, withFile } from "./fixtures/graphs/cases/r15-asked-kit";

/** Round 40, compass bearings: their average goes round the circle, and where they point everywhere they have none. Every project here is made up. */
test("round 40, compass bearings", async () => {
  const notes = (o: Out): string => o.g?.recipe.notes?.join(" ") ?? "",
    file = (o: Partial<Record<string, unknown>>) =>
      ({
        table: "T1",
        y: [],
        over: "",
        times: "",
        x: "",
        by: "",
        how: "average",
        values: [],
        step: "",
        called: [],
        leaveOut: [],
        rowIs: "",
        ...o,
      }) as never,
    table = (head: string, a: number[], b: number[]) => [
      ["dune", head, "slope"],
      ...a.map((v, i) => ["Dune A", v, 12 + (i % 5)]),
      ...b.map((v, i) => ["Dune B", v, 15 + (i % 4)]),
    ],
    text = "I took the compass bearing that every ripple faced on two dunes, in degrees from north.",
    p = {
      kind: "dots" as const,
      title: "Ripples on dune A faced north and those on dune B south-west",
      measure: "Average bearing, degrees",
      file: file({ y: ["bearing"], by: "dune" }),
    },
    north = [350, 10, 355, 5, 340, 20, 345, 15],
    west = [220, 230, 240, 225, 235, 230, 215, 245];

  const good = ask(await withFile("dunes.csv", table("bearing", north, west), text), p);
  is(
    "350 and 10 average to north",
    good.v.length === 2 && good.v.some((v) => Math.min(v!, 360 - v!) < 0.01) && good.v.some((v) => Math.abs(v! - 230) < 0.01),
    good.cant || good.v.join(),
  );
  is("and the note says how", /averaged round the circle/.test(notes(good)), notes(good));
  const short = ask(await withFile("dunes.csv", table("brg", north, west), text), { ...p, file: file({ y: ["brg"], by: "dune" }) });
  is(
    "a short name for a bearing is known",
    short.v.some((v) => Math.min(v!, 360 - v!) < 0.01),
    short.cant || short.v.join(),
  );

  const load = ask(await withFile("bags.csv", table("weight", north, west), "I weighed the sand that two dunes lost, in grams."), {
    ...p,
    title: "Dune B lost less sand",
    measure: "Average weight, g",
    file: file({ y: ["weight"], by: "dune" }),
  });
  is("a weight of the same size is averaged as ever", load.g?.data?.rows === 16 && !/circle/.test(notes(load)), load.cant || load.v.join());
  const ratio = ask(await withFile("dunes.csv", table("aspect ratio", north, west), text), {
    ...p,
    title: "Dune B had the higher ratio",
    measure: "Average aspect ratio",
    file: file({ y: ["aspect ratio"], by: "dune" }),
  });
  is("and so is an aspect ratio", !/circle/.test(notes(ratio)), ratio.cant || ratio.v.join());

  const all = ask(await withFile("dunes.csv", table("bearing", [0, 45, 90, 135, 180, 225, 270, 315], west), text), p);
  is("directions that point everywhere have no average", /bearings of Dune A point all round the compass/.test(all.cant), all.cant || all.v.join());
  const mid = ask(await withFile("dunes.csv", table("bearing", north, west), text), {
    ...p,
    measure: "Median bearing, degrees",
    file: file({ y: ["bearing"], by: "dune", how: "median" }),
  });
  is("and none has a median", /no middle one to be a median/.test(mid.cant), mid.cant || mid.v.join());

  /* More readings than the picture shows one by one. */
  {
    const many = (at: number) => Array.from({ length: 700 }, (_, i) => (at + ((i * 7) % 41) - 20 + 360) % 360),
      big = ask(await withFile("dunes.csv", table("bearing", many(0), many(230)), text), p);
    is(
      "the same with 1,400 bearings",
      big.v.length === 2 && big.v.some((v) => Math.min(v!, 360 - v!) < 1) && big.v.some((v) => Math.abs(v! - 230) < 1),
      big.cant || big.v.join(),
    );
  }
  /* Typed by the plan and printed nowhere. */
  {
    const seen: Record<string, number[]> = {
        Ness: [351, 14, 8, 339],
        Holm: [212, 236, 219, 224],
        Skerry: [288, 301, 275, 297],
        Voe: [101, 87, 122, 95],
        Wick: [173, 191, 166, 180],
      },
      m = await withFile(
        "shells.csv",
        [["beach", "bearing"], ...Object.entries(seen).flatMap(([b, l]) => l.map((v) => [b, v]))],
        "I took the compass bearing of twenty shells on five beaches.",
      ),
      of = (f: (l: number[]) => number) => Object.entries(seen).map(([b, l]): [string, ...string[]] => [b, f(l).toFixed(1)]),
      turn = Math.PI / 180,
      round = (l: number[]) =>
        (Math.atan2(
          l.reduce((a, d) => a + Math.sin(d * turn), 0),
          l.reduce((a, d) => a + Math.cos(d * turn), 0),
        ) /
          turn +
          360) %
        360,
      q = { kind: "dots" as const, title: "Shells on Holm faced south-west", measure: "Average bearing, degrees" },
      right = ask(m, { ...q, rows: of(round) }),
      wrong = ask(m, { ...q, rows: of((l) => l.reduce((a, b) => a + b, 0) / l.length) });
    is("averages round the circle are proven", !right.cant && right.v.length === 5, right.cant);
    is("and averages straight across it are not", !!wrong.cant, wrong.v.join());
  }
});
