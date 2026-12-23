import { z } from "zod/v4";
import { sameJson } from "../json";
import { ChartSchema, emptyDoc, findingsOf, plain, storyTexts, type Chart, type ExhbtDoc, type FlowStep, type RichText } from "./blocks";
import { sameChart } from "./charts";
import { normaliseNumber, numbersIn, numbersInDoc, unverifiedNumbers } from "./verify";

/**
 * The parts of an exhbt the AI drafts, and so the parts it can rewrite or be undone to
 * (docs/phase-2.md section 6). Pure, so the editor, the server actions and the tests share it.
 * Graphs, images, the other sections and the evidence link are not here: the person adds those.
 * "findings" is the findings section (decision 0015), wherever it sits.
 */

export const DRAFT_BLOCKS = ["header", "gap", "flow", "findings", "skills"] as const;
export type DraftBlock = (typeof DRAFT_BLOCKS)[number];
export const isDraftBlock = (v: unknown): v is DraftBlock => typeof v === "string" && (DRAFT_BLOCKS as readonly string[]).includes(v);

/** What a person calls each part: "Rewrite the process", "Back to the AI version of the findings". */
export const BLOCK_NAMES: Record<DraftBlock, string> = {
  header: "title",
  gap: "context",
  flow: "process",
  findings: "findings",
  skills: "skills",
};

export type BlockValues = {
  /** whereWhen and summary are missing from AI versions kept before decision 0022, and result and line from those before 0050; applyBlock then leaves the doc's own. */
  header: { title: string; context: string; whereWhen?: string; summary?: string; headline?: { value: string; label: string }; result?: string; line?: string };
  gap: RichText;
  flow: FlowStep[];
  findings: RichText[];
  skills: string[];
};
export type BlockValue<K extends DraftBlock = DraftBlock> = BlockValues[K];

/** The latest AI version of each block, and the numbers in it that weren't in the source. */
export type AiVersion = {
  blocks: { [K in DraftBlock]?: BlockValues[K] };
  unverified: { [K in DraftBlock]?: string[] };
  /** The graphs the draft drew that a figure from the work took the place of (decision 0025), kept so the editor can offer them back (decision 0026). */
  graphs?: Chart[];
  /**
   * The graphs the draft drew, as it drew them, written once when the exhbt is drafted. The figure route
   * (/api/exhbts/[id]/figure) removes graphs only while every graph on the exhbt is one of these, that is,
   * while it is still the fresh draft. Missing from AI versions kept before this: then nothing is removed.
   */
  drafted?: Chart[];
};

export const emptyAiVersion = (): AiVersion => ({ blocks: {}, unverified: {} });

/**
 * An AI version as stored (JSON, lib/draft-tools.ts), read back: its blocks and flags, and its
 * graphs when they read as a list of charts (each by ChartSchema); otherwise no `graphs` key.
 * Nothing stored, or nothing readable, is the empty version.
 */
export function readAiVersion(raw: string | null): AiVersion {
  if (!raw) return emptyAiVersion();
  try {
    const v = JSON.parse(raw) as Partial<AiVersion> & { graphs?: unknown };
    const graphs = z.array(ChartSchema).safeParse(v.graphs);
    const drafted = z.array(ChartSchema).safeParse((v as { drafted?: unknown }).drafted);
    return { blocks: v.blocks ?? {}, unverified: v.unverified ?? {}, ...(graphs.success ? { graphs: graphs.data } : {}), ...(drafted.success ? { drafted: drafted.data } : {}) };
  } catch {
    return emptyAiVersion();
  }
}

export function blockValue<K extends DraftBlock>(doc: ExhbtDoc, key: K): BlockValues[K];
export function blockValue(doc: ExhbtDoc, key: DraftBlock): BlockValue {
  switch (key) {
    case "header":
      return {
        title: doc.title,
        context: doc.context,
        ...(doc.whereWhen !== undefined ? { whereWhen: doc.whereWhen } : {}),
        ...(doc.summary !== undefined ? { summary: doc.summary } : {}),
        ...(doc.headline ? { headline: doc.headline } : {}),
        ...(doc.result !== undefined ? { result: doc.result } : {}),
        ...(doc.line !== undefined ? { line: doc.line } : {}),
      };
    case "gap":
      return doc.gap;
    case "flow":
      return doc.flow;
    case "findings":
      return findingsOf(doc);
    case "skills":
      return doc.skills;
  }
}

/**
 * The doc with the findings section's bullets replaced; one is added if there's none: straight after the
 * flowchart's marker when the doc has one, otherwise first (the flowchart is then drawn before every section).
 */
function withFindings(doc: ExhbtDoc, items: RichText[]): ExhbtDoc {
  if (doc.sections.some((s) => s.kind === "findings")) {
    return { ...doc, sections: doc.sections.map((s) => (s.kind === "findings" ? { ...s, items } : s)) };
  }
  const id = doc.sections.some((s) => s.id === "findings") ? `findings-${doc.sections.length + 1}` : "findings";
  const at = doc.sections.findIndex((s) => s.kind === "flow") + 1;
  return { ...doc, sections: [...doc.sections.slice(0, at), { id, kind: "findings", items }, ...doc.sections.slice(at)] };
}

