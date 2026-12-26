import type { FigureBox, SectionOf } from "../exhbt/blocks";
import { checkGraph } from "../graph-check";
import { markSaid } from "@/components/graphs/draw/asked/theirs";
import { figureCalled, forVisitors, heldIn, NO_TITLE, pickedAmong, speaksToStudent } from "../graph-redraw";
import { redrawn } from "../graphs/first";
import { read as readGraph } from "../graphs/forms/all";
import { readFile, type InFile, type RawTable } from "../graphs/read";
import type { PlotData, Recipe } from "../graphs/recipe";
import type { Part, Theirs } from "../graphs/rings";
import { readingsOf } from "../graphs/theirs";

/**
 * A student's own graph read again and drawn in our style (decision 0058), as steps that take and give plain data. The
 * report stays in the browser, and for a graph drawn in a PDF no AI is asked anything: the engine's reader takes every
 * reading from the file (lib/graphs, `readFile`), `redrawn` draws it in its own shape and holds the drawing against the
 * original point by point, and a drawing that changes the shape never comes back from here. It runs in a worker of its
 * own (./redraw-worker.ts, asked by ./redraw-open.ts), so the editor carries none of the readers, and in the tests as it is.
 */

/** One reading as the page rings it: where it stands on their graph, and what to say when it is pressed. */
export type Ring = {
  /** Its place on their graph: fractions of the graph's own box, from the top left. */
  x: number;
  y: number;
  /** Which of their sets it belongs to, and which part of a mark it is: the reading, or an end of its error bar. */
  set: number;
  part: Part;
  /** Where it stands along the axis, as the engine's drawing names it: a number, or a bar's name. */
  at: number | string;
  /** Its name, place and value: "V1, Time (h) 1, Plasma ibuprofen (mg/L) 39.71". */
  says: string;
};
export type TheirsRead = {
  /** What the report calls it, "Figure 5", or "your graph". */
  figure: string;
  /** Where the whole graph is on its page: the page from 1, and left, top, right, bottom as fractions of it. */
  page: number;
  box: [number, number, number, number];
  /** Each set's name as we read it, in their order. One set with no name is "". */
  sets: string[];
  rings: Ring[];
  /** Ours, drawn from that one table and already checked as the server checks every graph. Its words are the ones a visitor may read (forVisitors, lib/graph-redraw.ts). */
  graph: { recipe: Recipe; rows?: PlotData };
  /** Ours as the plain chart a project keeps beside it, whose words are the ones that count towards the page's limit. */
  chart: SectionOf<"graph">["chart"];
  /** Which of the titles it was asked to try is ours' title, from 0, or -1 where none could be and the engine named it from the graph itself. */
  titled: number;
  /** What the page has to say beside it, a sentence each: what ours leaves out, and how finely the graph could be read. */
  told: string[];
};
/** Why there is no redraw, in the reader's own words: one or two plain sentences. Nothing half-read comes with it. */
export type TheirsCant = { cant: string };

export const CANT = {
  none: "We couldn’t find lines, bars or points we can measure where this picture was cut from.",
  several: "This picture holds more than one graph. We can redraw one at a time, so it stays as your own picture.",
  title: "We have no title for it yet. Write a short caption under your picture, with no number that isn’t on the graph, then try again.",
  visitor: "Our words for a graph like this aren’t ready for a visitor’s page yet, so it stays as your own picture.",
  checks: "Our drawing of it didn’t pass our own checks, so it stays as your own picture.",
  broke: "Something went wrong while we read it.",
} as const;

