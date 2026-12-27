import "server-only";
import type { AskedPlan } from "@/lib/graphs/asked-plan";
import type { EyeAnswer, EyeQuestion } from "@/lib/graphs/eye-ask";
import { BESIDE, type MainAnswer } from "@/lib/graphs/main-ask";
import { plainly, type PickAnswer, type TitleAnswer } from "@/lib/graphs/title-ask";
import { AIFailure } from "./failure";
import type { GraphMessage } from "./graph-plan";

/**
 * Local development and tests with no API key: a plan read off the first small table in the paper (its first column as the
 * names, its first column of numbers as the values, the write-up's first short sentence as the title), an eye that says yes
 * to the first picture and finds nothing untrue, a check that finds the project's result in every picture, and a reader who leaves its title as it is. A second plan that is asked for because the
 * first was beside the matter takes the write-up's last short sentence for its title. Where no small table has such a column it asks for the average of a long file's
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
 *   "stand-in: check fails"                the call about the pictures' point fails, and the look at them doesn't
 *   "stand-in: check misshapen"            its answer is in no shape we know
 *   "stand-in: check lacks something"      the first plan's pictures are a piece of the result, and the second's are all of it
 *   "stand-in: check lacks something twice"  so are the second's a piece, and there is no graph
 *   "stand-in: check lacks nothing"        both plans' pictures are called a piece, and nothing is said to be missing: the second's is used
 *   "stand-in: check lacks nothing once"   the same, and the second plan can't be drawn: the first's is used
 *   "stand-in: title mended"               the reader of the title would print the write-up's last short sentence, and so would the one who picks
 *   "stand-in: title unproven"             the title they would print has a number that the files don't
 *   "stand-in: title fails"                the call about the title fails
 *   "stand-in: pick keeps the old"         the title is mended, and the one who picks takes the other
 *   "stand-in: pick fails"                 the title is mended, and the call that picks fails
 */
export async function graphStandIn(message: GraphMessage): Promise<AskedPlan | EyeAnswer | MainAnswer | TitleAnswer | PickAnswer | { shows: string }> {
  const paper = "question" in message ? message.question.paper : message.material;
  const cue = (name: string) => new RegExp(`stand-in: ${name}\\b`, "i").test(paper);
  if (cue("graph slow")) await new Promise((r) => setTimeout(r, 3000));
  if (cue("graph fails")) throw new AIFailure("graph", "service", { status: 400 });
  if ("question" in message && !("asks" in message)) {
    if (cue(`${message.step} fails`)) throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
    const better = cue("title unproven") ? "The slowest of them took 98765 minutes" : (shortIn(paper).at(-1) ?? "").replace(/\.$/, ""), titles = message.question.pictures.map((p) => p.words.title);
    return message.step === "title" ? read(titles[0]!, cue("title (?:mended|unproven)") || cue("pick (?:keeps the old|fails)") ? better : null) : pick(titles, better, cue("pick keeps the old"));
  }
  if ("question" in message && message.asks === "main") {
    if (cue("check fails")) throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
    if (cue("check misshapen")) return { shows: "main" };
    const lacks = cue("check lacks something twice") || (cue("check lacks something") && message.step === "eye");
    return check(message.question, { piece: lacks || cue("check lacks nothing"), lacks });
  }
  if ("question" in message) {
    if (cue("eye fails")) throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
    const refuses = cue("eye takes none twice") || (cue("eye takes none") && message.step === "eye");
    return look(message.question, { refuses, second: cue("eye takes the second"), untrue: cue("eye finds a line untrue") });
  }
  if (cue("graph plan fails") && message.step === "plan") throw new AIFailure("graph", "cut_off", { inputTokens: 1, outputTokens: 1 });
  const said = saidIn(paper, message.before?.reason.startsWith(BESIDE)), plan = planFrom(paper, said) ?? planOfRows(paper, said);
  if (cue("graph none") || !plan) return { ...EMPTY, finding: "Nothing here is measured." };
  const wrong = cue("graph miscopied twice") || (cue("graph miscopied") && message.step === "plan") || (cue("check lacks nothing once") && message.step === "again");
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

function check({ pictures, paper }: EyeQuestion, how: { piece: boolean; lacks: boolean }): MainAnswer {
  const needs = ["one mark for each row", "the numbers beside them"];
  return {
    asked: "How the rows compare.",
    result: shortIn(paper).at(-1) ?? "",
    needs,
    pictures: pictures.map((p) => ({ letter: p.letter, holds: how.lacks ? needs.slice(0, 1) : needs, lacks: how.lacks ? needs.slice(1) : [], shows: how.piece ? "piece" : "main" })),
    better: how.piece ? "Every row with its number" : "",
  };
}

const read = (old: string, better: string | null): TitleAnswer => ({
  result: "",
  told: "Which row stood out.",
  wrong: better ? [{ said: old, shows: "something else stood out" }] : [],
  missing: "",
  title: better ?? old,
  print: better ? "new" : "old",
});
function pick(titles: readonly string[], better: string, other: boolean): PickAnswer {
  const side = { told: "Which row stood out.", true: "yes", clear: "yes" } as const;
  return { A: side, B: side, pick: (plainly(titles[0] ?? "") === plainly(better)) !== other ? "A" : "B", margin: "clear" };
}

const EMPTY: AskedPlan = {
  result: "",
  needs: [],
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

/** The write-up's short sentences. */
const shortIn = (paper: string): string[] =>
  blockOf(paper, "write_up").split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => /\w\.$/.test(s) && s.split(" ").length > 3 && s.split(" ").length <= 12);

/** The first of them, or the last, and what a plan says around it. The codes of the special pictures on offer go in too, as Haiku would name them. */
type Said = Pick<AskedPlan, "result" | "needs" | "finding" | "proof" | "title" | "also">;
function saidIn(paper: string, last = false): Said {
  const sentence = shortIn(paper).at(last ? -1 : 0) ?? "";
  return { result: sentence, needs: ["one mark for each row"], finding: sentence, proof: "Each row's own mark, beside the others.", title: sentence.replace(/\.$/, ""), also: (blockOf(paper, "pictures").match(/^O\d(?= )/gm) ?? []).slice(0, 2) };
}

function planFrom(paper: string, said: Said): AskedPlan | null {
  const table = blockOf(paper, "small_tables").split("\n\n")[0]!.split("\n").slice(1).map((l) => l.split("\t"));
  const [head = [], ...rows] = table.filter((r) => r.length > 1);
  const at = head.findIndex((_, j) => j > 0 && rows.length > 1 && rows.every((r) => /^-?\d+(?:\.\d+)?$/.test(r[j]?.trim() ?? "")));
  if (at < 0) return null;
  return { ...EMPTY, ...said, kind: "dots", measure: head[at]!.trim(), rows: rows.map((r) => ({ name: r[0]!.trim(), values: [r[at]!.trim()] })), oneIs: (head[0] ?? "row").trim().toLowerCase() };
}

/** The average of a long file's first numbers, for each of its first groups. */
function planOfRows(paper: string, said: Said): AskedPlan | null {
  const card = blockOf(paper, "long_files"), table = /^Table (T\d+),/m.exec(card)?.[1];
  const [y, x] = [/^ {2}"([^"]+)" number/m, /^ {2}"([^"]+)" group/m].map((re) => re.exec(card)?.[1]);
  return table && y && x ? { ...EMPTY, ...said, kind: "dots", measure: `Average ${y}`, file: { ...EMPTY.file, table, y: [y], x, how: "average" }, oneIs: "row" } : null;
}
