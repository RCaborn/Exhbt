import { z } from "zod/v4";
import { flowShown, FORMAT_LIMITS, FORMAT_RULES, FORMATS, formatOf, isFormat, isShown, shownSections, type Format, type Need } from "./formats";
import { asChart, CHART_LIMITS, ChartSchema, chartIssues, chartTexts, isReading, isProtected, publicChart, untouchedChart, type Chart } from "./charts";
import { GraphAskSchema, isSaid, publicRecipe, readRecipe, withoutMine, withoutOwn, withoutRecipe, type GraphExtras } from "../graph-recipe";
import type { Recipe } from "../graphs/recipe";
import { safeHref } from "./safe-href";

export { safeHref };

/**
 * An exhbt as stored (exhbts.blocks): the layout Rory set on 12 Nov 2026, as data, with the
 * optional parts as sections (13 Nov 2026). docs/decisions/0007, 0015; docs/phase-2.md section 6.
 *
 *   header:   photo + name (from the profile, not stored here) · skill boxes · the title, phrased as
 *             the question · the context line (gap), its bold run drawn as a highlight
 *   sidebar:  what it is (context) · where and when · the checks · the work · Save as PDF
 *   core:     the context line → the process flowchart (3 to 6 boxes). Its boxes are `flow`; its
 *             place among the sections is a marker, `{ id: "flow", kind: "flow" }` (decision 0027),
 *             and a doc with no marker is drawn as it always was (adopt, lib/exhbt/layouts.ts).
 *   sections: in the person's order: findings, graphs (0-2), images (0-2), a quote, what I'd do
 *             next, a link. Each can be added, removed and moved.
 *   footer:   the work (evidence) · trust badge (system)
 *
 * Drafts may break the limits (saving is never blocked); publishing may not (validateForPublish,
 * run on the server). Docs saved before sections existed are read by normaliseDoc. The page layout
 * (16 Nov 2026) is decision 0022: `whereWhen` and `summary` are optional, so older docs read as they are.
 *
 * Decision 0032 (26 Nov 2026): no part has to be filled in. A part with nothing in it is kept in the
 * working copy and not drawn for a visitor (isBlank, filledFlow); what a layout usually has is a
 * suggestion (suggestionsFor). A section's title can be the person's own (`title`, and `flowTitle`
 * and `refsTitle` on the doc), and a quote, a pull quote and a link's description can hold bold and
 * italic, kept as runs beside the plain words (`textRuns`, `descriptionRuns`; richOf).
 */

export const SCHEMA_VERSION = 2;

/**
 * `aim` and `conclusion` are drawn only by the research layout (decision 0024), the pull quote only
 * by the essay (decision 0028). Last, so the order of issues for the older kinds is unchanged. Never
 * "flow": the flowchart's marker is a section but not a kind, so every table keyed by kind is unchanged.
 */