/** The reader's sentence about dots beyond a box's lines. Its last words are true of the readings and untrue of ours where ours draws every one of the dots. */
const LOOSE = /^((?:One loose dot stands|(\d+) loose dots stand) beyond the lines of the boxes\. The furthest dot each way counts as its group's lowest or highest), and any others are left out\.$/;
/** What the sheet says beside ours, with that sentence put right for a drawing that leaves no dot out. */
export function toldOf(told: readonly string[], recipe: Recipe): string[] {
  const loose = (recipe.set as Record<string, unknown> | undefined)?.loose, drawn = Array.isArray(loose) ? loose.length / 2 : 0;
  return [...new Set(told)].map((t) => {
    const m = LOOSE.exec(t), n = m ? Number(m[2] ?? 1) : 0;
    return m && n === drawn ? `${m[1]}. Ours draws ${n === 1 ? "it" : "every one of them"}.` : t;
  });
}

const PARTS: Partial<Record<Theirs["cols"][number], Part>> = { v: "v", low: "lo", down: "lo", high: "hi", up: "hi", b0: "b0", b1: "b1", b2: "b2", b3: "b3", b4: "b4" };

/** The rings of a table that came with how its graph was drawn, each tied to the reading it is. */
export function ringsOf(t: RawTable): Ring[] {
  const T = t.theirs, R = t.rings, all = T && readingsOf(t);
  if (!T || !R || !all) return [];
  const [l, top, r, b] = R.box, byRow = new Map(all.map((q) => [q.row, q])), atCol = T.cols.indexOf("at"), vCol = T.cols.indexOf("v");
  const many = T.sets.length > 1, cell = (row: number, col: number) => (t.rows[row]?.[col] ?? "").trim(), head = (col: number) => (t.head[col] ?? "").trim();
  const own = new Map(R.marks.filter((m) => m.col === vCol).map((m) => [m.row, m]));
  return R.marks.flatMap((m): Ring[] => {
    const reading = byRow.get(m.row), kind = T.cols[m.col];
    if (!reading || !kind) return [];
    // "err" is as far up as down: which end this ring is on is told by where it stands beside the reading's own.
    const mid = own.get(m.row), part: Part | undefined = kind === "err" ? (mid && (T.lying ? m.x < mid.x : m.y > mid.y) ? "lo" : "hi") : PARTS[kind];
    if (!part) return [];
    const name = many ? (T.sets[reading.set]?.name ?? "") : "", place = atCol >= 0 ? `${head(atCol)} ${cell(m.row, atCol)}`.trim() : "";
    const value = `${head(m.col)} ${cell(m.row, m.col)}`.trim();
    return [{ x: (m.x - l) / (r - l), y: (m.y - top) / (b - top), set: reading.set, part, at: T.along.scale === "names" ? reading.says : reading.at, says: [name, place, value].filter(Boolean).join(", ") }];
  });
}

/**
 * The graph on this page of a PDF, read from the file and drawn again. `titles` are the student's own words to try as its
 * title, the best first (titlesFor, lib/graph-redraw.ts): the first whose every number stands on the picture is taken,
 * and with none the engine names it from the graph itself. A picture that holds more than one graph, and a graph whose
 * words would speak to the student on a visitor's page, stay the student's own picture.
 */
export async function redrawPdf(file: InFile, at: { page: number; box?: FigureBox }, titles: readonly string[] = []): Promise<TheirsRead | TheirsCant> {
  const read = await readFile(file);
  const graphs = read.tables.filter((t) => t.from.kind === "pdf-figure" && t.theirs && t.rings), stays = read.stays ?? [];
  const found = graphs.map((t) => ({ page: t.rings!.page, box: t.rings!.box }));
  // A picture of two graphs, "(a)" and "(b)", is never one of them: a yes would take the other off the page.
  if (heldIn([...found, ...stays], at) > 1) return { cant: CANT.several };
  const i = pickedAmong(found, at);
  if (i < 0) {
    const kept = pickedAmong(stays, at);
    return { cant: kept >= 0 ? stays[kept]!.why : CANT.none };
  }
  const table = graphs[i]!, rings = ringsOf(table);
  if (!rings.length) return { cant: CANT.none };
  // Each title in turn, and last the engine's own. One that the engine or the server's check won't take gives way to the next.
  let why: string = CANT.checks;
  for (const [k, title] of [...titles, null].entries()) {
    const drawn = redrawn(table, title ? { title } : {}, null);
    if ("cant" in drawn) {
      why = drawn.cant;
      continue;
    }
    // What is kept is what a visitor reads: no file's name, and nothing said to the student.
    const recipe = forVisitors(drawn.g.recipe);
    if (recipe.title === NO_TITLE) {
      why = CANT.title;
      continue;
    }
    if ([markSaid(readGraph({ ...drawn.g, recipe })), ...(recipe.notes ?? [])].some(speaksToStudent)) {
      why = CANT.visitor;
      continue;
    }
    const checked = checkGraph(recipe, drawn.g.data);
    if (!checked.ok) {
      why = CANT.checks;
      continue;
    }
    return {
      figure: figureCalled(table.caption),
      page: table.rings!.page ?? at.page,
      box: table.rings!.box,
      sets: table.theirs!.sets.map((s) => s.name),
      rings,
      graph: { recipe, ...(drawn.g.data ? { rows: drawn.g.data } : {}) },
      chart: checked.chart,
      titled: title === null ? -1 : k,
      told: toldOf([...drawn.told, ...(table.notes ?? [])], recipe),
    };
  }
  return { cant: why };
}
