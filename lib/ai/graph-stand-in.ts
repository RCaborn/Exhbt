import "server-only";
import type { Look } from "@/lib/graphs/look5";
import type { Plan } from "@/lib/graphs/plan";
import { AIFailure } from "./failure";
import type { GraphMessage } from "./graph-plan";

/**
 * Local development and tests with no API key: a plan read off the first small table in the paper (its first column as the
 * names, its first column of numbers as the values, the write-up's first short sentence as the title), and a look that
 * finds every word true. Where no small table has such a column it takes the first picture code offers to draw. The real AI's answers to known projects are the engine's own tests (e2e/graphs-round5-*).
 *
 * A cue in the write-up tries another road:
 *   "stand-in: graph slow"      each answer takes three seconds
 *   "stand-in: graph fails"     the service never answers
 *   "stand-in: graph miscopied" the first plan holds a number the files don't; the follow-up is right
 *   "stand-in: graph none"      no number proves the finding
 *   "stand-in: graph picture"   takes the first picture on offer, or "stand-in: graph picture O2" that one
 *   "stand-in: look fails"      the plan is right and the second look fails
 */
export async function graphStandIn({ step, material, before }: GraphMessage): Promise<Plan | Look> {
  const cue = (name: string) => new RegExp(`stand-in: ${name}`, "i").test(material);
  if (cue("graph slow")) await new Promise((r) => setTimeout(r, 3000));
  if (cue("graph fails")) throw new AIFailure("graph", "service", { status: 400 });
  if (step === "look") {
    if (cue("look fails")) throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
    const lines = /<lines>\n([\s\S]*?)\n<\/lines>/.exec(material)?.[1]?.split("\n") ?? [];
    return { lines: lines.map((_, i) => ({ line: i + 1, check: "", answer: "true" as const, wrong: "", better: "" })) };
  }
  const asked = /stand-in: graph picture(?: (O\d))?/i.exec(material), plan = (asked && pictureFrom(material, asked[1])) || planFrom(material) || pictureFrom(material);
  if (cue("graph none") || !plan) return { ...EMPTY, finding: "Nothing here is measured." };
  if (!cue("graph miscopied") || step === "again" || before) return plan;
  const [first, ...rest] = plan.rows;
  if (!first) return plan;
  return { ...plan, rows: [{ ...first, values: ["98765"] }, ...rest] };
}

const EMPTY: Plan = {
  finding: "",
  kind: "none",
  measure: "",
  across: [],
  acrossName: "",
  rows: [],
  rowIs: "",
  rowsAre: "",
  strong: [],
  limit: { value: "", name: "", on: "" },
  title: "",
  note: { text: "", on: "", at: "" },
  tested: "",
  file: { table: "", form: "", x: "", y: [], by: "" },
};

/** The write-up's first short sentence. */
const titleIn = (paper: string): string => {
  const words = /<write_up>\n([\s\S]*?)\n<\/write_up>/.exec(paper)?.[1] ?? "";
  return words.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).find((s) => /\w\.$/.test(s) && s.split(" ").length > 3 && s.split(" ").length <= 12) ?? "";
};

/** One of the pictures code offered, by its code, or the first. With no title given, code writes one from the rows (lib/graphs/offers.ts). */
function pictureFrom(paper: string, code?: string): Plan | null {
  const list = /<pictures>\n([\s\S]*?)\n<\/pictures>/.exec(paper)?.[1]?.match(/^O\d(?= )/gm) ?? [], took = code ? list.find((o) => o === code.toUpperCase()) : list[0];
  return took ? { ...EMPTY, finding: titleIn(paper), kind: "picture", file: { ...EMPTY.file, form: took } } : null;
}

function planFrom(paper: string): Plan | null {
  const table = /<small_tables>\n([\s\S]*?)\n<\/small_tables>/.exec(paper)?.[1]?.split("\n\n")[0]?.split("\n").slice(1).map((l) => l.split("\t")) ?? [];
  const [head = [], ...rows] = table.filter((r) => r.length > 1);
  const at = head.findIndex((_, j) => j > 0 && rows.length > 1 && rows.every((r) => /^-?\d+(?:\.\d+)?$/.test(r[j]?.trim() ?? "")));
  if (at < 0) return null;
  const title = titleIn(paper), row = (head[0] ?? "row").trim().toLowerCase();
  return { ...EMPTY, finding: title, kind: "dots", measure: head[at]!.trim(), rows: rows.map((r) => ({ name: r[0]!.trim(), values: [r[at]!.trim()] })), rowIs: row, rowsAre: `${row}s`, title: title.replace(/\.$/, "") };
}