export const SECTION_KINDS = ["findings", "graph", "image", "quote", "reflection", "link", "aim", "conclusion", "pullquote"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

/**
 * Hard limits, checked on publish. The editor shows them as it goes.
 *
 * The page as a whole has a word limit, `totalWords`; no part of it has one of its own (decision 0030,
 * Rory, 25 Nov 2026). What is here keeps the page's shape: how many of each thing there may be, the
 * characters a one-line field holds, a link's label, and the flowchart's boxes, whose words have to fit
 * the diagram. How long the AI writes each part is its own target, `draftTargets` in lib/ai/draft-targets.ts.
 *
 * Every `max` is a limit. Every `min` is only what the editor suggests (decision 0032): a flowchart of
 * two boxes or a single finding can be published.
 */
export const LIMITS = {
  /** The title is the question the work answers (decision 0022). */
  titleChars: 80,
  /**
   * A section's own title (decision 0032): one line. This is the most that holds on one line for a visitor on
   * a phone (390px wide), in every layout and every look, in the large heading the findings and the flowchart
   * take (e2e/your-way.spec.ts measures it). The Mono look sets it: its letters are all one width, and 25 of
   * them fill the line. The other looks hold 27 to 30 letters of ordinary words. A title all in capitals, or
   * of a font's widest letters, can still wrap to a second line; nothing overflows.
   */
  sectionTitleChars: 25,
  /** "What it is", e.g. "MSc Finance dissertation" (stored as `context`). */
  contextChars: 90,
  /** "Where and when", e.g. "University of St Andrews, August 2026". */
  whereWhenChars: 60,
  /** "My role", in the sidebar (decision 0028), e.g. "Stage manager". */
  myRoleChars: 60,
  skills: { max: 6, wordsEach: 3, charsEach: 32 },
  flow: { min: 3, max: 6, stepWords: 8, detailWords: 6 },
  /**
   * A project drawn as a story (decision 0053): a step, which has a line to itself and no box to fit, the student's own
   * sentence about it, what changed the work after a step and the sentence that came from, and the last box, which becomes
   * what was found. A draft is asked for `flow.stepWords` a step and one or two over still publish. With `story` off every
   * box keeps `flow.stepWords`. The characters are far past what the words need, in any language: they stop a
   * page being filled with one endless word. `shortChars` is a step, its detail and the turn, `longChars` a sentence, and
   * `textChars` the line under the title and the reflection.
   */
  story: { stepWords: 10, saidWords: 30, turnWords: 6, turnSaidWords: 30, findingWords: 14, shortChars: 160, longChars: 600, textChars: 4000 },
  /** What a tile prints of a project (decision 0050): its result as the title, and the line under it. */
  tile: { resultWords: 6, lineWords: 10, chars: 160 },
  findings: { min: 2, max: 4 },
  /** Graphs: up to 2, each one of a fixed set of kinds with its own caps (lib/exhbt/charts.ts, decision 0011). */
  charts: CHART_LIMITS,
  images: { max: 2 },
  /** Feedback someone gave, in their words, with their name and (optionally) role. */
  quote: { nameChars: 60, roleChars: 60 },
  /** A repository, demo or document: https only. `hrefOptional`: a layout may allow a link with no address (an essay's sources, decision 0028). */
  link: { labelWords: 8, hrefOptional: false },
  /** How many of each section an exhbt can have (decision 0015). */
  sections: { findings: 1, graph: CHART_LIMITS.max, image: 2, quote: 1, reflection: 1, link: 1, aim: 1, conclusion: 1, pullquote: 1 } satisfies Record<SectionKind, number>,
  /** Every word on the page (see wordCount). 150 is what the editor aims for; 200 is the limit. */
  totalWords: 200,
  targetWords: 150,
} as const;

type Widen<T> = { -readonly [K in keyof T]: T[K] extends number ? number : T[K] extends boolean ? boolean : T[K] extends object ? Widen<T[K]> : T[K] };
export type Limits = Omit<Widen<typeof LIMITS>, "sections"> & {
  sections: Record<SectionKind, number>;
  /** Fewest images a layout needs (a gallery: two). */
  minImages: number;
  /** Most graphs and images together (research: three), or null for no combined cap. */
  maxFigures: number | null;
};

/**
 * LIMITS with a layout's own caps merged over them (decision 0024). A case study's are LIMITS,
 * unchanged. Not named limitsFor: that's lib/plan-rules.ts.
 */
export function formatLimits(f: Format): Limits {
  const o = FORMAT_LIMITS[f] as {
    findings?: Partial<Limits["findings"]>;
    images?: Partial<Limits["images"]>;
    link?: Partial<Limits["link"]>;
    sections?: Partial<Record<SectionKind, number>>;
    minImages?: number;
    maxFigures?: number;
    targetWords?: number;
  };
  return {
    ...LIMITS,
    targetWords: o.targetWords ?? LIMITS.targetWords,
    findings: { ...LIMITS.findings, ...o.findings },
    images: { ...LIMITS.images, ...o.images },
    link: { ...LIMITS.link, ...o.link },
    sections: { ...LIMITS.sections, ...o.sections },
    minImages: o.minImages ?? 0,
    maxFigures: o.maxFigures ?? null,
  };
}

/**
 * Text with a little formatting: bold, italic and links, nothing else (decision 0007).
 * Stored as runs, rendered by components/exhbt/RichText.tsx. Never raw HTML.
 */
export const RunSchema = z.object({
  t: z.string(),
  b: z.boolean().optional(),
  i: z.boolean().optional(),
  /** https only; checked by safeHref before rendering. */
  href: z.string().optional(),
});
export const RichTextSchema = z.array(RunSchema);
export type Run = z.infer<typeof RunSchema>;
export type RichText = z.infer<typeof RichTextSchema>;

/** An optional string added after pages went live: a value of any other kind reads as none, so it can never stop a page being read. */
const LaterText = z.string().optional().catch(undefined);

/**
 * A box of the flowchart. The last three are for a project drawn as a story (decision 0053): `said`, the
 * student's own sentence about the step; `turn`, what changed the work after it, in a few words; `turnSaid`, the
 * sentence the turn came from. They sit on the step, so they go with it when it moves, and they are kept
 * whether or not the project is drawn as a story.
 */
export const FlowStepSchema = z.object({
  step: z.string(),
  detail: z.string().optional(),
  /** Group work: the person marked this step as theirs (lib/exhbt/marks.ts, decision 0048). Only their tap sets it; the AI is never asked. */
  mine: z.literal(true).optional().catch(undefined),
  said: LaterText,
  turn: LaterText,
  turnSaid: LaterText,
});

/** A graph: before/after, bars, grouped or stacked bars, a line, scatter, big numbers or a small table (lib/exhbt/charts.ts). */
export { ChartSchema };

export const ImageSchema = z.object({
  /** exhbt_files.id, served through a signed URL. */
  fileId: z.string(),
  /** Read aloud by screen readers; required to publish. */
  alt: z.string(),
  caption: RichTextSchema,
  /** The picture's size in pixels after the browser's resize, so a page knows its shape before it loads. Older images have none. */
  w: z.number().int().min(1).max(20000).optional(),
  h: z.number().int().min(1).max(20000).optional(),
  /** Marked by the person as how it was or how it is now (decision 0028). Only Before and after draws it; elsewhere it is kept. A value this code doesn't know reads as none. */
  stage: z.enum(["before", "after"]).optional().catch(undefined),
});

export const EvidenceSchema = z.union([
  z.object({ kind: z.literal("file"), fileId: z.string(), label: z.string() }),
  z.object({ kind: z.literal("link"), href: z.string(), label: z.string() }),
]);

/* ---------------- Sections (decision 0015) ---------------- */

/** Stable within a doc, so the editor keeps each section's fields as it moves. */
const SectionId = z.string().min(1).max(40);

/**
 * A section's own title (decision 0032), on the kinds a layout draws a heading over. Absent: the layout's
 * heading, which follows a layout switch. "": cleared, so no heading is drawn. Anything else is the
 * person's, kept through a switch. One line (LIMITS.sectionTitleChars). The flowchart's is `flowTitle` and
 * a list of links' is `refsTitle`, on the doc: the flowchart's marker holds nothing, and a list is no one section.
 */
const SectionTitle = z.string().optional();

export const FindingsSectionSchema = z.object({ id: SectionId, kind: z.literal("findings"), items: z.array(RichTextSchema), title: SectionTitle });
/**
 * `chart` is the graph every part of the app reads: the word count, the number check, the classic editor, search
 * and link pictures. `recipe` (decision 0046) is the same result drawn from the person's own rows, there only on a
 * graph made that way. `chart` is then its plain twin, built by code from the same numbers (lib/graph-twin.ts), and
 * `twin` is that chart's mark: a chart that no longer matches it was changed by hand, and wins. A recipe this copy
 * of the code can't read is dropped and the chart draws.
 *
 * The other three are the owner's alone, and publicDoc leaves them behind: `other` is the other graph of the pair
 * (every measurement, or the copied numbers), `said` is the mark of the graph the person said was right (isSaid,
 * lib/graph-recipe.ts), and `ask` is what the page asks about it. Until there is a yes, a visitor gets the project
 * as if the graph had never been made. A graph that loses its recipe while it waits leaves its chart waiting, with an
 * empty `said` (plainLeft).
 *
 * `mine` (decision 0058) is the student's own picture that this graph was read from, as its section stood when they said
 * "Yes, that's my graph". It is the owner's alone too, kept for "Use my picture again": publicDoc and liveDoc leave it
 * behind whatever else the graph keeps, and its file counts as one of the project's (lib/exhbt/doc-files.ts).
 */
export const GraphSectionSchema = z.object({
  id: SectionId,
  kind: z.literal("graph"),
  chart: ChartSchema,
  recipe: z.custom<Recipe>((v) => readRecipe(v) !== undefined).optional().catch(undefined),
  twin: z.string().optional().catch(undefined),
  other: z.custom<Recipe>((v) => readRecipe(v) !== undefined).optional().catch(undefined),
  said: z.string().max(40).optional().catch(""),
  ask: GraphAskSchema.optional().catch(undefined),
  mine: z.lazy(() => ImageSectionSchema).optional().catch(undefined),
});
/** Where a picked figure sits on its page: fractions of the page's width and height, from the top left. */
export const FigureBoxSchema = z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() });
export type FigureBox = z.infer<typeof FigureBoxSchema>;

/**
 * What a visual picked from the person's work is (decision 0025): a results graph or chart, a
 * results table, or another visual (a photo, a screenshot, a diagram, a poster, a map). A graph or
 * a table takes the place of the graph the draft drew; another visual sits beside it.
 */
export const FIGURE_KINDS = ["graph", "table", "other"] as const;
export type FigureKind = (typeof FIGURE_KINDS)[number];
export const isFigureKind = (v: unknown): v is FigureKind => typeof v === "string" && (FIGURE_KINDS as readonly string[]).includes(v);

/**
 * A figure Exhbt picked from the person's upload when it drafted the exhbt (decision 0017). It
 * may be someone else's to share (a supervisor's chart, a company's diagram), so publishing
 * waits until the person ticks that they may share it (`shareOk`). Only in the working copy:
 * publicDoc leaves it out of what employers see.
 */
export const PickedSchema = z.object({
  /** The uploaded file's name, for "From report.pdf, page 3". */
  from: z.string(),
  /** That file's exhbt_files.id, so the editor can show its other pages. Missing if it wasn't stored. */
  sourceFileId: z.string().optional(),
  /** The PDF page it is on, from 1. */
  page: z.number().int().min(1).optional(),
  /** A picture inside a Word or PowerPoint file: its path in the file, e.g. "ppt/media/image3.png". */
  media: z.string().optional(),
  /** The crop on the page (PDFs only). */
  box: FigureBoxSchema.optional(),
  /**
   * What the AI said it is when it picked it (decision 0025). Dropped when the person chooses
   * another page, and read as nothing if a later release wrote a kind this code doesn't know.
   */
  kind: z.enum(FIGURE_KINDS).optional().catch(undefined),
  /** Ticked: the person says they may share it. */
  shareOk: z.boolean(),
});
export type Picked = z.infer<typeof PickedSchema>;

