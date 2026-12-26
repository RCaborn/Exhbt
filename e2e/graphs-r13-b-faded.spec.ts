import { test } from "@playwright/test";
import { is } from "./graphs";
import { levelsIn, withLevels } from "../lib/graphs/stretches";
import { material, range, to } from "./fixtures/graphs/cases/r13-b-kit";
import { type Checked } from "../components/graphs/draw";

/** A change at an event that then went back: before, soon after and at the end stand on the line (stretches.ts). Every file here is made up. */
test("a change at an event that then went back", async () => {
  type Row = [number, string, number];
  /** A finished picture of readings along steps for two groups, with an upright line at the event, as every.ts hands it on. */
  async function shown(head: string[], rows: Row[], event: number, title: string, report: string, line = true): Promise<number[] | null> {
    const m = await material("log.csv", [head, ...rows], report),
      t = m.tables[0]!,
      groups = [...new Set(rows.map((r) => r[1]))],
      g = {
        recipe: {
          v: 1,
          form: "time",
          table: t.id,
          x: head[0],
          y: [head[2]],
          by: head[1],
          names: {},
          title,
          minis: [],
          facts: [],
          stated: [{ id: "s1", value: event, text: String(event), dp: 1 }],
          ...(line ? { guide: { kind: "level", axis: "x", at: "s1" } } : {}),
          from: t.from,
          origin: "ai",
          misses: [],
        },
        data: {
          rows: rows.length,
          cols: [
            { name: head[0]!, type: "number", dp: 0, v: rows.map((r) => r[0]) },
            { name: head[1]!, type: "group", dp: 0, levels: groups, v: rows.map((r) => groups.indexOf(r[1])) },
            { name: head[2]!, type: "number", dp: 1, v: rows.map((r) => Math.round(r[2] * 10)) },
          ],
        },
      } as unknown as Checked,
      out = withLevels(g, m).recipe;
    if (out.set?.levels) lastName = out.guide?.name ?? "";
    return (out.set?.levels as number[]) ?? null;
  }
  let lastName = "";
  const two = (who: [string, string], steps: number, f: (j: number) => number, g: (j: number) => number): Row[] =>
    range(steps).flatMap((i) =>
      [-1, 0, 1].flatMap((e): Row[] => [
        [i + 1, who[0], to(f(i + 1) + e, 1)],
        [i + 1, who[1], to(g(i + 1) + e, 1)],
      ]),
    );
  const back = (event: number, before: number, low: number, late: number) => (j: number) => (j < event ? before : j < event + 3 ? low : late);
  const flat = () => 50;
  {
    const L = await shown(
      ["week", "ward", "falls"],
      two(["Ash", "Birch"], 12, back(5, 30, 12, 24), flat),
      4.5,
      "Night lights cut falls on Ash, then the effect faded",
      "Night lights went up in week 5. On Ash, falls averaged 30.0 in weeks 1 to 4, 12.0 in weeks 5 to 7 and 24.0 in weeks 8 to 12.",
    );
    is("the write-up's own stretches are the levels", JSON.stringify(L) === JSON.stringify([30, 1, 4, 12, 5, 7, 24, 8, 12]), JSON.stringify(L));
    is("the upright line is named for what was done", lastName === "Night lights", lastName);
  }
  for (const [what, title, f, want] of [
    ["prices", "The tax cut sales in Hull, but they crept back", back(6, 80, 40, 70), [80, 40, 70]],
    ["a lift that wore off", "Bonuses raised output in Hull, then it wore off", back(4, 20, 44, 27), [20, 44, 27]],
    ["speeds", "Cameras slowed traffic in Hull before it rebounded", back(7, 41, 29, 38), [41, 29, 38]],
  ] as const) {
    const L = await shown(
        ["month", "town", "value"],
        two(["Hull", "York"], 12, f, flat),
        what === "prices" ? 5.5 : what === "speeds" ? 6.5 : 3.5,
        title,
        "We counted every month for a year.",
      ),
      v = L && levelsIn(L).map((q) => q.v);
    is(`${what}: before, the furthest after and the last`, JSON.stringify(v?.map((x) => Math.round(x))) === JSON.stringify(want), JSON.stringify(L));
  }
  /* near misses */
  const report = "We counted every month for a year.";
  is(
    "no turn in the title",
    (await shown(["month", "town", "value"], two(["Hull", "York"], 12, back(6, 80, 40, 70), flat), 5.5, "The tax cut sales in Hull", report)) ===
      null,
  );
  is(
    "a title that says it never faded",
    (await shown(
      ["month", "town", "value"],
      two(["Hull", "York"], 12, back(6, 80, 40, 40), flat),
      5.5,
      "The tax cut sales in Hull, then it never faded",
      report,
    )) === null,
  );
  is(
    "a change that didn't go back in the readings",
    (await shown(
      ["month", "town", "value"],
      two(["Hull", "York"], 12, back(6, 80, 42, 40), flat),
      5.5,
      "The tax cut sales in Hull, then it faded",
      report,
    )) === null,
  );
  is(
    "no event to stand at",
    (await shown(
      ["month", "town", "value"],
      two(["Hull", "York"], 12, back(6, 80, 40, 70), flat),
      5.5,
      "Sales in Hull fell, then crept back",
      report,
      false,
    )) === null,
  );
  is(
    "a title that names neither line",
    (await shown(
      ["month", "town", "value"],
      two(["Hull", "York"], 12, back(6, 80, 40, 70), flat),
      5.5,
      "The tax cut sales, then they crept back",
      report,
    )) === null,
  );
});
