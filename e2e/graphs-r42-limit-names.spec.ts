import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { is } from "./graphs";
import { ask, type Out, wrote } from "./fixtures/graphs/cases/r15-asked-kit";

test("r42-limit-names", async () => {
  /** A limit's name touches its own line, and a number under a limit isn't written on the far side of it. Every project here is made up. */

  type Said = { t: string; x0: number; x1: number; y: number; size: number };
  const texts = (q: Out, w: number): Said[] =>
      [
        ...(q.g ? layout(q.g, w, { id: "q" }).svg : "").matchAll(
          /<text class="[^"]*" x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)"([^>]*)>([^<]*)</g,
        ),
      ].map((m) => {
        const size = Number(m[3]),
          wide = m[5]!.length * size * 0.52,
          x = Number(m[1]) - (m[4]!.includes('"end"') ? wide : m[4]!.includes('"middle"') ? wide / 2 : 0);
        return { t: m[5]!.replace(/\u00a0/g, " "), x0: x, x1: x + wide, y: Number(m[2]), size };
      }),
    /** The limit's own line: where it stands, and its first stretch. */
    line = (q: Out, w: number): { x: number; from: number; to: number } | null => {
      const d = /<path class="gx-l gx-guide[^"]*" d="M([\d.]+) ([\d.]+)V([\d.]+)/.exec(q.g ? layout(q.g, w, { id: "q" }).svg : "");
      return d && { x: Number(d[1]), from: Number(d[2]), to: Number(d[3]) };
    },
    pools = async (rows: [string, string, string][], limit: string) =>
      ask(
        await wrote(
          `# Pools\n\nThe share of water samples that passed, before and after new filters.\n\n| Pool | Before | After |\n|---|---|---|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n\nThe county asks for ${limit} of samples to pass.`,
        ),
        {
          kind: "pairs",
          title: "Water samples passed more often after new filters",
          measure: "Samples that passed, %",
          across: ["Before", "After"],
          rows,
          limit: { low: limit, name: "County standard", on: "values" },
        },
      ),
    near = await pools(
      [
        ["Riverside leisure centre", "88%", "91%"],
        ["Old Mill open-air pool", "40%", "72%"],
        ["Harbour Street baths", "55%", "80%"],
      ],
      "95%",
    ),
    far = await pools(
      [
        ["Riverside leisure centre", "12%", "31%"],
        ["Old Mill open-air pool", "10%", "24%"],
        ["Harbour Street baths", "15%", "30%"],
      ],
      "95%",
    );
  for (const [what, q] of [
    ["numbers near the limit", near],
    ["numbers far from it", far],
  ] as const) {
    const name = texts(q, 340).find((t) => /County standard/.test(t.t)),
      l = line(q, 340);
    is(
      `${what}: on a phone the line starts at its name`,
      !!name && !!l && l.from - name.y < 9 && l.to - l.from > 6,
      `${name?.y} ${JSON.stringify(l)} ${q.cant}`,
    );
  }
  for (const w of [720, 340]) {
    const l = line(near, w),
      past = texts(near, w).filter((t) => /^\d+%$/.test(t.t) && l && t.y > l.from && t.x1 > l.x + 4);
    is(
      `no number of a pool that didn't meet the standard stands past its line at ${w}`,
      !!l && !past.length,
      past.map((t) => `${t.t} ${t.x0} ${l?.x}`).join(),
    );
  }
  {
    // The other way round: where nothing comes near the limit each number stays level with its mark.
    const at = texts(far, 720),
      name = at.find((t) => /^Riverside/.test(t.t)),
      n = at.find((t) => t.t === "31%");
    is("a number far from the limit stays beside its mark", !!name && !!n && Math.abs(name.y - n.y) < 3, `${name?.y} ${n?.y}`);
  }
});
