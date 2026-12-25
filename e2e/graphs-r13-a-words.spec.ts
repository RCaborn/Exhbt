import { test } from "@playwright/test";
import { levelsOf, spokenAt } from "../lib/graphs/forms/tracks-read";
import { atOf, lagSaid, rowOf } from "../lib/graphs/forms/tracks-say";
import { offersOf } from "../lib/graphs/offers";
import { graph, hump, marked, needs, range, read, round, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";

/** The words on a strip: what a title calls a thing, the word before a time, the unit, and which of two peaks as high as each other a gap is counted from. */
test("the words on a strip", async () => {
  // "rounder" is about roundness, "widest" about width, "steepest" about the slope, "deeper" about the depth of the water.
  const shore: File = {
    name: "scree",
    head: ["Distance down slope (m)", "Slope angle (°)", "Block roundness", "Block length (cm)", "Lichen cover (%)"],
    rows: range(9, (i) => [i * 20, 34 - i, round(1.2 + i * 0.3), round(60 + i * 4), round(40 - i * 3)]),
    text: "# A scree slope\n\nSlope angle, roundness, length and lichen every 20 m down the slope.",
  };
  const canal: File = {
    name: "canal",
    head: ["Chainage (m)", "Water depth (m)", "Channel width (m)", "Flow speed (m/s)"],
    rows: range(10, (i) => [i * 50, round(1.1 + hump(i, 6, 2), 2), round(9 + 6 * hump(i, 3, 2)), round(0.6 - 0.3 * hump(i, 3, 2), 2)]),
    text: "# A canal\n\nDepth, width and speed every 50 m.",
  };
  const waits: File = {
    name: "clinic",
    head: ["Year", "Referrals", "Median wait (weeks)", "Staff cost (£)"],
    rows: range(8, (i) => [2015 + i, 300 + 20 * i, round(6 + i * 1.1), 41000 + 700 * i]),
    text: "# A clinic\n\nReferrals, the median wait and staff cost each year. The wait grew.",
  };
  const beck: File = {
    name: "soak",
    head: ["Date", "Rain (mm)", "Water table (cm)"],
    rows: range(14, (i) => [`2023-05-${String(i + 1).padStart(2, "0")}`, i === 3 || i === 7 ? 21 : i % 3, round(12 + 30 * hump(i, 9, 2.5))]),
    text: "# A field drain\n\nThe water table was highest 2 days after the heaviest rain.",
  };
  for (const [f, t, who] of [
    [shore, "Blocks got rounder down the slope", "Block roundness"],
    [canal, "The channel is widest where it runs slowest", "Channel width"],
    [waits, "The median wait grew every year", "Median wait"],
  ] as const) {
    const g = await needs(f, "strips", t, { spare: ["edit"] });
    if (!g) continue;
    const m = marked(g);
    is(`${f.name}: ${who} is what the title is about`, m.dark[0] === who, m.dark.join());
    if (f === waits) {
      const s = m.S.find((q) => q.name === who)!;
      is("a wait keeps its weeks", s.unit === "weeks", s.unit);
      is("in 2022", atOf(graph(g), rowOf(s, s.hi)) === "in 2022", atOf(graph(g), rowOf(s, s.hi)));
    }
  }
  const g = await needs(beck, "strips", "The water table was highest two days after the heaviest rain", { spare: ["edit"] });
  if (g) {
    const m = marked(g);
    is("of two days as wet, the gap is from the nearer one", !!m.lag && lagSaid(m.lag) === "2 days", m.lag && lagSaid(m.lag));
    is("a day is said with on", atOf(graph(g), 9).startsWith("on "), atOf(graph(g), 9));
  }
  // Near misses.
  const others = ["Channel width", "Flow speed"];
  is("a wide awake town isn't a word for how fast it flows", spokenAt("Flow speed", ["Channel width"], "The town is wide awake") < 0);
  is("a round number isn't roundness said of something else", spokenAt("Water depth", others, "A round figure for the year") < 0);
  is("a class isn't a clas", spokenAt("Class size", [], "Classes grew") >= 0 && spokenAt("Clast length", [], "Classes grew") < 0);
  is(
    "a month's name takes in and a distance takes at",
    !/^in/.test(atOf(graph((await needs(canal, "strips", "Flow speed was lowest at 150 m", { spare: ["edit"] }))!), 3)),
  );
  const hot = await read({
    name: "hot",
    head: ["Day", "Heat (°C)", "Visitors"],
    rows: range(12, (i) => [i, 20 + i, 90 - i]),
    text: "# A pool\n\nIn July there were 5 days in a row with heat of 27 °C or more.",
  });
  is(
    "a spell of 27 or more is no level",
    !levelsOf(
      "Heat",
      "°C",
      range(12, (i) => [20 + i]).map((r) => r[0] as number),
      ["Visitors"],
      hot,
    ).length,
  );
  const shut = await read({
    name: "shut",
    head: ["Day", "Heat (°C)", "Visitors"],
    rows: range(12, (i) => [i, 20 + i, 90 - i]),
    text: "# A pool\n\nThe pool must shut its roof at a heat of 27 °C or more.",
  });
  is(
    "a level that something follows from is one",
    levelsOf(
      "Heat",
      "°C",
      range(12, (i) => [20 + i]).map((r) => r[0] as number),
      ["Visitors"],
      shut,
    )[0]?.v === 27,
  );
  // A picture the write-up asks for comes first; strips it only happens to have the columns for come last.
  const first = async (f: File) => offersOf(await read(f)).map((o) => o.form);
  is("soak: tracks first", (await first(beck))[0] === "tracks", (await first(beck)).join());
  is(
    "scree: tracks isn't first where a curve is offered",
    !(await first(shore)).includes("curve") || (await first(shore))[0] !== "tracks",
    (await first(shore)).join(),
  );
});
