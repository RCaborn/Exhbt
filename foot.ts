import { wordsOf } from "./alike";
import { cap, list } from "./laid";
import { squash } from "./num";
import type { Paper } from "./paper";
import type { Copied } from "./plan";

/**
 * "Elm Grove*" in the write-up, and "* not in the scheme" underneath: the mark says something about one row, one
 * place or one number that a reader of the graph has to know as well. Only what the write-up itself prints for its
 * readers is taken, and never a note typed beside the numbers in the person's own spreadsheet.
 */
const MARK = "\\\\?(\\*{1,3}|\u2020|\u2021|\u00a7|[\u00b9\u00b2\u00b3])", most = 16, count = (s: string) => s.split(/\s+/).filter(Boolean).length;
const flat = (s: string): string => wordsOf(s).map((w) => w.w).join(" ");
/** What each mark stands for, from the line that starts with it. A list with stars for bullets explains nothing, and neither do words in italics. */
function keys(lines: string[]): Map<string, string> {
  const out = new Map<string, string>(), start = new RegExp(`^\\s*(?:>\\s*)?(?:(?:note|notes|key)\\s*:?\\s*)?${MARK}\\s*(?:=|:|-|\u2013)?\\s*(\\S.*?)\\s*$`, "i"), full = lines.filter((l) => l.trim());
  for (const [i, l] of full.entries()) {
    const m = start.exec(l), k = m?.[1]; if (!m || !k || m[2]!.endsWith(k) || !/^[A-Za-z\d"'(\u00a3]/.test(m[2]!) || out.has(k)) continue; const bullet = (x?: string) => !!x && start.exec(x)?.[1] === k && /^\s*[*]\s/.test(x); if (bullet(l) && (bullet(full[i - 1]) || bullet(full[i + 1]))) continue;
    let t = squash(m[2]!.split(/(?<=[a-z\d)])[.;](?=\s|$)/i)[0]!.replace(/[*_]/g, "")); if (count(t) > most) { const cut = [...t.matchAll(/,\s/g)].map((x) => t.slice(0, x.index)).filter((s) => count(s) <= most && count(s) > 2).at(-1); if (!cut) continue; t = cut; } if (count(t)) out.set(k, t.replace(/[.,;:]$/, ""));
  }
  return out;
}
/** One line for each mark that stands by something on the graph: "Elm Grove and Foundry Lane: not in the scheme". */
export function footnotes(p: Copied, paper: Paper): string[] {
  const grids = paper.grids.filter((g) => g.inText), lines = [...paper.text.split("\n"), ...grids.flatMap((g) => g.cells.map((r) => r.filter(Boolean).join(" ")))], K = keys(lines); if (!K.size) return [];
  const cells = [...grids.flatMap((g) => g.cells.map((r) => r)), ...paper.text.split("\n").filter((l) => l.includes("|")).map((l) => l.split("|"))], end = new RegExp(`^(.*?[\\w)%\\]])\\s?${MARK}$`), of = (c: string) => { const m = end.exec(squash(c)); return m && K.has(m[2]!) ? { text: m[1]!, k: m[2]! } : null; }, by = new Map<string, string[]>(), add = (k: string, n: string) => { const l = by.get(k) ?? []; if (!l.includes(n)) by.set(k, [...l, n]); };
  const things = [...p.rows.map((r) => r.name), ...(p.kind === "dots" || p.kind === "dates" ? [] : p.across.map((a) => a.name))], known = new Map(things.map((n) => [flat(n), n]));
  for (const r of cells) for (const c of r) { const m = of(c), n = m && known.get(flat(m.text)); if (n) add(m!.k, n); }
  // The same in a line of words: "Elm Grove* went up".
  for (const n of things) { const at = new RegExp(`(?<![\\w])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${MARK}(?![\\w*])`, "i").exec(paper.text); if (at && K.has(at[1]!) && !/^\s*$/.test(n) && !new RegExp(`[*]${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\*`, "i").test(paper.text)) add(at[1]!, n); }
  // A mark on one number, in the line that has the row's name.
  for (const r of cells) { const row = p.rows.find((x) => r.slice(0, 2).some((c) => flat(c) === flat(x.name))); if (row) for (const c of r) { const m = of(c), j = m ? row.cells.findIndex((x) => x && squash(x.text) === squash(m.text)) : -1; if (j >= 0) add(m!.k, p.across[j] && p.kind !== "dots" ? `${row.name}, ${p.across[j]!.name}` : row.name); } }
  return [...by].map(([k, l]) => { const t = K.get(k)!; return l.length === p.rows.length && p.rows.length > 1 && l.every((n) => p.rows.some((r) => r.name === n)) ? cap(t) : `${list(l)}: ${t}`; });
}
