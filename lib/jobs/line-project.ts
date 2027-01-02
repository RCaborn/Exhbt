import { filledFlow, findingsOf, plain, type ExhbtDoc, type Section } from "../exhbt/blocks";
import { asChart, isProtected, type Chart } from "../exhbt/charts";
import { flowShown } from "../exhbt/formats";
import { stepLines, storyOf } from "../exhbt/story";
import { tidyForSending, tidyNames } from "../folder/tidy";
import { detailsIn, tidied } from "../graph-wire";
import type { LineProject } from "./lines";

/**
 * One project as the lines for a job are written from it (decision 0067): every word its page has, each with what it is, and
 * the text it was drafted from. Pure, and pinned by e2e/job-lines-rules.spec.ts.
 */

const all = (words: readonly (string | null | undefined)[], between = " "): string => words.map((w) => (w ?? "").replace(/\s+/g, " ").trim()).filter(Boolean).join(between);

/** A graph's numbers as a line of text. None for one whose numbers the person keeps to themselves. */
function chartWords(raw: Chart): string {
  const c = asChart(raw);
  if (isProtected(c)) return c.title;
  const unit = "unit" in c && c.unit ? ` ${c.unit}` : "";
  const rows = (() => {
    switch (c.kind) {
      case "beforeAfter":
        return c.rows.map((r) => `${r.label} ${c.beforeLabel} ${r.before}${unit}, ${c.afterLabel} ${r.after}${unit}`);
      case "bar":
        return c.rows.map((r) => `${r.label} ${r.value}${unit}`);
      case "groupedBar":
      case "stackedBar":
      case "line":
        return c.rows.map((r) => `${r.label} ${r.values.map((v, i) => (c.series.length > 1 ? `${c.series[i] ?? ""} ${v}${unit}` : `${v}${unit}`)).join(", ")}`);
      case "scatter":
        return c.points.map((p) => all([p.label, `${p.x}${c.xUnit ? ` ${c.xUnit}` : ""}, ${p.y}${unit}`]));
      case "numbers":
        return c.tiles.map((t) => all([t.label, `${t.value}${t.unit ? ` ${t.unit}` : ""}`]));
      case "table":
        return [c.columns.join(" | "), ...c.rows.map((r) => r.join(" | "))];
    }
  })();
  return all([`${c.title}:`, rows.join("; ")]);
}

/** A section's words with what they are, or "" for one that says nothing of the work. */
function sectionWords(s: Section): string {
  switch (s.kind) {
    case "findings":
      return s.items.map((f) => all([plain(f)])).filter(Boolean).map((f) => `Found: ${f}`).join("\n");
    case "graph":
      return `Graph: ${chartWords(s.chart)}`;
    case "image":
      return plain(s.caption).trim() ? `Picture: ${all([plain(s.caption)])}` : "";
    case "quote":
      return s.text.trim() ? `Somebody else's words about it: ${all([s.text])}` : "";
    case "aim":
      return plain(s.text).trim() ? `Aim: ${all([plain(s.text)])}` : "";
    case "conclusion":
      return plain(s.text).trim() ? `Concluded: ${all([plain(s.text)])}` : "";
    case "reflection":
      return plain(s.text).trim() ? `Would do next: ${all([plain(s.text)])}` : "";
    case "pullquote":
      return s.text.trim() ? `Said large on its page: ${all([s.text])}` : "";
    case "flow":
    case "link":
      return "";
  }
}

/** Every word of the page that tells of the work, a line for each part. `d` is the published copy, which holds only what a visitor is shown. */
export function pageWords(d: ExhbtDoc): string {
  const flow = flowShown(d) ? filledFlow(d.flow) : [];
  // The last box is what was found, not something they did (storyOf).
  const did = new Set(storyOf(flow).steps.map((s) => s.at));
  const steps = flow.map((s, i) => [did.has(i) ? "Did" : "Found", all([s.step, s.detail && `(${s.detail.trim()})`, s.said, s.turn && `What changed: ${s.turn}`, s.turnSaid])] as const);
  return [
    `Title: ${all([d.title])}`,
    ...(d.context.trim() ? [`What it was: ${all([d.context])}`] : []),
    ...(d.whereWhen?.trim() ? [`Where and when: ${all([d.whereWhen])}`] : []),
    ...(d.myRole?.trim() ? [`The person's own part, where others worked on it too: ${all([d.myRole])}`] : []),
    ...(plain(d.gap).trim() ? [`Why: ${all([plain(d.gap)])}`] : []),
    ...steps.filter(([, said]) => said).map(([what, said]) => `${what}: ${said}`),
    ...d.sections.map(sectionWords).filter(Boolean),
    ...(d.headline?.value ? [`Its figure: ${all([d.headline.value, d.headline.label])}`] : []),
    ...(d.skills.length ? [`Skills: ${all(d.skills, ", ")}`] : []),
  ].join("\n");
}

/** Does any graph keep its numbers to itself? Then nothing but the page may be used: the text it was drafted from has them. */
export const keepsNumbersBack = (d: Pick<ExhbtDoc, "sections">): boolean => d.sections.some((s) => s.kind === "graph" && isProtected(s.chart));

/** What stands over each file's text (filesText, lib/draft-intake.ts). */
const FILE = "File: ";
/**
 * The text a project was drafted from, as it may leave the server: no email address, phone number, student number, or line with a
 * password or a key. The words beside a student number say what it is, or the heading of its column ("Student number"), or that it
 * stands in a file's name. One alone on a cover page stays, because a bare number may be a result.
 */
export function sendable(text: string): string {
  const lines = tidied(tidyForSending(text, true)).split("\n");
  const files = lines.flatMap((l, i) => (l.startsWith(FILE) ? [i] : []));
  tidyNames(files.map((i) => lines[i]!.slice(FILE.length))).forEach((name, k) => (lines[files[k]!] = FILE + name));
  // A table is a run of rows with bars between their cells (tableToText, lib/doc-readers.ts). A heading holds as far as its own table goes.
  for (let from = 0; from < lines.length; ) {
    let to = from;
    while (lines[to]?.includes("|")) to++;
    const rows = lines.slice(from, to).map((l) => l.split("|"));
    for (const { row, column } of detailsIn(rows)) rows[row]![column] = " ";
    rows.forEach((cells, k) => (lines[from + k] = cells.join("|")));
    from = to + 1;
  }
  return lines.join("\n").trim();
}

/** `doc` is the published copy; `on`: is it on the job's own page. `source` is dropped for a project that keeps numbers back. */
export const lineProject = (id: string, doc: ExhbtDoc, source: string | null, on: boolean): LineProject => ({
  id,
  title: doc.title,
  page: pageWords(doc),
  source: keepsNumbersBack(doc) ? "" : (source ?? "").trim(),
  on,
  steps: stepLines(doc),
  skills: doc.skills,
  finding: findingsOf(doc).map(plain).join(" "),
});
