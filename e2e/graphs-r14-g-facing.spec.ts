import { test } from "@playwright/test";
import { asCopied, faced } from "../lib/graphs/facing";
import { type Copied } from "../lib/graphs/plan";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** The pair a title compares stands together, and the other factor makes the groups. */
test("the pair a title compares stands together, and the other factor makes the groups", async () => {
  const cell = (v: number) => ({ v, dp: 0, text: String(v) }),
    p = (title: string, across: string[], rows: Row[], kind: "sides" | "pairs" = "sides"): Copied => ({
      kind,
      measure: "Seedlings",
      across: across.map((name) => ({ name })),
      rows: rows.map(([n, ...v]) => ({ name: String(n), cells: v.map((x) => cell(Number(x))) })),
      rowIs: "group",
      rowsAre: "groups",
      strong: [],
      leftOut: [],
      from: {} as never,
      title,
    }),
    two = (a: string, b: string): Row[] => [
      [a, 12, 30],
      [b, 25, 28],
    ];
  const TURNED: Copied[] = [
    p("Moss beat bark in the greenhouse, not outdoors", ["Greenhouse", "Outdoors"], two("Moss", "Bark")),
    p("Watered beds sprouted sooner than dry beds in both soils", ["Clay", "Sand"], two("Watered beds", "Dry beds")),
    p("Shaded plots grew taller; the hedge made no difference", ["Hedge side", "Open side"], two("Shaded plots", "No shaded plots")),
    p("Choir singers and soloists differed only on high notes", ["High notes", "Low notes"], two("Choir singers", "Soloists")),
  ];
  for (const q of TURNED) {
    const t = faced(q);
    is(`turned: ${q.title}`, t.across.every((x) => q.rows.some((r) => r.name === x.name)) && t.rows.length === 2);
    is(
      `every number is still its own: ${q.title}`,
      t.rows.every((r, i) => r.cells.every((c, j) => c === q.rows.find((o) => o.name === t.across[j]!.name)!.cells[i])),
    );
    is(`the title is read as it was copied: ${q.title}`, asCopied(t).rows === q.rows);
  }
  is("the subject is the second of its pair, the dark one", faced(TURNED[0]!).across[1]!.name === "Moss");
  const LEFT: Copied[] = [
    p("Moss and bark sprouted early but grew slowly", ["Sprouting", "Growth"], two("Moss", "Bark")),
    p("The greenhouse beat outdoors for moss and bark", ["Greenhouse", "Outdoors"], two("Moss", "Bark")),
    p("Moss gained more than bark over the season", ["Before", "After"], two("Moss", "Bark"), "pairs"),
    p("Seedlings came up in every bed", ["Clay", "Sand"], two("Moss", "Bark")),
    p("Moss did best", ["Greenhouse", "Outdoors"], two("Moss", "Bark")),
    p(
      "Moss beat bark in three places",
      ["Greenhouse", "Outdoors", "Tunnel"],
      [
        ["Moss", 1, 2, 3],
        ["Bark", 2, 3, 4],
      ],
    ),
  ];
  for (const q of LEFT) is(`left as it was: ${q.title}`, faced(q) === q);

  const { d, g } = await go(
    {
      title: "Moss beat bark in the greenhouse, not outdoors",
      kind: "sides",
      measure: "Seedlings up, of 40",
      across: ["Greenhouse", "Outdoors"],
      rows: [
        ["Moss", 34, 17],
        ["Bark", 21, 26],
      ],
      rowIs: "compost",
    },
    { say: "Of 40 seeds in each tray, 34 came up in moss and 21 in bark in the greenhouse. Outdoors it was 17 in moss and 26 in bark." },
  );
  is("the title stands on the turned picture", g?.recipe.origin !== "code" && !!g?.recipe.title.startsWith("Moss"), d.show, g?.recipe.title);
});
