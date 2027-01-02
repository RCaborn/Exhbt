/** A small project read, planned and drawn, and every word a person reads with its pictures. */
import type { Checked } from "@/components/graphs/draw";
import { printed } from "@/lib/graphs/eye";
import { graphOf, planOf } from "@/lib/graphs/graph5";
import { file } from "./book";

const BASE = {
  finding: "",
  acrossName: "",
  rowIs: "",
  rowsAre: "",
  strong: [] as string[],
  limit: { value: "", name: "", on: "" },
  note: { text: "", on: "", at: "" },
  tested: "",
  across: [] as string[],
  file: { table: "", form: "", x: "", y: [] as string[], by: "" },
};
export type Plan = {
  kind: string;
  title: string;
  measure: string;
  rows: [string, string[]][];
  across?: string[];
  rowIs?: string;
  rowsAre?: string;
  tested?: string;
};
export const words = (g: Checked | null | undefined): string => {
  if (!g) return "";
  const p = printed(g);
  return [p.title, ...p.over, ...p.under, ...p.behind, ...p.on].join(" | ");
};
export async function drawnFrom(report: string, csv: string, plan: Plan) {
  const { paper } = await planOf([file("report.md", report), ...(csv ? [file("rows.csv", csv)] : [])]),
    d = graphOf(paper.m, paper, { ...BASE, finding: plan.title, ...plan, rows: plan.rows.map(([name, values]) => ({ name, values })) });
  return { paper, d, plain: words(d.plain), every: words(d.every) };
}

/** Sprint times before and after: 24 rows that give the write-up's two averages back. `who` names each row of the first column. */
export const sprints = (column: string, who: (i: number) => string) =>
  [
    `${column},Group,Time (s)`,
    ...Array.from(
      { length: 24 },
      (_, i) =>
        `${who(i)},${i < 12 ? "Before" : "After"},${((i < 12 ? 14.2 : 12.2) + [-6, 6, -5, 5, -4, 4, -3, 3, -2, 2, -1, 1][i % 12]! / 2).toFixed(1)}`,
    ),
  ].join("\n");
export const SPRINT: Plan = {
  kind: "bars",
  title: "Sprint times fell after training",
  measure: "Average time (s)",
  rowIs: "pupil",
  rowsAre: "pupils",
  rows: [
    ["Before", ["14.2"]],
    ["After", ["12.2"]],
  ],
};
export const sprintReport = (line: string) =>
  `# Sprint times\n\n${line}\n\n| Group | Average time (s) |\n| --- | --- |\n| Before | 14.2 |\n| After | 12.2 |\n`;
