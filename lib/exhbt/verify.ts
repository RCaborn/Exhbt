import { plain, sectionTexts, storyTexts, tellsStory, type ContentSection, type ExhbtDoc } from "./blocks";
import { chartTexts, chartValues } from "./charts";
import { flowShown, isShown } from "./formats";
import { materialWords, unmarked } from "./emphasis";

/**
 * Every number in an exhbt must come from the person's own material (docs/phase-2.md section 6,
 * decision 0007). This finds the ones that don't, so the editor can say "We couldn't find 18% in
 * your files: check it." Pure, so the server and tests share it.
 *
 * Numbers are compared by value, not by how they're written: "14,200" matches "14200",
 * "18 %" matches "18%", "£1,250.50" matches "1250.5", and "−18%" matches "18".
 * A number the AI worked out itself (a percentage change, a total) is flagged on purpose.
 */

/** Thousands with commas first, so "14,200" is one number but "1,25" is two. "r = .62" and "p<.001" have no nought before the point. */
const NUMBER = /(?<![\w.])[-+−–]?\s?[£$€]?\s?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:\s?%)?/g;

/** A time as people write one: "1:03", "14:30", "1:02:03". A ratio of "1:4" isn't one. */
export const TIME = /(?<![\w.:])\d{1,3}:[0-5]\d(?::[0-5]\d)?(?:\.\d+)?(?![\d:])/g;

/** A number's value as a canonical string, or null if it isn't one. */
export function normaliseNumber(raw: string): string | null {
  const digits = raw.replace(/[-+−–£$€%,\s]/g, "");
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(digits)) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? String(n) : null;
}

/** Every number in a text, as written (trimmed). */
export function numbersIn(text: string): string[] {
  return (text.match(NUMBER) ?? []).map((m) => m.trim());
}

/** Where each number in a text is, as written: `at` is its first character. */
export function numberSpans(text: string): { at: number; raw: string }[] {
  return [...text.matchAll(NUMBER)].map((m) => ({ at: m.index + m[0].length - m[0].trimStart().length, raw: m[0].trim() }));
}

/**
 * All the text a reader sees in an exhbt, plus every value on its graphs, whatever their kind:
 * the core, my role and every section (findings, graphs, captions, the quote with its name and
 * role, what I'd do next, the link's label and description, the pull quote). It reads everything
 * kept, shown or not: a flowchart taken off the page and a kind the layout doesn't draw too.
 */
export function docTexts(d: ExhbtDoc): string[] {
  return [
    d.title,
    d.context,
    d.whereWhen ?? "",
    d.myRole ?? "",
    d.summary ?? "",
    d.headline?.value ?? "",
    d.headline?.label ?? "",
    d.result ?? "",
    d.line ?? "",
    ...d.skills,
    plain(d.gap),
    ...d.flow.flatMap((s) => [s.step, s.detail ?? "", ...storyTexts(s)]),
    ...d.sections.flatMap((s) => (s.kind === "graph" ? [...chartTexts(s.chart), ...chartValues(s.chart).map(String)] : s.kind === "image" ? [...sectionTexts(s), s.alt] : sectionTexts(s))),
  ];
}

/** Every number written anywhere in the exhbt, as written. */
export const numbersInDoc = (doc: ExhbtDoc): string[] => docTexts(doc).flatMap(numbersIn);
/** Whether there is a number anywhere in it: an essay or a costume may hold none, and then nobody has "confirmed every number". */
export const holdsNumber = (doc: ExhbtDoc): boolean => docTexts(doc).some((t) => numbersIn(t).length > 0);

/**
 * Numbers in the exhbt that don't appear anywhere in the source text, as written in the
 * exhbt, once each. Empty means every number was found.
 */
export function unverifiedNumbers(doc: ExhbtDoc, sourceText: string): string[] {
  const known = new Set(numbersIn(sourceText).map(normaliseNumber).filter((v): v is string => v !== null));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of docTexts(doc).flatMap(numbersIn)) {
    const v = normaliseNumber(raw);
    if (v === null || known.has(v) || seen.has(v)) continue;
    seen.add(v);
    out.push(raw);
  }
  return out;
}

