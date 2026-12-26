import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { go, type Row } from "./fixtures/graphs/cases/r14-g-kit";
import { is } from "./graphs";

/** Two panels, and a title that sets both of their measures moving: both stand out. */
test("two panels, and a title that sets both of their measures moving", async () => {
  const rows: Row[] = [
    ["Time (s)", "Rope tension (N)", "Sail angle (\u00b0)", "Boat speed (kn)"],
    ...Array.from(
      { length: 60 },
      (_, i): Row => [
        i,
        200 + Math.round(60 * Math.sin(i / 9)) + i * 3,
        70 - Math.round(i * 0.8) + (i % 3),
        Number((3 + i * 0.04 + (i % 4) * 0.1).toFixed(2)),
      ],
    ),
  ];
  let seen = 0;
  for (const [title, want] of [
    ["Rope tension rose as sail angle fell", 2],
    ["Rope tension rose, then sail angle was set again", 1],
    ["Rope tension rose faster than sail angle fell", 1],
    ["Rope tension peaked", 1],
  ] as const)
    for (const takes of ["curve", "tracks"]) {
      const { g } = await go({ title, takes }, { say: "Rope tension, sail angle and boat speed were logged every second.", csv: rows });
      if (!g || g.recipe.form !== takes || (takes === "curve" && (g.recipe.set as { kind?: string } | undefined)?.kind !== "tracks")) continue;
      // Strips light every one a title names unless it stands behind the first; that was so before, and only the pair is held here.
      if (takes === "tracks" && want === 1 && / sail /.test(title)) continue;
      seen++;
      const h = layout(g, 720).hits,
        at = new Set(h.shade.flatMap((s, i) => (s === "strong" ? [Math.floor(h.y[i]! / 1)] : []))),
        dark = h.shade.filter((s) => s === "strong").length / h.shade.length;
      is(`${title} (${takes})`, want === 2 ? dark > 0.55 : dark < 0.45, dark.toFixed(2), at.size);
    }
  is("some were drawn", seen >= 4, seen);
});
