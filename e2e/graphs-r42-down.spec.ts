import { test } from "@playwright/test";
import { depthsOf, downIn, fromTop } from "../lib/graphs/asked-down";
import { layout, type Checked } from "../components/graphs/draw";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

/** A line down a pit, a pond or a core is read down the page and one up a mast up it: the surface or the ground is where it is out there, and the numbers run along the bottom. */
test("a line down a pit, a pond or a core is read down the page and one up a mast up it", async () => {
  const set = (q: { g?: Checked }) => q.g?.recipe.set ?? {},
    texts = (g: Checked, w = 720) =>
      [...layout(g, w, { id: "t" }).svg.matchAll(/<text class="([^"]*)" x="([-\d.]+)" y="([-\d.]+)"[^>]*>([\s\S]*?)<\/text>/g)].map((m) => ({
        x: Number(m[2]),
        y: Number(m[3]),
        t: m[4]!
          .replace(/<[^>]+>/g, "")
          .replace(/[\s\u00a0]+/g, " ")
          .trim(),
      })),
    /** The marks as the press reads them, by what they say. */
    marks = (g: Checked, w = 720) => {
      const { hits } = layout(g, w, { id: "m" });
      return hits.x.map((x, k) => ({ x, y: hits.y[k]!, said: `${hits.read(k).title} ${JSON.stringify(hits.read(k))}` }));
    };

  /* 1. A pond: the surface at the top, and what the title says at its own marks. */
  const pond = await withFile(
      "pond.csv",
      [
        ["depth_m", "oxygen"],
        [0, 9.8],
        [1, 9.7],
        [2, 9.5],
        [3, 7.1],
        [4, 4.0],
        [5, 1.6],
      ],
      "# Oxygen in Hollin Pond\n\nI let a probe down from a boat, one reading every metre. Oxygen fell from 9.8 mg/L at the surface to 1.6 mg/L at 5 m. Trout need 5 mg/L.\n",
    ),
    down = {
      kind: "lines",
      title: "Oxygen fell from 9.8 to 1.6 mg/L down the pond",
      finding: "Oxygen fell from 9.8 to 1.6 mg/L",
      measure: "Dissolved oxygen, mg/L",
      acrossName: "Water depth, m",
      file: { table: "pond.csv", x: "depth_m", y: "oxygen" },
      limit: { low: "5", high: "5", name: "Trout need 5 mg/L", on: "values" },
    } as const,
    a = ask(pond, down);
  is("the depth goes down", set(a).down === "down", a.cant || JSON.stringify(set(a)));
  for (const w of [720, 340]) {
    const m = marks(a.g!, w);
    is(`the deepest reading is the lowest at ${w}`, m.length === 6 && m.every((p, k) => !k || p.y > m[k - 1]!.y), JSON.stringify(m.map((p) => p.y)));
    is(`and the largest number is furthest right at ${w}`, m[0]!.x > m[3]!.x && m[3]!.x > m[5]!.x);
    const t = texts(a.g!, w),
      at = (s: string) => t.find((q) => q.t === s);
    is(`the depths stand down the side at ${w}`, at("0")!.y < at("5")!.y || t.filter((q) => /^[0-5]$/.test(q.t)).length > 4);
    is(`both numbers of the title are on the picture at ${w}`, !!at("9.8 mg/L") && !!at("1.6 mg/L"), t.map((q) => q.t).join(" | "));
    is(`the limit has its name at ${w}`, /Trout need/.test(t.map((q) => q.t).join(" ")));
  }
  const guide = [...layout(a.g!, 720, { id: "g" }).svg.matchAll(/<path[^>]*>/g)]
    .filter((m) => /gx-guide/.test(m[0]))
    .map((m) => / d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/.exec(m[0]))[0];
  is("a limit on the numbers is an upright line", !!guide && guide[1] === guide[3] && Number(guide[4]) > Number(guide[2]) + 200, guide?.[0]);
  is("the hidden table has every depth", /Water depth, m/.test(a.words) && /9\.5/.test(a.words));

  /* Its opposite: the same numbers along a day. */
  const day = await withFile(
      "pond.csv",
      [
        ["hour", "oxygen"],
        [0, 9.8],
        [1, 9.7],
        [2, 9.5],
        [3, 7.1],
        [4, 4.0],
        [5, 1.6],
      ],
      "# Oxygen in Hollin Pond\n\nOne reading every hour. Oxygen fell from 9.8 mg/L to 1.6 mg/L in 5 hours.\n",
    ),
    b = ask(day, {
      ...down,
      title: "Oxygen fell from 9.8 to 1.6 mg/L in 5 hours",
      acrossName: "Hours after dusk",
      file: { ...down.file, x: "hour" },
      limit: {},
    });
  is("hours still run along the bottom", !!b.g && !set(b).down && marks(b.g).every((p, k, m) => !k || p.x > m[k - 1]!.x), b.cant);

  /* 2. Up a mast the ground is at the foot. */
  const mast = await withFile(
      "mast.csv",
      [
        ["height_m", "wind"],
        [2, 3.1],
        [10, 4.2],
        [20, 4.7],
        [40, 5.2],
        [80, 5.8],
      ],
      "# Wind up the mast\n\nWind rose from 3.1 m/s at 2 m to 5.8 m/s at 80 m above the ground.\n",
    ),
    c = ask(mast, {
      kind: "lines",
      title: "Wind rose from 3.1 to 5.8 m/s up the mast",
      finding: "Wind rose from 3.1 to 5.8 m/s",
      measure: "Wind speed, m/s",
      acrossName: "Height above ground, m",
      file: { table: "mast.csv", x: "height_m", y: "wind" },
    });
  is("height goes up", set(c).down === "up" && marks(c.g!).every((p, k, m) => !k || p.y < m[k - 1]!.y), c.cant);

  /* 3. Slices by name, one of them lost: the line breaks there, and the names keep to their lines. */
  const pits = await wrote(
      "# Carbon in two fields\n\n| Depth | Ploughed | Pasture |\n|---|---|---|\n| 0-10 cm | 1.9 | 4.2 |\n| 10-20 cm | 1.8 | 3.4 |\n| 20-30 cm | 1.7 | |\n| 30-40 cm | 0.9 | 2.0 |\n| 40-50 cm | 0.7 | 1.6 |\n\nThe top 10 cm of pasture held 4.2% carbon.\n",
    ),
    d = ask(pits, {
      kind: "lines",
      title: "The top 10 cm of pasture holds 4.2% carbon",
      finding: "The top 10 cm of pasture holds 4.2% carbon",
      measure: "Soil carbon, %",
      acrossName: "Soil depth",
      across: ["0-10 cm", "10-20 cm", "20-30 cm", "30-40 cm", "40-50 cm"],
      rows: [
        ["Ploughed", "1.9", "1.8", "1.7", "0.9", "0.7"],
        ["Pasture", "4.2", "3.4", "", "2.0", "1.6"],
      ],
      strong: ["Pasture"],
      oneIs: "field",
    });
  is("slices of soil go down", set(d).down === "down", d.cant || JSON.stringify(set(d)));
  const lines = [...layout(d.g!, 720, { id: "l" }).svg.matchAll(/<path[^>]*class="gx-l[^"]*"[^>]*d="([^"]+)"/g)].map((m) => m[1]!);
  is("a lost reading leaves a gap", lines.some((l) => (l.match(/M/g) ?? []).length === 2) && marks(d.g!).length === 9, lines.join(" / "));
  is("the lines are named", texts(d.g!).some((t) => t.t === "Pasture") && texts(d.g!).some((t) => t.t === "Ploughed"));

  /* 4. Lines that run through one another each have a strip of their own, on one scale. */
  const plants = ["Pine", "Birch", "Oak", "Hazel", "Alder"],
    core = Array.from({ length: 18 }, (_, i) => [i * 5 + 2, ...plants.map((_, k) => Math.round(15 + 10 * Math.sin(i / 2 + k * 1.3)))]),
    e = ask(
      await withFile("core.csv", [["depth_cm", ...plants], ...core], "# Pollen in Rushy Fen\n\nI counted pollen down a core. Oak changed most.\n"),
      {
        kind: "lines",
        title: "Pollen of five plants down the core",
        finding: "Oak changed most",
        measure: "Grains in 100",
        acrossName: "Depth in core, cm",
        strong: ["Oak"],
        file: { table: "core.csv", x: "depth_cm", y: plants },
      },
    );
  for (const w of [720, 340]) {
    const t = texts(e.g!, w),
      zeros = t.filter((q) => q.t === "0").length,
      named = plants.map((p) => t.filter((q) => q.t === p));
    is(`five strips, five names, five scales at ${w}`, named.every((n) => n.length === 1) && zeros >= 6, `${zeros} ${named.map((n) => n.length)}`);
  }
  is("two lines well apart share one plot", texts(d.g!).filter((q) => /^0%?$/.test(q.t)).length === 1);

  /* 5. The averages of two zones of one core, which the title gives, stand upright over their own depths. */
  const zones = [2.1, 3.2, 1.8, 14.2, 17.1, 15.4, 16.9, 3.9, 2.8, 4.1],
    f = ask(
      await withFile(
        "ash.csv",
        [["depth_cm", "ash"], ...zones.map((v, i) => [i * 10 + 5, v])],
        "# Ash in the fen\n\nAsh averaged 3.6% from 75 to 95 cm, rose to 15.9% between 35 and 65 cm, and was low again over it.\n",
      ),
      {
        kind: "lines",
        title: "Ash rose from 3.6% to 15.9% on average",
        finding: "Ash averaged 3.6% from 75 to 95 cm and 15.9% between 35 and 65 cm",
        measure: "Ash, %",
        acrossName: "Depth, cm",
        file: { table: "ash.csv", x: "depth_cm", y: "ash" },
      },
    );
  is(
    "the two zones have their averages",
    JSON.stringify(set(f).midIs) === "[3.6,15.9]" || JSON.stringify(set(f).midIs) === "[15.9,3.6]",
    f.cant || JSON.stringify(set(f)),
  );
  is("which are upright lines, and said to be", /Upright lines are averages/.test(f.words), f.words.slice(0, 200));
  const g = ask(
    await withFile(
      "ash.csv",
      [["depth_cm", "ash"], ...zones.map((v, i) => [i * 10 + 5, v])],
      "# Ash in the fen\n\nAsh averaged 9.9% from 75 to 95 cm and 8.8% between 35 and 65 cm.\n",
    ),
    {
      kind: "lines",
      title: "Ash was highest in the middle of the core",
      finding: "Ash averaged 9.9% from 75 to 95 cm and 8.8% between 35 and 65 cm",
      measure: "Ash, %",
      acrossName: "Depth, cm",
      file: { table: "ash.csv", x: "depth_cm", y: "ash" },
    },
  );
  is("averages the file doesn't bear out aren't drawn", !set(g).midIs, JSON.stringify(set(g)));

  /* 6. Which scales are places in depth or height. */
  const way = (called: string, heading = "", places: number[] = [0, 5, 10], text = "") => downIn(called, heading, places, undefined, text);
  for (const t of ["Depth, cm", "Depth in core, cm", "Soil depth (cm)", "Depth below sea bed, m", "Water depth, m", "cm below surface"])
    is(`${t}: down`, way(t) === "down", String(way(t)));
  for (const t of ["Altitude, m", "Elevation, m above sea level", "Height above ground, m"]) is(`${t}: up`, way(t) === "up", String(way(t)));
  for (const t of [
    "Sowing depth, cm",
    "Depth of cut, mm",
    "Tree depth",
    "Compression depth, mm",
    "Height of the child, cm",
    "Solar elevation, degrees",
    "Distance from the bank, m",
    "Tread depth, mm",
    "Plant height, cm",
  ])
    is(`${t}: along the bottom`, way(t) === null, String(way(t)));
  is(
    "a depth somebody set stays along the bottom",
    way("Depth, cm", "sowing_depth_cm") === null && way("Depth, cm", "depth", [1, 3, 5], "Seeds were sown at three depths.") === null,
  );
  for (const [name, text] of [
    ["Water depth, cm", "I filled a tank to eight depths of water and timed a wave along it. Waves ran faster in deeper water."],
    ["Soil depth, cm", "I grew beans in pots filled with 5 to 30 cm of soil."],
    ["Depth, cm", "Each tray held sand at one of six depths, and I timed how long a crab took to dig in."],
    ["Height above ground, cm", "I dropped a ball from eight heights and filmed the bounce."],
    ["Height above floor, m", "Eggs were wrapped in paper and released from four heights."],
  ] as const)
    is(
      `a depth or height that was made stays along the bottom: ${text.slice(0, 40)}`,
      way(name, "", [5, 10, 20], text) === null,
      String(way(name, "", [5, 10, 20], text)),
    );
  for (const [name, text, to] of [
    ["Water depth, m", "I lowered a probe from a boat and filled a bottle every 2 m.", "down"],
    ["Soil depth, cm", "I took a core to 60 cm, cut it into slices and filled a pot with each.", "down"],
    ["Height above ground, m", "The temperature dropped with height, from 9.1 \u00b0C at 2 m to 7.9 \u00b0C at 60 m.", "up"],
    ["Depth, m", "Light was read every metre in the reservoir.", "down"],
  ] as const)
    is(`and a place in it is upright: ${text.slice(0, 40)}`, way(name, "", [5, 10, 20], text) === to, String(way(name, "", [5, 10, 20], text)));
  is("depths below zero have the surface above", way("Depth, m", "z", [-20, -10, 0]) === "up");

  /* 6b. A note about a lost reading stands off the other line, which has its own dot in the middle of the gap. */
  {
    const at = Array.from({ length: 16 }, (_, i) => i * 5),
      two = (d: number): number => Number((10 + (d < 10 ? -d * 0.01 : (d - 10) * 0.024) + (d % 4) * 0.04).toFixed(2)),
      one = (d: number): number => Number((10.2 + (d < 20 ? -d * 0.02 : (d - 20) * 0.031) + (((d / 5) * 7) % 3) * 0.05).toFixed(2)),
      hole = (lost: number | null) =>
        withFile(
          "boreholes.csv",
          [["depth_m", "BH1", "BH2"], ...at.map((d) => [d, d === lost ? "" : one(d), two(d)])],
          "I read a thermometer every 5 m down two boreholes. At 35 m the cable slipped in BH1. The first hole warmed below 20 m.",
        ),
      drawn = async (lost: number | null) => {
        const q = ask(await hole(lost), {
          kind: "lines",
          title: "The first hole warmed below 20 m",
          measure: "Water temperature, \u00b0C",
          acrossName: "Depth below ground, m",
          strong: ["BH1"],
          note: { text: lost ? "Cable slipped, no reading" : "Cable slipped", on: "BH1", at: "35" },
          file: {
            table: "T1",
            x: "depth_m",
            y: ["BH1", "BH2"],
            how: "each",
            called: [
              { value: "BH1", name: "Borehole 1" },
              { value: "BH2", name: "Borehole 2" },
            ],
          },
        });
        if (!q.g) return { cant: q.cant, note: -1, other: 0 };
        const own = texts(q.g, 340).find((t) => t.t.startsWith("Cable slipped")),
          { hits } = layout(q.g, 340, { id: "n" }),
          dots = hits.x
            .map((x, k) => ({ x, y: hits.y[k]!, s: JSON.stringify(hits.read(k)) }))
            .filter((d) => d.s.includes("35") && d.s.includes("Borehole 2"));
        return { note: own?.x ?? -1, other: dots[0]?.x ?? 999 };
      },
      a = await drawn(35);
    is("a note in a gap is no note at the other line's dot", a.note > a.other, JSON.stringify(a));
    is("and a note on a reading is still there", (await drawn(null)).note > 0);
  }

  /* 7. The names of layers. */
  is("slices and their tops", JSON.stringify(depthsOf(["Topsoil, 0 to 20 cm", "Subsoil, 20 to 50 cm"])?.from) === "[0,20]");
  is("from the top", JSON.stringify(fromTop(["30-60 cm", "0-10 cm", "10-30 cm"], "soil layer")) === "[1,2,0]");
  is("lengths of other things are no layers", fromTop(["Oak, 12 cm", "Ash, 8 cm"], "tree") === null);
});