/**
 * The numbers the AI listed with a source quote that isn't in the material, each one's value without marks. Shared by
 * the draft (app/api/exhbts/draft/route.ts), the rewrite and the draft eval. A quote is looked for as written, spacing
 * and case aside, and again with the emphasis marks taken out of both (decision 0029, "Emphasis inside the answer"), so
 * a mark the AI added, or one a Markdown file has, never makes a true quote look made up.
 */
export function misquoted(numbers: readonly { value: string; sourceQuote: string }[], source: string): string[] {
  const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const flat = squash(source);
  const flatPlain = squash(materialWords(source));
  return numbers
    .filter((n) => n.sourceQuote.trim() && !flat.includes(squash(n.sourceQuote)) && !flatPlain.includes(squash(unmarked(n.sourceQuote, source))))
    .map((n) => unmarked(n.value, source).trim());
}

/** Each field of a section that a reader sees, with the path validateForPublish gives it. */
function sectionFields(s: ContentSection, p: string): [string, string[]][] {
  switch (s.kind) {
    case "findings":
      return s.items.map((it, k): [string, string[]] => [`${p}.items.${k}`, [plain(it)]]);
    case "graph":
      return [[`${p}.chart`, [...chartTexts(s.chart), ...chartValues(s.chart).map(String)]]];
    case "image":
      // The alt text is the AI's words too when a figure is picked from the work, and it is published as the image's alt.
      return [
        [`${p}.caption`, [plain(s.caption)]],
        [`${p}.alt`, [s.alt]],
      ];
    case "quote":
      return [
        [`${p}.text`, [s.text]],
        [`${p}.name`, [s.name]],
        [`${p}.role`, [s.role]],
      ];
    case "link":
      return [
        [`${p}.label`, [s.label]],
        [`${p}.description`, [s.description]],
      ];
    case "pullquote":
      return [[`${p}.text`, [s.text]]];
    case "reflection":
    case "aim":
    case "conclusion":
      return [[`${p}.text`, [plain(s.text)]]];
  }
}

/**
 * The path of the first field on the page whose text holds the number `n` (compared by value, as
 * normaliseNumber does), for "Things to fix": "title", "skills.2", "flow.1.detail",
 * "sections.3.items.0", "sections.2.chart". Only fields the page draws: a flowchart taken off the
 * page, a section the layout keeps but doesn't draw, a story's words on a page not drawn as one,
 * the summary, the headline and a tile's words have no place
 * to jump to. Null when no such field holds it (or `n` isn't a number).
 */
export function pathOfNumber(doc: ExhbtDoc, n: string): string | null {
  const want = normaliseNumber(n);
  return want === null ? null : (numberPaths(doc).get(want) ?? null);
}

/** pathOfNumber for every number at once: each value on the page, and the first field that holds it. For a long list to check. */
export function numberPaths(doc: ExhbtDoc): Map<string, string> {
  const fields: [string, string[]][] = [
    ["title", [doc.title]],
    ["context", [doc.context]],
    ["whereWhen", [doc.whereWhen ?? ""]],
    ["myRole", [doc.myRole ?? ""]],
    ...doc.skills.map((s, i): [string, string[]] => [`skills.${i}`, [s]]),
    ["gap", [plain(doc.gap)]],
    ...(flowShown(doc)
      ? doc.flow.flatMap((s, i): [string, string[]][] => [
          [`flow.${i}.step`, [s.step]],
          [`flow.${i}.detail`, [s.detail ?? ""]],
          ...(tellsStory(doc)
            ? ([
                [`flow.${i}.said`, [s.said ?? ""]],
                [`flow.${i}.turn`, [s.turn ?? ""]],
                [`flow.${i}.turnSaid`, [s.turnSaid ?? ""]],
              ] satisfies [string, string[]][])
            : []),
        ])
      : []),
    ...doc.sections.flatMap((s, i) => (s.kind !== "flow" && isShown(doc, s) ? sectionFields(s, `sections.${i}`) : [])),
  ];
  const out = new Map<string, string>();
  for (const [path, texts] of fields) {
    for (const n of texts.flatMap(numbersIn)) {
      const v = normaliseNumber(n);
      if (v !== null && !out.has(v)) out.set(v, path);
    }
  }
  return out;
}