export const ImageSectionSchema = ImageSchema.extend({ id: SectionId, kind: z.literal("image"), picked: PickedSchema.optional() });
/**
 * Someone else's words. `text` is the words, plain, and what every count and check reads. `textRuns` is the
 * same words with their bold and italic (decision 0032), there only when some of them are formatted: it is
 * beside the string, not in its place, so code from before 0032 still reads a quote (richOf says how the two
 * are read together). Who said it is optional, and a role is drawn only with a name.
 */
export const QuoteSectionSchema = z.object({ id: SectionId, kind: z.literal("quote"), text: z.string(), textRuns: RichTextSchema.optional(), name: z.string(), role: z.string(), title: SectionTitle });
export const ReflectionSectionSchema = z.object({ id: SectionId, kind: z.literal("reflection"), text: RichTextSchema, title: SectionTitle });
/** `href` is checked by safeHref; only the label and description show (and count). `descriptionRuns`: the description's bold and italic, beside it as a quote's are. */
export const LinkSectionSchema = z.object({ id: SectionId, kind: z.literal("link"), href: z.string(), label: z.string(), description: z.string(), descriptionRuns: RichTextSchema.optional() });

/** Research only: the aim or hypothesis, and the conclusion (decision 0024). Short formatted text, like "What I'd do next". */
export const AimSectionSchema = z.object({ id: SectionId, kind: z.literal("aim"), text: RichTextSchema, heading: z.enum(["aim", "hypothesis"]).optional(), title: SectionTitle });
export const ConclusionSectionSchema = z.object({ id: SectionId, kind: z.literal("conclusion"), text: RichTextSchema, title: SectionTitle });
/** Your own words, drawn large (the essay layout). `textRuns`: their bold and italic, beside the plain string as a quote's are. */
export const PullquoteSectionSchema = z.object({ id: SectionId, kind: z.literal("pullquote"), text: z.string(), textRuns: RichTextSchema.optional() });

export const FLOW_ID = "flow";
/** Where the flowchart sits among the sections. Its boxes stay in doc.flow. At most one. */
export const FlowMarkerSchema = z.object({ id: z.literal(FLOW_ID), kind: z.literal("flow") });
export type FlowMarker = z.infer<typeof FlowMarkerSchema>;

export const SectionSchema = z.discriminatedUnion("kind", [
  FindingsSectionSchema,
  GraphSectionSchema,
  ImageSectionSchema,
  QuoteSectionSchema,
  ReflectionSectionSchema,
  LinkSectionSchema,
  AimSectionSchema,
  ConclusionSectionSchema,
  PullquoteSectionSchema,
  FlowMarkerSchema,
]);
/** A section as stored, the flowchart's marker included. */
export type Section = z.output<typeof SectionSchema>;
/** Every section but the flowchart's marker. */
export type ContentSection = Exclude<Section, FlowMarker>;
export const isContent = (s: Section): s is ContentSection => s.kind !== "flow";
export type SectionOf<K extends SectionKind> = Extract<Section, { kind: K }>;

const DocSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  /** The exhbt's layout (decision 0024). Absent is a case study; never defaulted, so an old doc parses without it. */
  format: z.enum(FORMATS).optional(),
  title: z.string(),
  /**
   * "What it is", in the sidebar, e.g. "MSc Finance dissertation" (decision 0022). The key is
   * older than the name: it was the line under the title, and every stored doc already holds this.
   */
  context: z.string(),
  /** "Where and when", in the sidebar, e.g. "University of St Andrews, August 2026". Optional: older docs have none. */
  whereWhen: z.string().optional(),
  /** "My role", in the sidebar (decision 0028). Optional. */
  myRole: z.string().optional(),
  /** One sentence on what you found, for portfolio cards. Optional; exhbtSummary falls back to the first finding. */
  summary: z.string().optional(),
  /** The one number that sums it up, on job-link tiles and link previews (not on the page since decision 0022). Optional. */
  headline: z.object({ value: z.string(), label: z.string() }).optional(),
  /** The result in a few words, a tile's title (decision 0050), e.g. "Bad guesses down by a third". Optional. */
  result: LaterText,
  /** The line under a tile's title (decision 0050). Optional. */
  line: LaterText,
  /** The page is drawn as a story: the steps, the turn and the finding on one line into the graph (decision 0053). Absent: drawn as it always was. */
  story: z.literal(true).optional().catch(undefined),
  skills: z.array(z.string()),
  /**
   * The context line under the title: why the question matters. Its bold run is drawn as the
   * highlighted phrase, the gap (decision 0022). Called "The question" before the title became one.
   */
  gap: RichTextSchema,
  /** The process flowchart's boxes, up to 6. Where it sits is the marker in `sections`. */
  flow: z.array(FlowStepSchema),
  /** The flowchart has been taken off the page (decision 0027), which every layout allows (decision 0032). Never there with a marker: normaliseDoc deletes it. */
  flowOff: z.boolean().optional(),
  /** The flowchart's own title (decision 0032), as a section's `title` is: absent for the layout's heading, "" for none. Kept while the flowchart is off the page. */
  flowTitle: SectionTitle,
  /** The title over a list of links (research's "References", an essay's "Sources"), as a section's `title` is. */
  refsTitle: SectionTitle,
  /** The sections in page order, with the flowchart's marker among them once the doc is arranged (decision 0027). */
  sections: z.array(SectionSchema),
  /** The work, in the footer beside the trust badge (not a section: the badge's "source attached" reads it). */
  evidence: EvidenceSchema.optional(),
  /** Numbers the AI wrote that weren't found in the uploaded material (lib/exhbt/verify.ts); the editor flags each one. */
  unverified: z.array(z.string()).optional(),
  /**
   * On an AI draft made under decision 0048 (getsChecks, lib/folder/switch.ts). Absent on older drafts and on work written
   * by hand, which keep the older rules. `read`: nothing was listed to check, so the person has to say they have read it.
   * `we`: some of its steps were marked as theirs, so the words need a look. `marked`: when the drafting page last saved
   * the marks, so an editor opened before then can't wipe them (keepMarks, lib/exhbt/marks.ts). Never in the live copy (publicDoc).
   */
  checks: z.object({ read: z.literal(true).optional(), we: z.literal(true).optional(), marked: z.number().optional() }).optional().catch(undefined),
});
export type ExhbtDoc = z.infer<typeof DocSchema>;
export type FlowStep = z.infer<typeof FlowStepSchema>;
export type Image = z.infer<typeof ImageSchema>;
export type { Chart };

/**
 * An exhbt as stored before sections (schema version 1): findings, graphs and images at the top,
 * always drawn in that order. Rows like this are still in the database; normaliseDoc reads them.
 */
