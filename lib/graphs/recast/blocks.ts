import { cellNumber, squash } from "../num";
import type { Reading } from "../recast";
import { text } from "./shared";

/**
 * A sheet of costs set out in blocks, as people type one: the fixed costs down to their total, the cost of each one down to its total, and the price and the
 * expected sales under them. The table's own reader keeps the first block and lets the rest go. Where all three amounts are there, the lines of money in and
 * money out follow from them, so they are put in one short list with the block's name on each total.
 */
const EVEN = /\bbreak(?:s|ing)?[- ]?even\b|\bbroke even\b|\bpays? (?:for itself|back)\b|\bcover (?:my|our|its|the) costs\b/i,
  TOTAL = /^(?:sub ?)?total\b/i;
type Item = { block: string; name: string; v: string };
export const blocks: Reading = (m) => {
  if (!EVEN.test(text(m))) return [];
  const out: ReturnType<Reading> = [];
  for (const g of m.grids ?? []) {
    if (g.inText || g.from.kind === "notebook" || g.cells.length > 80) continue;
    const L: Item[] = [];
    let block = "",
      unit = "";
    for (const r of g.cells) {
      const c = r.map(squash).filter(Boolean),
        name = c.find((x) => /[a-z]{3}/i.test(x)) ?? "",
        n = c.filter((x) => x !== name && cellNumber(x) && /\d/.test(x));
      if (!name) continue;
      const u = /[£$€]/.exec(c.join(" "))?.[0];
      if (u) unit = u;
      if (!n.length) {
        block = name;
        continue;
      }
      if (n.length > 1) {
        L.length = 0;
        break;
      }
      L.push({ block, name, v: n[0]!.replace(/[£$€,\s]/g, "") });
      if (TOTAL.test(name)) block = "";
    }
    const called = (q: Item) =>
        TOTAL.test(q.name) && q.block && !q.name.toLowerCase().includes(q.block.toLowerCase().split(" ")[0]!)
          ? `Total ${q.block.charAt(0).toLowerCase()}${q.block.slice(1)}`
          : q.name,
      totals = L.filter((q) => TOTAL.test(q.name)),
      fixed = totals.find((q) => /\bfixed\b/i.test(`${q.name} ${q.block}`)),
      each = totals.find((q) => q !== fixed && /\bvariable\b|\b(?:per|each)\b/i.test(`${q.name} ${q.block}`)),
      rest = L.filter((q) => q !== fixed && q !== each && !TOTAL.test(q.name)),
      price = rest.filter((q) => /\bprice\b|\b(?:charge|sells? for|income|revenue) (?:per|for each|each|a)\b/i.test(q.name)),
      plan = rest.find((q) => /\b(?:expect\w*|forecast|target|planned|estimated|likely|predicted)\b/i.test(q.name) && !price.includes(q));
    // The total has to be what its own block comes to: one that isn't was typed for something else.
    const adds = (q?: Item) => {
      if (!q) return false;
      const l = L.filter((r) => r.block === q.block && r !== q && !TOTAL.test(r.name)),
        s = l.reduce((a, r) => a + Number(r.v), 0);
      return l.length > 1 && Math.abs(s - Number(q.v)) < Math.max(0.011, Number(q.v) * 0.002);
    };
    if (!adds(fixed) || !adds(each) || price.length !== 1) continue;
    const from = m.tables.find((t) => t.from.file === g.from.file && t.from.part === g.from.part && !t.made) ?? m.tables.find((t) => !t.made);
    if (!from) continue;
    out.push({
      from,
      head: ["Item", `Amount (${unit || "£"})`],
      rows: [[called(fixed!), fixed!.v], [called(each!), each!.v], [price[0]!.name, price[0]!.v], ...(plan ? [[plan.name, plan.v]] : [])],
      ask: ["build"],
      rowName: "item",
      notes: ["The totals and the price stand in blocks of their own in the file."],
    });
  }
  return out;
};
