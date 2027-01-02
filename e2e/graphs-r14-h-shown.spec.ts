import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { drawn, keeps, material, seen, type Rows } from "./fixtures/graphs/cases/r14-h-kit";
import { is } from "./graphs";
import { SOURCES } from "./fixtures/graphs/cases/r14-h-sources";

test("r14-h-shown", async () => {
  /* What is belongs to more than one group: the tile has the circles of each row and its dots reach across it and down it. */
  for (const [what, head, C] of [
    ["clubs", ["Gym", "Pool", "Classes"], { "100": 71, "010": 32, "001": 44, "110": 19, "101": 27, "011": 9, "111": 13 }],
    ["songs", ["Guitar", "Piano", "Drums"], { "100": 540, "010": 210, "001": 330, "110": 41, "101": 65, "011": 23, "111": 152 }],
    ["farms", ["Sheep", "Cattle", "Pigs", "Hens"], { "1000": 40, "0100": 22, "0010": 9, "0001": 31, "1100": 18, "1001": 12, "1111": 6 }],
    ["trees", ["Lichen", "Moss", "Ivy"], { "100": 25, "010": 14, "001": 38, "111": 60, "110": 9, "011": 17 }],
  ] as const) {
    const keys = Object.entries(C).flatMap(([k, n]) => Array.from({ length: n as number }, () => k)),
      N = keys.length,
      step = [7919, 7907, 7901].find((p) => N % p && p % N)!,
      rows: Rows = [
        ["Name", ...head],
        ...keys.map((_, i) => keys[(i * step) % N]!).map((k, i) => [`n${i + 1}`, ...[...k].map((c) => (c === "1" ? "yes" : "no"))]),
      ],
      all = Object.entries(C).find(([k]) => !k.includes("0"))![1],
      m = await material(
        `${what}.csv`,
        rows,
        `# ${what}\n\nOf ${N} ${what}, ${all} were in all ${["", "", "two", "three", "four"][head.length]} at once. ${Object.values(C)[0]} were in only one, ${head[0]}, and ${Object.values(C)[1]} in ${head[1]} and nothing else.`,
      ),
      g = drawn("sets", m, { title: `${all} of the ${N.toLocaleString("en-GB")} ${what} had all of them` });
    is(`${what}: drawn`, !!g);
    if (!g) continue;
    for (const w of [200, 300]) {
      const T = layout(g, w, { height: w * 0.75, id: "t", words: false }),
        [W, H] = /viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/.exec(T.svg)!.slice(3).map(Number),
        [x, y] = [T.hits.x, T.hits.y];
      is(`${what}, ${w} wide: the longest row crosses half of it or more`, Math.max(...x) > W! * 0.5, `${Math.max(...x)}`);
      is(`${what}, ${w} wide: the last row stands near the foot`, Math.max(...y) > H! * 0.85, `${Math.max(...y)}`);
      is(`${what}, ${w} wide: nothing leaves the tile`, Math.max(...x) <= W! && Math.max(...y) <= H! && Math.min(...x) >= 0 && Math.min(...y) >= 0);
    }
    keeps(what, g, { edit: { part: "s1", row: rows.slice(1).findIndex((r) => r.slice(1).every((v) => v === "yes")), to: 0 } });
  }

  /* A mark is called bold, which holds on a white page and on a dark one, and never dark. */
  const said = (f: string) =>
    [...f.matchAll(/["`][^"`]*\b(?:[Tt]he dark (?:ones|line|dots)|[Dd]ark(?:er)? (?:dots|ones|line)|[Dd]arker once)\b[^"`]*["`]/g)].map((m) => m[0]);
  for (const [name, text] of SOURCES) is(`${name} calls no mark dark`, !said(text).length, said(text).join(" | "));
  is("the same look finds one", said('const a = "The dark ones went in.";').length === 1);

  /* The minute, hour or place a title names stands on the picture where the level was passed there. */
  const hump = (i: number, c: number, w: number) => Math.exp(-((i - c) ** 2) / (2 * w * w)),
    clock = (i: number) => `${String(Math.floor(i / 2) + 6).padStart(2, "0")}:${i % 2 ? "40" : "10"}`;
  const passing = async (what: string, head: string[], f: (i: number) => (string | number)[], text: string, title: string, there: RegExp | null) => {
    const m = await material(`${what}.csv`, [head, ...Array.from({ length: 20 }, (_, i) => f(i))], `# ${what}\n\n${text}`),
      g = drawn("tracks", m, { title });
    is(`${what}: drawn`, !!g);
    if (g)
      is(
        `${what}: ${there ?? "no second number is put on it"}`,
        there ? there.test(seen(g)) : (seen(g).match(/\d at \d\d:\d\d/g) ?? []).length < 2,
        seen(g).slice(0, 400),
      );
  };
  const kiln = (i: number) => ["2025-03-04", clock(i), Math.round(300 + 700 * hump(i, 11, 4)), Math.round(20 + 40 * hump(i, 12, 4))],
    hall = (i: number) => ["2025-03-04", clock(i), Math.round(420 + 1300 * hump(i, 12, 4)), Math.round(18 + 9 * hump(i, 12, 6))],
    H1 = ["Date", "Time", "Kiln (°C)", "Damp (%)"],
    H2 = ["Date", "Time", "Stale air (ppm)", "Warmth (°C)"],
    T1 = "I read the kiln and the damp every half hour. The safe limit is 800 °C.",
    T2 = "I read the stale air and warmth of a hall. The stale air limit is 1000 ppm.";
  const first = (f: (i: number) => (string | number)[], v: number) => Array.from({ length: 20 }, (_, i) => f(i)).find((r) => Number(r[2]) >= v)!;
  const [k1, h1] = [first(kiln, 800), first(hall, 1000)];
  await passing("kiln", H1, kiln, T1, `The kiln passed its limit at ${k1[1]}`, new RegExp(`${k1[2]} °C at ${k1[1]}`));
  await passing("kiln reached", H1, kiln, T1, `The kiln reached its safe limit at ${k1[1]}`, new RegExp(`${k1[2]} °C at ${k1[1]}`));
  const comma = Number(h1[2]).toLocaleString("en-GB");
  await passing("hall", H2, hall, T2, `Stale air went over its limit at ${h1[1]}`, new RegExp(`${comma} ppm at ${h1[1]}`));
  await passing("hall crossed", H2, hall, T2, `Stale air crossed the limit at ${h1[1]}`, new RegExp(`${comma} ppm at ${h1[1]}`));
  await passing("kiln, no time", H1, kiln, T1, "The kiln passed its limit", null);
  await passing("hall, no time", H2, hall, T2, "Stale air went over its limit", null);
  await passing("kiln, only highest", H1, kiln, T1, "The kiln was hottest in the late shift", null);
  await passing("hall, how far over", H2, hall, T2, "Stale air went far over its limit", null);

  /* An empty box along a line of quadrats, wards or hours is a gap with no words (ASKED.md, rule 2). */
  const belt = async (what: string, line: string, kinds: string[], hole: [number, number] | null) => {
    const rows: Rows = [
        [line, ...kinds],
        ...Array.from({ length: 12 }, (_, i) => [
          i * 5,
          ...kinds.map((_, j) => (hole && hole[0] === j && hole[1] === i ? "" : Math.max(0, Math.round(60 * hump(i, 2 + j * 4, 2) - 3)))),
        ]),
      ],
      m = await material(`${what}.csv`, rows, `# ${what}\n\nHow much of each kind there was in a square every 5 m along a transect.`),
      g = drawn("tracks", m, { title: "Each kind had its own place along the line" });
    is(`${what}: drawn`, !!g);
    if (g) is(`${what}: ${hole ? "the gap has no words" : "there are none"}`, !/no reading/i.test(seen(g)), seen(g).slice(0, 300));
  };
  await belt("dune", "Distance (m)", ["Marram (%)", "Fescue (%)", "Heather (%)"], [1, 6]);
  await belt("bog", "Distance (m)", ["Moss (%)", "Sedge (%)", "Bracken (%)"], [2, 9]);
  await belt("bank", "Distance (m)", ["Nettle (%)", "Dock (%)", "Clover (%)"], [0, 3]);
  await belt("verge", "Distance (m)", ["Daisy (%)", "Vetch (%)", "Yarrow (%)"], [1, 5]);
  await belt("dune, whole", "Distance (m)", ["Marram (%)", "Fescue (%)", "Heather (%)"], null);
  await belt("bog, whole", "Distance (m)", ["Moss (%)", "Sedge (%)", "Bracken (%)"], null);
});
