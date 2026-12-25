import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { coreOf, shownOf } from "../lib/graphs/forms/tracks-upright";
import { graph, needs, range, round, spares, type File } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";
import { Graph } from "../components/graphs/draw/scene";

/** Counts down a core as shares of each level, depth down the side, with the sum the write-up speaks of; and other readings by depth as strips side by side. */
test("r13-a-core", async () => {
  /** Kinds that fall and kinds that rise up a core, in counts, so that A to C together are 80% at the foot and 30% at the top. */
  const lake = (name: string, kinds: string[], text: string, extra?: string): File => ({
      name,
      head: ["Depth (cm)", ...kinds, ...(extra ? [extra] : [])],
      rows: range(11, (i) => {
        const old = 30 + 5 * i;
        return [i * 20, old * 2, old, 200 - old * 3 - 40 + (i % 2), 40 - (i % 3), i % 4, ...(extra ? [30 + i] : [])].map((v, j) =>
          j === 3 ? Math.max(0, Number(v)) : v,
        );
      }),
      text,
    }),
    A = lake(
      "lake_core",
      ["Aulacoseira", "Cyclotella", "Fragilaria", "Navicula", "Synedra"],
      "# Diatoms in a lake core\n\nI counted 200 at each depth and worked out the percentage of each. Aulacoseira fell towards the top.",
    ),
    B = lake(
      "shell_core",
      ["Cockle", "Mussel", "Oyster", "Winkle", "Whelk"],
      "# Shells down a core\n\nCounts of shells by depth, turned into shares. Cockle and mussel together were 45% at 0 cm and 120% at 100 cm.",
      "Barnacle plates",
    ),
    C = lake(
      "seeds",
      ["Barley", "Oats", "Flax", "Dock", "Nettle"],
      "# Seeds in a ditch\n\nSeeds counted at each depth, as a percentage of the total. Oats fell and flax rose up the ditch.",
    ),
    D: File = {
      name: "lake_profile",
      head: ["Depth (m)", "Temperature (C)", "Dissolved oxygen (mg/L)", "Light (%)"],
      rows: range(16, (i) => [i, round(20 - 12 / (1 + Math.exp(6 - i))), round(10 - 8 / (1 + Math.exp(8 - i))), round(100 * Math.exp(-i / 3))]),
      text: "# Down a lake\n\nTemperature, dissolved oxygen and light at every metre of depth. Oxygen was gone below 10 m.",
    };
  const a = await needs(A, "core", "Aulacoseira fell and Fragilaria rose up the core", { spare: ["edit"] }),
    b = await needs(B, "core", "Cockles fell up the core", { spare: ["edit"] }),
    c = await needs(C, "core", "Oats fell and flax rose up the ditch", { spare: ["edit"] }),
    d = await needs(D, "core", "Dissolved oxygen was highest at the top of the lake", { spare: ["edit"] });
  if (a) {
    const S = coreOf(graph(a)),
      i = 4;
    is(
      "lake: the shares of every level come to 100",
      Array.from({ length: 11 }, (_, k) => S.reduce((n, s) => n + (s.v[k] ?? 0), 0)).every((v) => Math.abs(v - 100) < 0.01),
      String(S.reduce((n, s) => n + (s.v[i] ?? 0), 0)),
    );
    is("lake: both that the title names are dark", [...shownOf(graph(a), 6).dark].length === 2);
    is(
      "lake: up the core is read from the foot",
      !gainsaid(a, "Aulacoseira fell up the core") && !!gainsaid(a, "Aulacoseira rose up the core"),
      String(gainsaid(a, "Aulacoseira rose up the core")),
    );
  }
  if (b) is("shells: a sum that comes to over 100 is nobody's", !coreOf(graph(b)).some((s) => s.key === "sum"));
  if (c)
    is(
      "seeds: a kind hardly found still has its strip",
      coreOf(graph(c)).length === 5,
      coreOf(graph(c))
        .map((s) => s.name)
        .join(),
    );
  if (d)
    is(
      "profile: readings with units aren't made into shares",
      coreOf(graph(d) as Graph).every((s) => s.unit !== undefined && s.hi <= 100 && s.v[0] !== null) && coreOf(graph(d))[0]!.v[0] === 20,
      JSON.stringify(coreOf(graph(d))[0]!.v[0]),
    );

  /* the sum a write-up speaks of */
  const sums: File = {
    name: "forest_core",
    head: ["Depth (cm)", "Birch", "Oak", "Hazel", "Grass", "Sedge", "Moss spores"],
    rows: range(10, (i) => [10 + i * 15, 20 + i * 4, 10 + i * 5, 10 + i * 6, 100 - i * 9, 60 - i * 6, 70 + i]),
    text: "# Leaves to grass\n\nPollen counted at ten depths, as percentages. Trees and hazel make up 20% at 10 cm and 88% at 145 cm. Moss spores were left out of the sum.",
  };
  const e = await needs(sums, "core", "Trees and hazel fell up the core", { spare: ["edit"] });
  if (e) {
    const S = coreOf(graph(e)),
      s = S.find((q) => q.key === "sum");
    is(
      "forest: the sum is found from the write-up's own shares",
      !!s && Math.abs(s.v[0]! - 20) < 0.5 && Math.abs(s.v[9]! - 87.5) < 0.1,
      s ? `${s.name} ${s.v[0]} ${s.v[9]}` : S.map((q) => q.name).join(),
    );
    is("forest: spores said to be out of the sum are out of it", !S.some((q) => /moss/i.test(q.name)), S.map((q) => q.name).join());
  }
  await spares(
    { ...A, name: "no_shares", text: "# Counting\n\nI counted five kinds at each depth." },
    "counts whose shares nobody speaks of stay counts",
    "core",
  );
  await spares(
    { ...A, name: "by_site", head: ["Site", ...A.head.slice(1)], rows: A.rows.map((r, i) => [`Pit ${"KBQAZMDXCRT"[i]}`, ...r.slice(1)]) },
    "sites have no order",
    "core",
  );
  await spares(
    {
      name: "two_soils",
      head: ["Depth (cm)", "Sand (%)", "Clay (%)"],
      rows: range(9, (i) => [i * 10, 60 - i, 40 + i]),
      text: "# Soil\n\nSand and clay by depth, in percent.",
    },
    "two of one unit are two curves",
    "core",
  );
  await spares(
    { name: "one_probe", head: ["Depth (m)", "Temperature (C)"], rows: range(12, (i) => [i, 20 - i]), text: "# A lake\n\nTemperature by depth." },
    "one thing by depth is one curve",
    "core",
  );
});