export type ExhbtDocV1 = Omit<ExhbtDoc, "schemaVersion" | "sections"> & {
  schemaVersion: 1;
  findings: RichText[];
  charts: Chart[];
  images: Image[];
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Every section with an id, and no id twice (a repeat or a missing one gets the next free `${kind}-n`).
 * The flowchart's marker always has the id `flow`, and no other section ever does.
 */
function withIds(sections: unknown[]): unknown[] {
  const seen = new Set<string>([FLOW_ID]);
  const ids = new Set(sections.map((s) => (isObject(s) && typeof s.id === "string" ? s.id : "")));
  return sections.map((s) => {
    if (!isObject(s)) return s;
    if (s.kind === "flow") return { id: FLOW_ID, kind: "flow" };
    let id = typeof s.id === "string" && s.id && !seen.has(s.id) ? s.id : "";
    if (!id) {
      const kind = typeof s.kind === "string" ? s.kind : "section";
      for (let n = 1; !id; n++) if (!ids.has(`${kind}-${n}`) && !seen.has(`${kind}-${n}`)) id = `${kind}-${n}`;
    }
    seen.add(id);
    const out: Record<string, unknown> = { ...s, id };
    if (out.kind === "graph" && isObject(out.chart)) out.chart = asChart(out.chart as Chart);
    if (out.kind === "graph" && "recipe" in out && !readRecipe(out.recipe)) {
      if (!isSaid(out as GraphExtras)) out.said = "";
      delete out.recipe;
    }
    // A chart left waiting for the person's yes keeps the two fields that say so.
    if (out.kind === "graph" && !out.recipe) for (const k of out.said === "" ? ["other", "ask"] : ["twin", "other", "said", "ask"]) delete out[k];
    if (out.kind === "graph" && "other" in out && !readRecipe(out.other)) delete out.other;
    if (out.kind === "graph" && "said" in out && typeof out.said !== "string") out.said = "";
    if (out.kind === "graph" && "ask" in out && !GraphAskSchema.safeParse(out.ask).success) delete out.ask;
    // The picture a graph was read from (decision 0058) is a whole picture section or nothing.
    if (out.kind === "graph" && "mine" in out && !ImageSectionSchema.safeParse(out.mine).success) delete out.mine;
    // Formatting kept beside a plain string (decision 0032) is read only while it spells that string, and has some formatting in it.
    const beside = BESIDE[String(out.kind)];
    if (beside && beside[1] in out && !spells(out[beside[1]], out[beside[0]])) delete out[beside[1]];
    return out;
  });
}

/** The fields stored as a plain string with their formatting beside it (decision 0032), by kind: [the words, their runs]. */
const BESIDE: Record<string, readonly [words: string, runs: string]> = { quote: ["text", "textRuns"], pullquote: ["text", "textRuns"], link: ["description", "descriptionRuns"] };

/** Whether `runs` are the formatting of exactly these words: runs that spell the string, at least one of them bold, italic or a link. */
function spells(runs: unknown, words: unknown): boolean {
  if (typeof words !== "string" || !Array.isArray(runs) || !runs.every((r) => isObject(r) && typeof r.t === "string")) return false;
  const list = runs as Run[];
  return list.map((r) => r.t).join("") === words && list.some((r) => r.b === true || r.i === true || typeof r.href === "string");
}

/**
 * Any stored exhbt in the current shape, without parsing it (it never throws; ExhbtDocSchema
 * runs it first). A doc saved before sections keeps its page as it was: findings, then each
 * graph, then each image, with fixed ids, so reading it twice gives the same doc. Graphs get their
 * kind (decision 0011). The work stays in the footer. Run by the store on every read, so every
 * reader sees sections; no migration, since blocks is jsonb.
 */
export function normaliseDoc(raw: unknown): ExhbtDoc {
  if (!isObject(raw)) return raw as ExhbtDoc;
  if (Array.isArray(raw.sections)) {
    // A layout this code doesn't know (written by a later release) reads as a case study, and a
    // section kind it doesn't know is left out of what is read, so no reader or schema ever meets one.
    // At most one flowchart marker (decision 0027): a second is dropped, and with one there, flowOff
    // goes, so the two can never disagree in a saved doc.
    const { format, ...rest } = raw;
    let markers = 0;
    const known = raw.sections.filter((s) => {
      if (!isObject(s)) return true;
      if (s.kind === "flow") return ++markers === 1;
      return (SECTION_KINDS as readonly string[]).includes(s.kind as string);
    });
    if (markers > 0) delete rest.flowOff;
    return { ...(isFormat(format) ? { ...rest, format } : rest), sections: withIds(known) } as ExhbtDoc;
  }
  const { findings, charts, images, ...rest } = raw;
  const sections: unknown[] = [];
  if (Array.isArray(findings) && findings.length) sections.push({ id: "findings", kind: "findings", items: findings });
  if (Array.isArray(charts)) charts.forEach((c, i) => sections.push({ id: `graph-${i + 1}`, kind: "graph", chart: c }));
  if (Array.isArray(images)) images.forEach((im, i) => sections.push({ ...(isObject(im) ? im : {}), id: `image-${i + 1}`, kind: "image" }));
  return { ...rest, schemaVersion: SCHEMA_VERSION, sections: withIds(sections) } as ExhbtDoc;
}

/** An exhbt, checked for shape. Docs saved before sections are read as sections first (normaliseDoc). */
export const ExhbtDocSchema = z.preprocess(normaliseDoc, DocSchema);

/* ---------------- Reading sections ---------------- */

/* Every helper here returns content sections only: only doc.sections and pageItems (lib/exhbt/layouts.ts) show the flowchart's marker. */

export const sectionsOf = <K extends SectionKind>(d: Pick<ExhbtDoc, "sections">, kind: K): SectionOf<K>[] =>
  d.sections.filter((s): s is SectionOf<K> => s.kind === kind);
/** The findings bullets, or none when there's no findings section. */
export const findingsOf = (d: Pick<ExhbtDoc, "sections">): RichText[] => sectionsOf(d, "findings")[0]?.items ?? [];
/** Whether a section is a graph the person hasn't said is right yet. One whose numbers are protected is only its index, and nobody is asked about it. */
const waits = (s: Section): boolean => s.kind === "graph" && !isProtected(s.chart) && !isSaid(s);
/** The graphs waiting for the person's yes, with each one's place in the doc's sections. Publishing goes ahead without them, and names them. */
export const graphsLeft = (d: Pick<ExhbtDoc, "sections">): { id: string; index: number; title: string }[] =>
  d.sections.flatMap((s, index) => (s.kind === "graph" && waits(s) ? [{ id: s.id, index, title: s.chart.title }] : []));
/**
 * The published copy as it may leave a store: no graph that is still waiting, and nothing that is the owner's alone.
 * publicDoc never writes either, so this is for a copy some other hand wrote. The same object comes back when it is clean.
 */
export function liveDoc(d: ExhbtDoc): ExhbtDoc {
  const sections = d.sections.flatMap((s): Section[] => (waits(s) ? [] : [s.kind !== "graph" ? s : isProtected(s.chart) ? withoutMine(withoutRecipe(s)) : withoutOwn(s)]));
  return sections.length === d.sections.length && sections.every((s, i) => s === d.sections[i]) ? d : { ...d, sections };
}

/** Every graph, in page order. */
export const chartsOf = (d: Pick<ExhbtDoc, "sections">): Chart[] => sectionsOf(d, "graph").map((s) => s.chart);
/** Every image, in page order. */
export const imagesOf = (d: Pick<ExhbtDoc, "sections">): SectionOf<"image">[] => sectionsOf(d, "image");

export function emptyDoc(): ExhbtDoc {
  return {
    schemaVersion: SCHEMA_VERSION,
    title: "",
    context: "",
    skills: [],
    gap: [],
    flow: [{ step: "" }, { step: "" }, { step: "" }],
    sections: [{ id: "findings", kind: "findings", items: [[], []] }],
  };
}

export const plain = (rt: RichText): string => rt.map((r) => r.t).join("");
export const words = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length;
/** Whether formatted text has any words in it. */
export const hasWords = (rt: RichText): boolean => rt.some((r) => r.t.trim().length > 0);
const said = (s: string | undefined): boolean => (s ?? "").trim().length > 0;

/* ---------------- Formatting kept beside a plain string (decision 0032) ---------------- */

/** Whether any of the runs is bold, italic or a link. */
export const isFormatted = (rt: RichText): boolean => rt.some((r) => r.b === true || r.i === true || r.href !== undefined);

/**
 * The words of a field stored as a plain string with its formatting beside it (a quote's and a pull quote's
 * `text` and `textRuns`, a link's `description` and `descriptionRuns`), as runs to draw. The string owns the
 * words: the runs are used only while they spell exactly that string, so a change made to the string alone
 * (by the classic editor, or by code from before 0032, which reads and writes only the string) is never drawn
 * in the formatting of the words it replaced. Otherwise the string, as one plain run.
 */
export const richOf = (plainWords: string, runs: RichText | undefined): RichText => (runs && isFormatted(runs) && plain(runs) === plainWords ? runs : text(plainWords));

/** What to store for such a field from the runs an editor holds: the plain words, and the runs only when some of them are formatted. */
export const besideOf = (runs: RichText): { words: string; runs: RichText | undefined } => ({ words: plain(runs), runs: isFormatted(runs) ? runs : undefined });

/** Runs with no link: bold and italic kept, any address dropped, and runs that are then alike joined. */
const unlinked = (runs: RichText): RichText =>
  runs.reduce<RichText>((out, run) => {
    const r: Run = { ...run };
    delete r.href;
    const last = out[out.length - 1];
    if (last && last.b === r.b && last.i === r.i) out[out.length - 1] = { ...last, t: last.t + r.t };
    else out.push(r);
    return out;
  }, []);

/**
 * The three fields that take bold and italic but no links (decision 0032: a quote's words, a pull quote, a link's
 * line) with any link taken out of their runs. The editor offers no Link there; a request built by hand could still
 * send one, so the server reads every save and publish through this (app/(app)/exhbts/[id]/actions.ts, readDoc).
 * The same doc when there is nothing to take out.
 */
export function withoutStrayLinks(doc: ExhbtDoc): ExhbtDoc {
  let changed = false;
  const fix = (runs: RichText | undefined): RichText | undefined => {
    if (!runs?.some((r) => r.href !== undefined)) return runs;
    changed = true;
    const next = unlinked(runs);
    return isFormatted(next) ? next : undefined;
  };
  const sections = doc.sections.map((s): Section => {
    if (s.kind === "quote" || s.kind === "pullquote") {
      const runs = fix(s.textRuns);
      if (runs === s.textRuns) return s;
      const next = { ...s, textRuns: runs };
      if (!runs) delete next.textRuns;
      return next;
    }
    if (s.kind === "link") {
      const runs = fix(s.descriptionRuns);
      if (runs === s.descriptionRuns) return s;
      const next = { ...s, descriptionRuns: runs };
      if (!runs) delete next.descriptionRuns;
      return next;
    }
    return s;
  });
  return changed ? { ...doc, sections } : doc;
}

/** Runs without the spaces at their two ends, as a plain string is trimmed before it is drawn. */
export function trimRuns(rt: RichText): RichText {
  const out = rt.map((r) => ({ ...r }));
  while (out.length && !out[0]!.t.trim()) out.shift();
  while (out.length && !out[out.length - 1]!.t.trim()) out.pop();
  if (out.length) {
    out[0]!.t = out[0]!.t.trimStart();
    out[out.length - 1]!.t = out[out.length - 1]!.t.trimEnd();
  }
  return out;
}

/* ---------------- What a visitor is shown (decision 0032) ---------------- */

/** A flowchart box with words in it: its step or its detail. */
export const boxFilled = (b: FlowStep): boolean => said(b.step) || said(b.detail);
/** The flowchart's boxes as a visitor sees them: the ones with words. With none, no flowchart is drawn at all. */
export const filledFlow = (flow: FlowStep[]): FlowStep[] => flow.filter(boxFilled);

/** Whether the page is drawn as a story (decision 0053): it was asked for, and its steps are on the page. */
export const tellsStory = (d: Pick<ExhbtDoc, "story" | "flowOff" | "sections">): boolean => d.story === true && flowShown(d);
/** The box that holds what was found, in a story: the last one with words, or -1 with none. */
export const findingAt = (flow: FlowStep[]): number => flow.reduce((at, s, i) => (boxFilled(s) ? i : at), -1);
/** The words a story adds to one step, in the order they are read. */
export const storyTexts = (s: FlowStep): string[] => [s.said ?? "", s.turn ?? "", s.turnSaid ?? ""];

/**
 * Whether a section has nothing to show a visitor. Nothing has to be filled in or removed (decision 0032):
 * a blank section stays in the working copy and the editor draws it with its placeholders, and the public
 * page, print, the published copy, the word count and the publish check all leave it out. The one
 * definition of "empty" for a section; a flowchart's is filledFlow.
 *  - findings: no finding has words;
 *  - a graph: nothing typed in it, its title included;
 *  - an image: never (a picture is something; one the page has no address for is left out by the page itself);
 *  - a quote or a pull quote: no words (a name with no quote is not a quote);
 *  - what I'd do next, an aim, a conclusion: no words;
 *  - a link: no label, no description and no address.
 */
export function isBlank(s: ContentSection): boolean {
  switch (s.kind) {
    case "findings":
      return !s.items.some(hasWords);
    case "graph":
      return !said(s.chart.title) && untouchedChart(s.chart);
    case "image":
      return false;
    case "quote":
    case "pullquote":
      return !said(s.text);
    case "reflection":
    case "aim":
    case "conclusion":
      return !hasWords(s.text);
    case "link":
      return !said(s.label) && !said(s.description) && !said(s.href);
  }
}

/** Who said a quote, as the page draws it under the words: the name, then the role. "" with no name: a role is drawn only with a name. */
export const attributionOf = (s: Pick<SectionOf<"quote">, "name" | "role">): string => (said(s.name) ? [s.name.trim(), s.role.trim()].filter(Boolean).join(", ") : "");

/**
 * Whether the page has anything on it besides its title: a context line, a flowchart box with words, or a
 * section with something in it. Publishing needs it (decision 0032): a title alone is not a page.
 */
export const hasBody = (d: ExhbtDoc): boolean => hasWords(d.gap) || (flowShown(d) && filledFlow(d.flow).length > 0) || shownSections(d).some(({ s }) => !isBlank(s));

/**
 * One sentence on what the exhbt found, for portfolio cards and the featured band: the summary
 * the person wrote, or else the first finding as plain text. Empty when there's neither.
 */
export function exhbtSummary(d: Pick<ExhbtDoc, "summary" | "sections"> & Partial<Pick<ExhbtDoc, "flow" | "story" | "flowOff">>): string {
  const own = d.summary?.trim();
  if (own) return own;
  // A story says what was found in its last box, and "What I found" adds to that.
  const found = d.flow && tellsStory(d) ? d.flow[findingAt(d.flow)]?.step.trim() : "";
  if (found) return found;
  const first = findingsOf(d).find((f) => plain(f).trim());
  return first ? plain(first).trim() : "";
}

/**
 * Every text a section puts on the page, for the word cap. Image alt text and link addresses don't show, so
 * they're left out. The flowchart's marker has none: its boxes are doc.flow. A section with nothing to show
 * (isBlank) puts nothing on the page, and a quote's role shows only with a name (decision 0032). A section's
 * title is not counted, the person's own no more than the layout's ever was: it is one short line.
 */
export function sectionTexts(s: Section): string[] {
  if (s.kind !== "flow" && isBlank(s)) return [];
  switch (s.kind) {
    case "flow":
      return [];
    case "pullquote":
      return [s.text];
    case "findings":
      return s.items.map(plain);
    case "graph":
      // A graph drawn from the person's files keeps a plain table of itself, and its readings aren't words, no more than the values of any other graph are (decision 0009).
      return s.recipe ? chartTexts(s.chart).filter((t) => !isReading(t)) : chartTexts(s.chart);
    case "image":
      return [plain(s.caption)];
    case "quote":
      return said(s.name) ? [s.text, s.name, s.role] : [s.text];
    case "reflection":
      return [plain(s.text)];
    case "link":
      return [s.label, s.description];
    case "aim":
    case "conclusion":
      return [plain(s.text)];
  }
}

/**
 * Every word on the page, for the 200-word cap (Rory, 12 and 13 Nov 2026: "200 should cap
 * everything", "even if you add, it is within limit"): header, skills, headline, what it is, where
 * and when, my role, the summary (it shows on portfolio cards), the context line, the
 * flowchart, every section (findings, every word on the graphs, image captions, the quote with its
 * name and role, what I'd do next, the link's label and description, the pull quote) and the
 * evidence label. Only image alt text and link addresses are left out: they aren't shown on the
 * page. A flowchart taken off the page (decision 0027) isn't counted, nor is a section with nothing
 * to show, nor any section's title (decision 0032; sectionTexts). A story's own words count whether or
 * not the visitor has opened them (decision 0053), and only while the page is drawn as one. A tile's title
 * and line count as the summary does (decision 0050).
 */
export function wordCount(d: ExhbtDoc): number {
  return [
    d.title,
    d.context,
    d.whereWhen ?? "",
    d.myRole ?? "",
    d.summary ?? "",
    ...d.skills,
    d.headline?.value ?? "",
    d.headline?.label ?? "",
    d.result ?? "",
    d.line ?? "",
    plain(d.gap),
    ...(flowShown(d) ? d.flow.flatMap((s) => [s.step, s.detail ?? "", ...(tellsStory(d) ? storyTexts(s) : [])]) : []),
    // A kind the layout doesn't draw is kept but not counted (decision 0024).
    ...shownSections(d).flatMap(({ s }) => sectionTexts(s)),
    d.evidence?.label ?? "",
  ].reduce((n, s) => n + words(s), 0);
}

export type Issue = { path: string; message: string };

/** What a person calls a kind, in messages ("Only one quote."). The case study's wording is unchanged. */
function oneOf(kind: SectionKind, L: Limits): string {
  switch (kind) {
    case "findings":
      return "Only one findings section.";
    case "graph":
      return L.sections.graph === 1 ? "Only one graph." : `Up to ${L.sections.graph} graphs.`;
    case "image":
      return `Up to ${L.sections.image} images.`;
    case "quote":
      return "Only one quote.";
    case "reflection":
      return "Only one section on what you'd do next.";
    case "link":
      return L.sections.link === 1 ? "Only one link." : `Up to ${L.sections.link} links.`;
    case "aim":
      return "Only one aim or hypothesis.";
    case "conclusion":
      return "Only one conclusion.";
    case "pullquote":
      return "Only one pull quote.";
  }
}

/**
 * Whether the doc has what one of its layout's needs asks for (FORMAT_RULES[f].needs). `counts` says which
 * sections count towards it: every one that is there (layoutNotes, for the classic editor's list), or only
 * those with something to show a visitor (suggestionsFor passes `(s) => !isBlank(s)`).
 */
export function needMet(doc: ExhbtDoc, n: Need, counts: (s: ContentSection) => boolean = () => true): boolean {
  switch (n.need) {
    case "count":
      return n.kinds.reduce((sum, k) => sum + sectionsOf(doc, k).filter(counts).length, 0) >= n.min;
    case "results":
      // The work's own graph or results table, picked in place of a drafted graph (decision 0025), shows what came of the work as a graph does.
      return doc.sections.some((s) => isContent(s) && counts(s) && (s.kind === "findings" || s.kind === "graph" || (s.kind === "image" && (s.picked?.kind === "graph" || s.picked?.kind === "table"))));
    case "stages": {
      const images = sectionsOf(doc, "image");
      return images.some((s) => s.stage === "before") && images.some((s) => s.stage === "after");
    }
    case "myRole":
      return words(doc.myRole ?? "") > 0;
  }
}

/**
 * What stops publishing. Each issue has a path the editor can point at
 * (e.g. "flow.2.step", "sections.0.items.1"). Empty means it can be published.
 *
 * Since decision 0032 (Rory, 26 Nov 2026: "optionality in filling in all sections or not") nothing has to
 * be filled in, and what a layout usually has is a suggestion (suggestionsFor), not a rule. What is left is
 * what keeps a page honest, readable by everyone and in one piece:
 *  - a title, and something on the page besides it (hasBody);
 *  - the page's total of words (decision 0030);
 *  - a description for each picture, and the tick that a figure taken from the person's files may be shared;
 *  - the most there may be of each thing, and the room a one-line field has: the title, the sidebar's
 *    facts, a skill, a flowchart box and its detail, a quote's name and role, a link's label, a section's
 *    own title;
 *  - links that open: https only, in formatted text, in a link section and for the work; a link section with
 *    words but no address (except where the layout lets a source go without one);
 *  - a graph that has been started: its own checks (lib/exhbt/charts.ts), because half a graph misleads.
 * A section with nothing to show (isBlank) and a flowchart box with no words are not drawn, so they are not
 * checked either. The server adds the plan, the username, the "this is my work" tick and the numbers to check.
 *
 * Most paths name a field on the page. These name none, and the new editor puts an anchor on the
 * page for each (decision 0026); a new shape of path added here must be given one there too:
 *  - ""                  the whole exhbt: the word cap, and a doc that can't be read at all.
 *  - "sections"          how many of a kind (more than the layout allows), and research's cap on graphs
 *                        and images together.
 *  - "flow"              how many boxes the flowchart has (too many).
 *  - "skills"            how many skills there are (too many).
 *  - "sections.N.items"  how many findings that findings section has (too many).
 *  - "sections.N.chart…" anything inside graph N (its title, rows, series, points, tiles, labels):
 *                        a graph's figures are edited in its sheet, not on the page.
 * Some name a field the page doesn't draw, edited in an edit-only control over its part instead:
 * "sections.N.alt", "sections.N.href", "sections.N.picked.shareOk", and "evidence" (the work, in the sidebar).
 * "A title alone is not a page" is reported at "gap", the first thing under the title: it is empty whenever
 * that issue arises, so, like any empty field, it is not mentioned until the person tries to publish.
 */
export function validateForPublish(d: ExhbtDoc): Issue[] {
  const out: Issue[] = [];
  const need = (ok: boolean, path: string, message: string) => {
    if (!ok) out.push({ path, message });
  };
  const parsed = ExhbtDocSchema.safeParse(d);
  if (!parsed.success) return [{ path: "", message: "This project couldn't be read. Reload and try again." }];
  const doc = parsed.data;
  // The layout sets the caps and which kinds are checked: a kind it doesn't draw is kept but not checked (decision 0024).
  const F = formatOf(doc);
  const L = formatLimits(F);
  const kinds = new Set<SectionKind>(FORMAT_RULES[F].kinds);
  const httpsOnly = (rt: RichText, path: string) => need(!rt.some((r) => r.href !== undefined && safeHref(r.href) === null), path, "Links must start with https://.");
  const titled = (own: string | undefined, path: string) => need((own ?? "").length <= L.sectionTitleChars, path, `Keep this title to ${L.sectionTitleChars} characters.`);

  need(doc.title.trim().length > 0, "title", "Add a title.");
  need(doc.title.length <= L.titleChars, "title", `Keep the title to ${L.titleChars} characters.`);
  need(doc.context.length <= L.contextChars, "context", `Keep "What it is" to ${L.contextChars} characters.`);
  need((doc.whereWhen ?? "").length <= L.whereWhenChars, "whereWhen", `Keep "Where and when" to ${L.whereWhenChars} characters.`);
  need((doc.myRole ?? "").length <= L.myRoleChars, "myRole", `Keep "My role" to ${L.myRoleChars} characters.`);
  need(words(doc.result ?? "") <= L.tile.resultWords, "result", `Keep the result to ${L.tile.resultWords} words.`);
  need(words(doc.line ?? "") <= L.tile.lineWords, "line", `Keep the line under it to ${L.tile.lineWords} words.`);
  const room = (s: string | undefined, most: number, path: string) => need((s ?? "").length <= most, path, `Keep this to ${most} characters.`);
  for (const k of ["result", "line"] as const) room(doc[k], L.tile.chars, k);

  need(doc.skills.length <= L.skills.max, "skills", `Up to ${L.skills.max} skills.`);
  doc.skills.forEach((s, i) => need(words(s) <= L.skills.wordsEach && s.length <= L.skills.charsEach, `skills.${i}`, "Keep each skill short."));

  httpsOnly(doc.gap, "gap");
  // A title alone is not a page. Reported at the context line, which is empty whenever this arises.
  // A graph still waiting for the person's yes stays behind, so it holds nothing up and is nothing on the page.
  const goes = liveDoc(doc);
  need(hasBody(goes), "gap", "Add something besides the title: a line of context here, or a section below.");

  // A flowchart taken off the page (decision 0027) is kept, not checked. A box with no words is not drawn.
  if (flowShown(doc)) {
    need(doc.flow.length <= L.flow.max, "flow", `Up to ${L.flow.max} boxes in the flowchart.`);
    const story = tellsStory(doc);
    const finding = story ? findingAt(doc.flow) : -1;
    doc.flow.forEach((s, i) => {
      if (i === finding) need(words(s.step) <= L.story.findingWords, `flow.${i}.step`, `Keep what you found to ${L.story.findingWords} words.`);
      else if (story) need(words(s.step) <= L.story.stepWords, `flow.${i}.step`, `Keep each step to ${L.story.stepWords} words.`);
      else need(words(s.step) <= L.flow.stepWords, `flow.${i}.step`, `Keep each box to ${L.flow.stepWords} words.`);
      need(words(s.detail ?? "") <= L.flow.detailWords, `flow.${i}.detail`, `Keep the detail to ${L.flow.detailWords} words.`);
      if (!story) return;
      need(words(s.said ?? "") <= L.story.saidWords, `flow.${i}.said`, `Keep the sentence to ${L.story.saidWords} words.`);
      need(words(s.turn ?? "") <= L.story.turnWords, `flow.${i}.turn`, `Keep the turn to ${L.story.turnWords} words.`);
      need(words(s.turnSaid ?? "") <= L.story.turnSaidWords, `flow.${i}.turnSaid`, `Keep the turn's sentence to ${L.story.turnSaidWords} words.`);
      for (const k of ["step", "detail", "turn"] as const) room(s[k], L.story.shortChars, `flow.${i}.${k}`);
      for (const k of ["said", "turnSaid"] as const) room(s[k], L.story.longChars, `flow.${i}.${k}`);
    });
    if (story) {
      room(plain(doc.gap), L.story.textChars, "gap");
      doc.sections.forEach((s, n) => s.kind === "reflection" && room(plain(s.text), L.story.textChars, `sections.${n}.text`));
    }
    need(!story || doc.flow.filter((s) => said(s.turn)).length <= 1, "flow", "A story turns once. Take one of the turns out.");
    titled(doc.flowTitle, "flowTitle");
  }
  titled(doc.refsTitle, "refsTitle");

  // Sections: how many of each (more than the layout allows is an error; nothing is hidden), and research's cap on graphs and images together.
  for (const kind of SECTION_KINDS) if (kinds.has(kind)) need(sectionsOf(doc, kind).length <= L.sections[kind], "sections", oneOf(kind, L));
  const nFigures = sectionsOf(doc, "image").length + sectionsOf(doc, "graph").length;
  need(L.maxFigures === null || nFigures <= L.maxFigures, "sections", `Up to ${L.maxFigures} figures, graphs and images together.`);

  doc.sections.forEach((s, n) => {
    // A kind the layout doesn't draw, and a section with nothing to show: kept, not drawn, so not checked.
    if (s.kind === "flow" || !kinds.has(s.kind) || isBlank(s)) return;
    const p = `sections.${n}`;
    switch (s.kind) {
      case "findings":
        titled(s.title, `${p}.title`);
        need(s.items.length <= L.findings.max, `${p}.items`, `Up to ${L.findings.max} findings.`);
        s.items.forEach((f, i) => httpsOnly(f, `${p}.items.${i}`));
        break;
      case "graph":
        if (!waits(s)) out.push(...chartIssues(s.chart, `${p}.chart`));
        // A graph drawn again from a figure of their upload shows what that figure showed, so it is held to the figure's own tick (decisions 0017 and 0058).
        need(!s.mine?.picked || s.mine.picked.shareOk, `${p}.mine.picked.shareOk`, "This graph was drawn from a figure in your report. Use my picture again, tick that you may share it, then draw it again.");
        break;
      case "image":
        // A figure picked from their upload may not be theirs to share (decision 0017).
        need(!s.picked || s.picked.shareOk, `${p}.picked.shareOk`, "Tick that you may share this figure, or remove it.");
        need(s.alt.trim().length > 0, `${p}.alt`, "Describe the image for people who can't see it.");
        httpsOnly(s.caption, `${p}.caption`);
        break;
      case "quote":
        titled(s.title, `${p}.title`);
        httpsOnly(s.textRuns ?? [], `${p}.text`);
        need(s.name.length <= L.quote.nameChars, `${p}.name`, `Keep the name to ${L.quote.nameChars} characters.`);
        need(s.role.length <= L.quote.roleChars, `${p}.role`, `Keep the role to ${L.quote.roleChars} characters.`);
        break;
      case "reflection":
      case "aim":
      case "conclusion":
        titled(s.title, `${p}.title`);
        httpsOnly(s.text, `${p}.text`);
        break;
      case "link":
        // A layout may allow a link with no address (an essay's sources); one it has must still be https.
        need(safeHref(s.href) !== null || (L.link.hrefOptional && s.href.trim() === ""), `${p}.href`, "Use a full https:// link.");
        need(words(s.label) <= L.link.labelWords, `${p}.label`, `Keep the label to ${L.link.labelWords} words.`);
        httpsOnly(s.descriptionRuns ?? [], `${p}.description`);
        break;
      case "pullquote":
        httpsOnly(s.textRuns ?? [], `${p}.text`);
        break;
    }
  });

  if (doc.evidence?.kind === "link") need(safeHref(doc.evidence.href) !== null, "evidence", "Use a full https:// link to the work.");

  need(wordCount(goes) <= L.totalWords, "", `Keep the whole write-up to ${L.totalWords} words (it's ${wordCount(goes)}).`);
  return out;
}

/**
 * What the editor suggests and nothing requires (decision 0032): what a page of the doc's layout usually
 * has and this one lacks (FORMAT_RULES[f].needs, in their order and words), then a flowchart of fewer boxes
 * than most have, then a findings section of fewer points than most have. Only what a visitor would see
 * counts, so an aim section with no words does not answer "Add your aim or hypothesis". Each has a path as an
 * issue has, for the jump: "sections" (the "+" at the end of the page), "myRole", "flow", "sections.N.items".
 * None of them stops publishing, counts in "things to fix" or marks a field. Empty for a doc that can't be read.
 */
export function suggestionsFor(d: ExhbtDoc): Issue[] {
  const parsed = ExhbtDocSchema.safeParse(d);
  if (!parsed.success) return [];
  const doc = parsed.data;
  const F = formatOf(doc);
  const L = formatLimits(F);
  const drawn = (s: ContentSection) => !isBlank(s) && !waits(s);
  const out: Issue[] = FORMAT_RULES[F].needs.filter((n) => !needMet(doc, n, drawn)).map((n) => ({ path: n.need === "myRole" ? "myRole" : "sections", message: n.message }));
  const boxes = flowShown(doc) ? filledFlow(doc.flow).length : 0;
  if (boxes > 0 && boxes < L.flow.min) out.push({ path: "flow", message: `Most flowcharts have at least ${L.flow.min} boxes. Add another if it helps.` });
  for (const { s, i } of shownSections(doc)) {
    if (s.kind !== "findings") continue;
    const points = s.items.filter(hasWords).length;
    if (points > 0 && points < L.findings.min) out.push({ path: `sections.${i}.items`, message: `Most pages have at least ${L.findings.min} points here. Add another if you have one.` });
  }
  return out;
}

/** A box as it goes live: a story's words only on a page drawn as one, and none of them empty. The same box when there is nothing to leave out. */
function publicStep(s: FlowStep, story: boolean): FlowStep {
  const out = (["said", "turn", "turnSaid"] as const).filter((k) => k in s && !(story && said(s[k])));
  if (out.length === 0) return s;
  const next = { ...s };
  for (const k of out) delete next[k];
  return next;
}

/**
 * The copy employers see, made when an exhbt is published (lib/store.ts publishExhbt): the same
 * doc, except that a graph whose numbers are protected keeps only its index, never the figures
 * typed in (decision 0011), wherever its section sits, and a picked figure's note of where it came
 * from stays in the working copy (decision 0017). A section the layout doesn't draw (an aim outside
 * research) stays in the working copy too (decision 0024).
 *
 * The published copy keeps the order (decision 0027): the flowchart's marker stays where it is and
 * flowOff is kept, so an arranged doc goes live as arranged. A flowchart taken off the page goes live
 * with no boxes (`flow: []`); its boxes stay in the working copy.
 *
 * It holds only what a visitor is shown (decision 0032): a section with nothing in it, a finding or a
 * flowchart box with no words, an empty skill and a role with no name all stay in the working copy.
 * The marker and the order are never changed for that: a flowchart with no box left goes live with its
 * marker and `flow: []`, and the page draws no flowchart for it.
 *
 * A story's own words (decision 0053) go live only on a page drawn as one, and a tile's title or line only
 * with words in it. A page with none of them goes live exactly as it did before they existed.
 */
export function publicDoc(raw: ExhbtDoc): ExhbtDoc {
  const d = normaliseDoc(raw);
  const sections = d.sections.flatMap((s): Section[] => {
    if (s.kind === "flow") return [s];
    // A kind the layout doesn't draw, and a section with nothing to show, stay in the working copy, not in what employers see.
    if (!isShown(d, s) || isBlank(s)) return [];
    switch (s.kind) {
      case "graph": {
        // Nobody has said this one is right: the page is the one it would be if the graph had never been made.
        if (waits(s)) return [];
        // A graph whose numbers are protected is today's chart and nothing else: no row, row name or column goes live.
        // Nor does the picture it was read from (decision 0058): that is kept for its owner alone.
        const shown = { ...withoutMine(withoutRecipe(s)), chart: publicChart(s.chart) };
        return [s.recipe && !isProtected(s.chart) ? { ...shown, recipe: publicRecipe(s.recipe) } : shown];
      }
      case "image": {
        if (!s.picked) return [s];
        const rest = { ...s };
        delete rest.picked;
        return [rest];
      }
      case "findings":
        return [s.items.every(hasWords) ? s : { ...s, items: s.items.filter(hasWords) }];
      case "quote":
        return [said(s.name) || !said(s.role) ? s : { ...s, role: "" }];
      default:
        return [s];
    }
  });
  const story = tellsStory(d);
  const next: ExhbtDoc = { ...d, flow: flowShown(d) ? filledFlow(d.flow).map((s) => publicStep(s, story)) : [], sections };
  if ("result" in next && !said(next.result)) delete next.result;
  if ("line" in next && !said(next.line)) delete next.line;
  if (d.skills.some((s) => !said(s))) next.skills = d.skills.filter(said);
  // What the person still has to check is theirs alone.
  delete next.checks;
  if (next.unverified?.length) next.unverified = [];
  return next;
}

/** Plain text to runs, for drafts and for tests. */
export const text = (t: string): RichText => (t ? [{ t }] : []);

/**
 * The context line as runs, with `phrase` (the gap) marked: the bold run the page draws as a
 * highlight (decision 0022). The first place the phrase occurs, as written; plain text when it's
 * empty or not in the line, so the AI can't highlight words that aren't there.
 */
export function withHighlight(line: string, phrase: string): RichText {
  const t = line.trim();
  const p = phrase.trim().replace(/^["“‘']+|["”’']+$/g, "").trim();
  const at = p ? t.indexOf(p) : -1;
  if (at < 0) return text(t);
  return [{ t: t.slice(0, at) }, { t: p, b: true }, { t: t.slice(at + p.length) }].filter((r) => r.t.length > 0);
}
