import { type AskedPlan, AskedSchema, askedOf } from "@/lib/graphs/asked";
import { type Checked, layout } from "@/components/graphs/draw";
import { marksOf, names } from "@/components/graphs/draw/asked/marks";
import { figure } from "@/components/graphs/draw/figure";
import { fill } from "@/components/graphs/draw/text";
import { read } from "@/lib/graphs/forms/all";
import { paperOf } from "@/lib/graphs/paper";
import { type Material, readAll } from "@/lib/graphs/read-all";
import { csv, file } from "./book";

/** What the tests of asked.ts share: a plan with everything left empty but what a test is about, and the graph or the reason that comes of it. */
type Some = Omit<Partial<AskedPlan>, "rows" | "file" | "limit" | "note"> & {
  rows?: [string, ...string[]][];
  /** One column in y may be written by itself. */
  file?: Omit<Partial<AskedPlan["file"]>, "y"> & { y?: string | string[] };
  limit?: Partial<AskedPlan["limit"]>;
  note?: Partial<AskedPlan["note"]>;
};
export const plan = (p: Some): AskedPlan =>
  AskedSchema.parse({
    result: "",
    needs: [],
    finding: "",
    proof: "",
    kind: "dots",
    title: "What the numbers show",
    measure: "Count",
    across: [],
    acrossName: "",
    scale: "",
    strong: [],
    oneIs: "row",
    tested: "",
    ...p,
    rows: (p.rows ?? []).map(([name, ...values]) => ({ name, values })),
    file: {
      table: "",
      y: [],
      over: "",
      times: "",
      x: "",
      by: "",
      how: "",
      values: [],
      step: "",
      called: [],
      leaveOut: [],
      rowIs: "",
      ...p.file,
      ...(typeof p.file?.y === "string" ? { y: p.file.y ? [p.file.y] : [] } : {}),
    },
    also: p.also ?? [],
    limit: { low: "", high: "", name: "", on: "", ...p.limit },
    note: { text: "", on: "", at: "", ...p.note },
  });
export const wrote = (text: string): Promise<Material> => readAll([file("report.md", text)]);
export const withFile = (name: string, rows: (string | number)[][], text: string): Promise<Material> =>
  readAll([csv(name, rows), file("report.md", text)]);
export type Out = { g?: Checked; cant: string; differs: string[]; told: string[]; v: (number | null)[]; note: string; tested: string; words: string };
/** The plan drawn, with its numbers, its note and all it says on a page ready to look at. */
export function ask(m: Material, p: Some): Out {
  const { paper } = paperOf(m),
    q = askedOf(paper.m, paper, plan(p));
  if ("cant" in q) return { cant: q.cant, differs: [], told: [], v: [], note: "", tested: "", words: "" };
  const r = q.g.recipe,
    G = read(q.g);
  return {
    g: q.g,
    cant: "",
    differs: q.differs,
    told: q.told ?? [],
    v: marksOf(G).map((x) => (x.v === null ? null : Math.round(x.v * 1000) / 1000)),
    note: r.note ? fill(r.note, r) : "",
    tested: r.tested ?? "",
    words: figure(q.g, [720], { id: "q" })
      .html.replace(/<[^>]+>/g, " ")
      .replace(/[\s\u00a0]+/g, " "),
  };
}

/** Whose line each name of a graph's lines stands nearest to, measured on the drawing: "Kelp" beside the line of Kelp. */
export function besideWhich(g: Checked, w = 720): { name: string; nearest: string; inside: boolean }[] {
  const { hits, svg } = layout(g, w, { id: "b" }),
    G = read(g),
    N = names(G),
    // A drawn reading says itself which line it is on ("V2, 0.50"): the drawing's order isn't the rows' own.
    lineOf = (k: number) => {
      const said = hits.read(k).title;
      return N.filter((n) => said === n || said.startsWith(`${n}, `)).sort((a, b) => b.length - a.length)[0];
    },
    drawn = hits.x.map((x, k) => ({ x, y: hits.y[k]!, line: lineOf(k) })),
    runs = N.map((n) =>
      drawn
        .filter((p) => p.line === n)
        .sort((a, b) => a.x - b.x)
        .map((p) => [p.x, p.y] as const),
    ),
    far = Math.max(...runs.flat().map((p) => p[0])),
    apart = (x: number, y: number, [a, b]: readonly [number, number], [c, d]: readonly [number, number]): number => {
      const l = (c - a) ** 2 + (d - b) ** 2,
        t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0;
      return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
    };
  return [...svg.matchAll(/<text class="([^"]*)" x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)"([^>]*)>([\s\S]*?)<\/text>/g)].flatMap((t) => {
    const text = t[6]!
        .replace(/<[^>]+>/g, "")
        .replace(/[\u00a0\s]+/g, " ")
        .trim(),
      name = N.find((n) => text === n || text.startsWith(`${n} `));
    if (!name || !t[1]!.split(" ").includes("gx-nm")) return [];
    const size = Number(t[4]),
      wide = text.length * size * 0.55,
      x0 = Number(t[2]) - (t[5]!.includes('"end"') ? wide : t[5]!.includes('"middle"') ? wide / 2 : 0),
      y0 = Number(t[3]) - size * 0.35,
      // How near a line comes to any part of the word.
      to = runs.map((r) =>
        Math.min(
          ...[0, 0.25, 0.5, 0.75, 1].flatMap((f) =>
            [-0.35, 0, 0.35].map((h) =>
              Math.min(...(r.length > 1 ? r.slice(1).map((b, i) => apart(x0 + wide * f, y0 + h * size, r[i]!, b)) : [Infinity])),
            ),
          ),
        ),
      );
    return [{ name, nearest: N[to.indexOf(Math.min(...to))]!, inside: x0 + wide <= far + 2 }];
  });
}
