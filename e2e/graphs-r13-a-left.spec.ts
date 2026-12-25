import { test } from "@playwright/test";
import { needs, range, read, round, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";

/** "The reading at 02:00 is wrong": a time of day is when, and never the value that is left out. */
test("'The reading at 02:00 is wrong'", async () => {
  const hour = (i: number) => `2024-11-${String(3 + Math.floor(i / 24)).padStart(2, "0")} ${String(i % 24).padStart(2, "0")}:00`,
    tank = (name: string, text: string): File => ({
      name,
      head: ["timestamp", "Inflow (L)", "Level (cm)"],
      rows: range(48, (i) => [
        hour(i),
        i === 9 ? 3 : i === 14 ? 9 : 1,
        i === 30 ? 71 : round(20 + 10 * Math.exp(-(((i - 17) / 5) ** 2)) + (i % 3) / 10),
      ]),
      text,
    });
  const left = async (f: File) => (await read(f)).tables[0]!.left.map((l) => `${l.row}:${l.col ?? ""}`);
  for (const [n, s] of [
    ["colon", "The level at 03:00 on 4 November was left out as a sensor fault."],
    ["dot_free", "I left out one reading, taken at 09:00, because a gull sat on the sensor."],
    ["span", "Readings from 03:00 to 09:00 were not left out of the average."],
    ["twice", "The spike at 06:00 on 4 November is a wave and was excluded."],
  ] as const) {
    const l = await left(tank(n, `# A tank\n\nInflow and level each hour. The level peaked after the inflow. ${s}`));
    is(`${n}: no inflow of 3 or 9 litres goes because of the time of day`, !l.some((q) => /^(?:9|14):/.test(q)), l.join());
  }
  const g = await needs(
    tank(
      "drawn",
      "# A tank\n\nInflow and level each hour. The level peaked three hours after the biggest inflow. The level jumped to 71 cm at 06:00 on 4 November, which was a sensor fault, so I left it out.",
    ),
    "strips",
    "The level peaked three hours after the biggest inflow",
    { spare: ["edit"] },
  );
  is(
    "the false level is open and out of the peak",
    !!g && (g.recipe.set?.out as number[] | undefined)?.join() === "1,30",
    JSON.stringify(g?.recipe.set?.out),
  );
  /* a value said as a value still goes */
  for (const [n, s] of [
    ["value", "The reading of 71 cm was left out as a sensor fault."],
    ["value_end", "One level was left out: 71 cm."],
    ["value_at", "The 71 cm reading at 06:00 was left out because the float stuck."],
    ["value_early", "I left out the level of 71, which was a wave."],
  ] as const) {
    const l = await left(tank(n, `# A tank\n\nInflow and level each hour. ${s}`));
    is(
      `${n}: the value itself is still left out`,
      l.some((q) => q.startsWith("30:")),
      l.join(),
    );
  }
});