export function applyBlock<K extends DraftBlock>(doc: ExhbtDoc, key: K, value: BlockValues[K]): ExhbtDoc;
export function applyBlock(doc: ExhbtDoc, key: DraftBlock, value: BlockValue): ExhbtDoc {
  switch (key) {
    case "header": {
      const v = value as BlockValues["header"];
      // Rewrites no longer write a headline number (decision 0022), so one the doc has is kept unless the value brings its own.
      const { headline: _old, ...rest } = doc;
      void _old;
      const headline = v.headline ?? doc.headline;
      return {
        ...rest,
        title: v.title,
        context: v.context,
        ...(v.whereWhen !== undefined ? { whereWhen: v.whereWhen } : {}),
        ...(v.summary !== undefined ? { summary: v.summary } : {}),
        ...(headline ? { headline } : {}),
        ...(v.result !== undefined ? { result: v.result } : {}),
        ...(v.line !== undefined ? { line: v.line } : {}),
      };
    }
    case "gap":
      return { ...doc, gap: value as RichText };
    case "flow":
      return { ...doc, flow: value as FlowStep[] };
    case "findings":
      return withFindings(doc, value as RichText[]);
    case "skills":
      return { ...doc, skills: value as string[] };
  }
}

/**
 * Same words, same order, same formatting. Compared by what the two hold, not as JSON text: the
 * editor compares a block of the stored exhbt (out of jsonb, keys reordered) with the AI version's
 * (out of a file, keys as written), and a bold run or a headline number reads `b, t` in one and
 * `t, b` in the other.
 */
export const sameBlock = (a: unknown, b: unknown): boolean => sameJson(a, b);

/**
 * Whether every graph on the exhbt is one the draft drew (`drafted`, from the AI version): the figure
 * route's test for an exhbt that is still the fresh draft. A graph the person made or changed is not
 * among them, so it answers false; so does any graph when the draft's graphs were never recorded.
 * With no graph on the exhbt there is nothing to ask, and the answer is true.
 *
 * Graphs are compared as graphs (sameChart), never as JSON text: the exhbt comes out of a jsonb column
 * with its keys reordered, and `drafted` out of a file with them as written, so on the live site their
 * text never matched and no drafted graph was ever taken off (release 2 review, figure-fresh-key-order).
 */
export function graphsAsDrafted(doc: Pick<ExhbtDoc, "sections">, drafted: Chart[] | undefined): boolean {
  const drewIt = (chart: unknown) => (drafted ?? []).some((d) => sameChart(d, chart));
  return doc.sections.every((s) => s.kind !== "graph" || drewIt(s.chart));
}

/** Every block's AI version from a freshly drafted doc. */
export function aiVersionOf(doc: ExhbtDoc, source: string, extraUnverified: string[] = []): AiVersion {
  const out = emptyAiVersion();
  for (const key of DRAFT_BLOCKS) {
    (out.blocks as Record<string, unknown>)[key] = structuredClone(blockValue(doc, key));
    out.unverified[key] = flagsForBlock(doc, key, source, extraUnverified);
  }
  out.drafted = doc.sections.flatMap((s) => (s.kind === "graph" ? [structuredClone(s.chart)] : []));
  return out;
}

/**
 * Numbers in one block that aren't in the source text, as written. `extra` are numbers already
 * known to be unsupported (the draft route's quote check): they count when this block has them.
 */
export function flagsForBlock(doc: ExhbtDoc, key: DraftBlock, source: string, extra: string[] = []): string[] {
  const only = applyBlock({ ...emptyDoc(), flow: [], sections: [] }, key, blockValue(doc, key) as never);
  const found = unverifiedNumbers(only, source);
  const here = new Set(blockTexts(doc, key).flatMap(numbersIn).map(normaliseNumber));
  const seen = new Set(found.map((n) => normaliseNumber(n) ?? n));
  for (const n of extra) {
    const k = normaliseNumber(n) ?? n;
    if (here.has(k) && !seen.has(k)) {
      seen.add(k);
      found.push(n);
    }
  }
  return found;
}

function blockTexts(doc: ExhbtDoc, key: DraftBlock): string[] {
  switch (key) {
    case "header":
      return [doc.title, doc.context, doc.whereWhen ?? "", doc.summary ?? "", doc.headline?.value ?? "", doc.headline?.label ?? "", doc.result ?? "", doc.line ?? ""];
    case "gap":
      return [plain(doc.gap)];
    case "flow":
      return doc.flow.flatMap((s) => [s.step, s.detail ?? "", ...storyTexts(s)]);
    case "findings":
      return findingsOf(doc).map(plain);
    case "skills":
      return doc.skills;
  }
}

/** Adds flagged numbers to the doc's list, once each (by value). */
export function mergeUnverified(existing: string[], add: string[]): string[] {
  const seen = new Set(existing.map((n) => normaliseNumber(n) ?? n));
  const out = [...existing];
  for (const n of add) {
    const k = normaliseNumber(n) ?? n;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(n);
    }
  }
  return out;
}

/**
 * The doc with one block replaced (by a rewrite, or by going back to the AI version) and its
 * list of numbers to check brought up to date: flags for numbers that are no longer anywhere
 * in the exhbt are dropped, and the new block's own flags are added.
 */
export function replaceBlock<K extends DraftBlock>(doc: ExhbtDoc, key: K, value: BlockValues[K], flags: string[]): ExhbtDoc {
  const next = applyBlock(doc, key, value);
  const present = new Set(numbersInDoc(next).map(normaliseNumber));
  const kept = (next.unverified ?? []).filter((n) => present.has(normaliseNumber(n)));
  return { ...next, unverified: mergeUnverified(kept, flags) };
}
