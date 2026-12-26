import type { AskedPlan } from "./asked-plan";
import type { Numbers } from "./asked-numbers";

/** How the numbers of a graph asked for from the file were worked out, for the words of "How it was done" (stages-asked.ts). */
export type Made = "each" | "rate" | "average" | "median" | "sum" | "count" | "share";

/** Null where the numbers were copied, or where what the plan asked for left every row as it was: nothing was worked out then, or nobody can say that it was. */
export function madeOf(p: Pick<AskedPlan, "file">, n: Numbers, copied: boolean, rows: number): Made | null {
  if (copied) return null;
  const how = p.file.how || (p.file.y.length ? "each" : "count");
  // A share is out of a hundred whether the plan says so or not.
  if (how === "share" || how === "count") return how;
  if (p.file.over || Number(p.file.times || 1) !== 1) return "rate";
  if (how === "average" || how === "median") return n.how ? (n.how as Made) : n.v.length * 2 <= rows ? how : "each";
  return how === "each" || how === "sum" ? how : null;
}
