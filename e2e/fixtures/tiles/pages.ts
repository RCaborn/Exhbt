import { createHash } from "node:crypto";
import { byCode, readAll, settle } from "../../../lib/graphs";
import { emptyDoc, text, type ExhbtDoc, type SectionOf } from "../../../lib/exhbt/blocks";
import { checkGraph, graphSection } from "../../../lib/graph-check";
import { filesOf } from "../../graphs";
import type { PortfolioFixture } from "../portfolio-pages";
import { WORK } from "./work";

/*
 * Whole projects and whole pages of tiles, for POST /dev/portfolio-parity (decision 0050): the made-up projects of
 * ./work.ts, each with a graph the engine drew from made-up files. Every word and number is made up.
 */

/** The files a project's graph is drawn from: a sample's folder, or one written here. */
const SAMPLE: Record<string, string> = { pendulum: "01-pendulum-g", cache: "06-web-cache", birds: "04-hedgerow-birds", hands: "07-nursing-handwashing", act: "09-history-schools-act", signs: "10-design-charity-shop-signs" };
const csv = (name: string, head: string, rows: (string | number)[][]) => [{ name, bytes: new TextEncoder().encode([head, ...rows.map((r) => r.join(","))].join("\n")) }];
/** The same numbers on every run, spread a little: no clock and no chance. */
const wave = (i: number, k: number) => Math.sin(i * k) * 0.6 + Math.sin(i * k * 2.7 + 1) * 0.4;
const MADE: Record<string, () => { name: string; bytes: Uint8Array }[]> = {
  power: () =>
    csv(
      "winter.csv",
      "Mean temperature (\u00b0C),Daily demand (GW)",
      Array.from({ length: 300 }, (_, i) => {
        const t = 7 + 9 * wave(i, 0.37);
        return [t.toFixed(1), (32 + Math.max(0, 15 - t) * 0.85 + 1.6 * wave(i, 1.13)).toFixed(1)];
      }),
    ),
  galaxies: () =>
    csv(
      "galaxies.csv",
      "Real redshift,Guessed redshift",
      Array.from({ length: 380 }, (_, i) => {
        const z = 0.05 + 0.42 * Math.abs(wave(i, 0.61));
        return [z.toFixed(3), Math.max(0.01, z + 0.022 * wave(i, 2.21) * (0.6 + z * 2)).toFixed(3)];
      }),
    ),
};
const QUESTIONS: Record<string, string> = {
  power: "Does heat loss make a better power forecast?",
  galaxies: "Can four colours tell you how far away a galaxy is?",
  planets: "Can a tuned filter find smaller planets?",
  rota: "When do volunteers turn up?",
  signs: "Why can nobody find the opening hours?",
  act: "Why did the Schools Act pass in 1884?",
  cache: "Would a cache help the slowest pages?",
  pendulum: "How well can a pendulum measure gravity?",
  birds: "Do wider hedges hold more birds?",
};

let made: Promise<Record<string, ExhbtDoc>> | undefined;
/** Every project of WORK as a finished doc, by its key. */
export const tileDocs = (): Promise<Record<string, ExhbtDoc>> =>
  (made ??= (async () => Object.fromEntries(await Promise.all(Object.entries(WORK).map(async ([key, w]) => [key, await docOf(key, w)]))))());

async function docOf(key: string, w: (typeof WORK)[string]): Promise<ExhbtDoc> {
  const files = SAMPLE[key] ? filesOf(SAMPLE[key]) : MADE[key]?.();
  const graph = files && (await engineGraph(files));
  const sections: ExhbtDoc["sections"] = [{ id: "findings-1", kind: "findings", items: [text(w.line || "What the work found.")] }];
  if (key === "signs") sections.push({ id: "image-1", kind: "image", fileId: "x", alt: "The charity shop\u2019s window, before and after", caption: [], w: 1200, h: 800 });
  if (graph) sections.push(graph);
  else if (SIMPLE[key]) sections.push({ id: "graph-1", kind: "graph", chart: SIMPLE[key] });
  if (w.quote) sections.push({ id: "quote-1", kind: "quote", text: w.quote.words, name: w.quote.who, role: "" });
  return {
    ...emptyDoc(),
    title: w.title || QUESTIONS[key]!,
    context: "University project",
    skills: [...w.skills],
    gap: text("The question this piece of work answers."),
    ...(w.number ? { headline: { value: w.number, label: w.label } } : {}),
    ...(w.result ? { result: w.result } : {}),
    ...(w.line ? { line: w.line } : {}),
    // The last box is what was found, which a tile's heading says.
    flow: [...w.steps, w.result || "What was found"].map((step) => ({ step })),
    sections,
  };
}

async function engineGraph(files: { name: string; bytes: Uint8Array }[]): Promise<SectionOf<"graph"> | null> {
  // Where the engine asks which of its graphs shows the result, the first one is picked, as a student might.
  const made = byCode(settle(await readAll(files)));
  const g = made.graph ?? made.options?.[0];
  const c = g && checkGraph(g.recipe, g.data);
  // Kept inside the project whatever its length: the seed writes no rows file.
  return c && c.ok ? graphSection("graph-1", c, c.rows && { in: c.rows }) : null;
}

/** Today's simple charts, for the projects the engine has not drawn. */
const SIMPLE: Record<string, SectionOf<"graph">["chart"]> = {
  planets: { kind: "groupedBar", title: "Test planets found (6,000 per group)", series: ["Usual filter", "Tuned filter"], rows: [{ label: "Small planets", values: [2040, 2580] }, { label: "Larger planets", values: [5280, 5460] }] },
  rota: { kind: "beforeAfter", title: "People at each session", beforeLabel: "Term", afterLabel: "Holidays", lowerIsBetter: false, rows: [{ label: "Turnout", before: 18, after: 32 }] },
  today: { kind: "bar", title: "Typical error in redshift", highlight: 2, rows: [{ label: "Template fitting", value: 0.038 }, { label: "Nearest neighbours", value: 0.024 }, { label: "Gradient boosting", value: 0.019 }] },
};

/** The id /dev/portfolio-parity gives a project: a name-based UUID, so a page's hang can name it before it is stored. */
export function tileId(username: string, key: string): string {
  const h = createHash("sha1").update(Buffer.from("6ba7b8119dad11d180b400c04fd430c8", "hex")).update(`${username}/exhbt/${key}`).digest().subarray(0, 16);
  h[6] = (h[6]! & 0x0f) | 0x50;
  h[8] = (h[8]! & 0x3f) | 0x80;
  return h.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

type Sizes = Record<string, 1 | 2 | 3 | 4>;
/** A page of tiles in one of the new themes: these projects in this order, at these sizes. `hung: false` is a page nobody has hung. */
export async function tilePage(username: string, look: string, sizes: Sizes, { shows = {}, hung = true }: { shows?: Record<string, string>; hung?: boolean } = {}): Promise<PortfolioFixture> {
  const docs = await tileDocs();
  const byId = <T,>(of: Record<string, T>) => Object.fromEntries(Object.entries(of).map(([k, v]) => [tileId(username, k), v]));
  return {
    username,
    plan: "max",
    look,
    person: { name: "Maya Osei", headline: "Physics graduate who likes messy data", bio: "I finished an MPhys this summer. I like problems where the first answer is wrong.", location: "Leeds", lookingFor: "Data analyst roles", contactEmail: "maya@example.com" },
    exhbts: Object.keys(sizes).map((key) => ({ key, slug: key, doc: docs[key] })),
    featured: null,
    layout: hung ? { hang: { size: byId(sizes), shows: byId(shows) } } : null,
  };
}
