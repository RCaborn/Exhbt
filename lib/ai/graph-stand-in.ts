import "server-only";
import type { AskedPlan } from "@/lib/graphs/asked-plan";
import type { EyeAnswer, EyeQuestion } from "@/lib/graphs/eye-ask";
import { AIFailure } from "./failure";
import type { GraphMessage } from "./graph-plan";

/**
 * Local development and tests with no API key: a plan read off the first small table in the paper (its first column as the
 * names, its first column of numbers as the values, the write-up's first short sentence as the title), and an eye that says yes
 * to the first picture and finds nothing untrue. Where no small table has such a column it asks for the average of a long file's
 * numbers. The real AI's answers to known projects are the engine's own tests (e2e/graphs-r15-*).
 *
 * A cue in the write-up tries another road:
 *   "stand-in: graph slow"                 each answer takes three seconds
 *   "stand-in: graph fails"                the service never answers
 *   "stand-in: graph plan fails"           the first plan never comes; the second try does
 *   "stand-in: graph miscopied"            the first plan holds a number the files don't, so it can't be drawn; the second is right
 *   "stand-in: graph miscopied twice"      so does the second
 *   "stand-in: graph none"                 no number proves the finding
 *   "stand-in: eye fails"                  the plan is right, and the call about its pictures fails
 *   "stand-in: eye takes none"             no picture of the first plan shows the finding, and one of the second does
 *   "stand-in: eye takes none twice"       nor does one of the second
 *   "stand-in: eye takes the second"       picture B, or the only one there is
 *   "stand-in: eye finds a line untrue"    the first line under or over the picture is untrue
 */
export async function graphStandIn(message: GraphMessage): Promise<AskedPlan | EyeAnswer> {
  const paper = "question" in message ? message.question.paper : message.material;
  const cue = (name: string) => new RegExp(`stand-in: ${name}\\b`, "i").test(paper);
  if (cue("graph slow")) await new Promise((r) => setTimeout(r, 3000));
  if (cue("graph fails")) throw new AIFailure("graph", "service", { status: 400 });
  if ("question" in message) {
    if (cue("eye fails")) throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
    const refuses = cue("eye takes none twice") || (cue("eye takes none") && message.step === "eye");
    return look(message.question, { refuses, second: cue("eye takes the second"), untrue: cue("eye finds a line untrue") });
  }
  if (cue("graph plan fails") && message.step === "plan") throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
  const plan = planFrom(paper) ?? planOfRows(paper);
  if (cue("graph none") || !plan) return { ...EMPTY, finding: "Nothing here is measured." };
  const wrong = cue("graph miscopied twice") || (cue("graph miscopied") && message.step === "plan");
  const [first, ...rest] = plan.rows;
  return wrong && first ? { ...plan, rows: [{ ...first, values: ["98765"] }, ...rest] } : plan;
}

function look({ pictures }: EyeQuestion, how: { refuses: boolean; second: boolean; untrue: boolean }): EyeAnswer {
  const best = (how.second && pictures[1]) || pictures[0]!, line = how.untrue ? (best.words.under[0] ?? best.words.over[0]) : undefined;
  return {
    pictures: pictures.map((p) => ({
      letter: p.letter,
      told: "One mark for each row of the table.",
      shows: how.refuses ? "no" : "yes",
      untrue: p === best && line ? [{ said: line, source: "nothing of the kind" }] : [],
    })),
    best: how.refuses ? "none" : best.letter,
    why: how.refuses ? "A right picture would have to show every wait beside the average" : "Its marks show the finding.",
  };
}

const EMPTY: AskedPlan = {
  finding: "",
  proof: "",
  kind: "none",
  title: "",
  measure: "",
  file: { table: "", y: [], over: "", times: "", x: "", by: "", how: "", values: [], step: "", called: [], leaveOut: [], rowIs: "" },
  rows: [],
  across: [],
  acrossName: "",
  scale: "",
  limit: { low: "", high: "", name: "", on: "" },
  strong: [],
  note: { text: "", on: "", at: "" },
  oneIs: "",
  tested: "",
  also: [],
};

const blockOf = (paper: string, name: string): string => new RegExp(`<${name}>\\n([\\s\\S]*?)\\n</${name}>`).exec(paper)?.[1] ?? "";

/** The write-up's first short sentence, and what a plan says around it. The codes of the special pictures on offer go in too, as Haiku would name them. */
function saidIn(paper: string): Pick<AskedPlan, "finding" | "proof" | "title" | "also"> {
  const sentence = blockOf(paper, "write_up").split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).find((s) => /\w\.$/.test(s) && s.split(" ").length > 3 && s.split(" ").length <= 12) ?? "";
  return { finding: sentence, proof: "Each row's own mark, beside the others.", title: sentence.replace(/\.$/, ""), also: (blockOf(paper, "pictures").match(/^O\d(?= )/gm) ?? []).slice(0, 2) };
}

function planFrom(paper: string): AskedPlan | null {
  const table = blockOf(paper, "small_tables").split("\n\n")[0]!.split("\n").slice(1).map((l) => l.split("\t"));
  const [head = [], ...rows] = table.filter((r) => r.length > 1);
  const at = head.findIndex((_, j) => j > 0 && rows.length > 1 && rows.every((r) => /^-?\d+(?:\.\d+)?$/.test(r[j]?.trim() ?? "")));
  if (at < 0) return null;
  return { ...EMPTY, ...saidIn(paper), kind: "dots", measure: head[at]!.trim(), rows: rows.map((r) => ({ name: r[0]!.trim(), values: [r[at]!.trim()] })), oneIs: (head[0] ?? "row").trim().toLowerCase() };
}

/** The average of a long file's first numbers, for each of its first groups. */
function planOfRows(paper: string): AskedPlan | null {
  const card = blockOf(paper, "long_files"), table = /^Table (T\d+),/m.exec(card)?.[1];
  const [y, x] = [/^ {2}"([^"]+)" number/m, /^ {2}"([^"]+)" group/m].map((re) => re.exec(card)?.[1]);
  return table && y && x ? { ...EMPTY, ...saidIn(paper), kind: "dots", measure: `Average ${y}`, file: { ...EMPTY.file, table, y: [y], x, how: "average" }, oneIs: "row" } : null;
}
