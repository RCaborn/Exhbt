import { behind, hunt, spy } from "../behind";
import { deep } from "../every";
import type { Copied } from "../plan";
import { readAll } from "../read-all";
import { blocksOf, shapes } from "../shapes";
import type { Put } from "./book";
import { end, is } from "./ok";
import { BLOCKS, f1, f2, int, paper, SIDE, spread, TALLIES, text, type Case } from "./round5-layouts";
import { rng, type Rng } from "./round5-random";
import { copy, mean } from "./round5-ways";
/** The layouts of round5-layouts, each filled with new numbers again and again: the search has to find them, draw every person or month, and turn down each decoy. */
type Shape = { list: Record<string, (r: Rng) => Case>; /** Numbers near the true ones that the file doesn't give. */ };
const DEBUG = process.argv.includes("--say"), SHOW = process.argv.includes("--show"), only = process.argv.find((a) => a.startsWith("--only="))?.slice(7), TIMES = Number(process.argv.find((a) => a.startsWith("--times="))?.slice(8) ?? 12);
/** The copied numbers moved off the true ones, by at least one step of their last place and by up to a tenth of themselves. */
const off = (r: Rng, c: Copied): Copied => ({ ...c, rows: c.rows.map((q) => ({ ...q, cells: q.cells.map((x) => { if (!x) return x; const s = 10 ** -x.dp, far = Math.max(1, Math.round((Math.abs(x.v) * 0.1) / s)), v = Number((x.v + (r() < 0.5 ? -1 : 1) * int(r, 1, far) * s).toFixed(x.dp)); return { ...x, v, text: v.toFixed(x.dp) }; }) })) });
const swapped = (c: Copied): Copied => (c.across.length > 1 ? { ...c, rows: c.rows.map((q) => ({ ...q, cells: [...q.cells].reverse() })) } : { ...c, rows: c.rows.map((q, i) => ({ ...q, cells: c.rows[c.rows.length - 1 - i]!.cells })) });
const same = (a: Copied, b: Copied) => JSON.stringify(a.rows.map((q) => q.cells.map((x) => x?.text))) === JSON.stringify(b.rows.map((q) => q.cells.map((x) => x?.text)));
const tried = { decoys: 0, through: 0 };
async function walk(kind: string, { list }: Shape) {
  for (const [name, make] of Object.entries(list)) {
    if (only && !name.includes(only)) continue; const r = rng(name.length * 7919 + 13); let found = 0, right = 0, drawn = 0, fooled = 0, asked = 0, slow = 0; const why: string[] = [];
    for (let k = 0; k < TIMES; k++) {
      const q = make(r), files = await q.files, m = await readAll([...files, paper(q.say)]); if (SHOW && !k) { console.log(name, JSON.stringify(q.copied.rows), q.copied.across.map((x) => x.name)); for (const b of m.grids!.flatMap(blocksOf)) console.log("  block", b.titles, "heads", b.heads, "rows", b.rows.length, "cols", b.cols.length); for (const { t, w } of shapes(m, q.copied, { share: true, rate: 1 })) console.log("  made", t.id, t.n, w, t.cols.map((x) => `${x.name}[${x.levels?.join("/") ?? x.type}${x.unit ? ` ${x.unit}` : ""}]`).join(" | ").slice(0, 400)); spy.plan = (share, say) => { if (share > 0.004) console.log("  plan", share.toFixed(4), say.slice(0, 200)); }; hunt(q.copied, m); spy.plan = undefined; }
      const t0 = performance.now(), b = behind(q.copied, m); slow = Math.max(slow, performance.now() - t0);
      if (b) { found++; if (b.n === q.n) right++; else if (DEBUG) for (const z of hunt(q.copied, m).all.slice(0, 5)) console.log("   wrong", name, z.table, z.stat, z.y.join(), JSON.stringify(z.rows), JSON.stringify(z.across), JSON.stringify(z.only ?? null), z.n, z.sure.toFixed(2), z.cost.toFixed(2), q.copied.rows.map((x) => x.cells.map((y) => `${y?.text} (${y?.v})`).join("/")).join(" ")); if (b.n !== q.n) why.push(`n ${b.n} for ${q.n} from ${b.table} ${b.stat} ${b.y.join()}`); const d = deep(q.copied, b, m); if (d.every) { drawn++; if (d.every.data?.rows !== q.n && k === 0) why.push(`${d.every.data?.rows} drawn`); } else why.push(d.why); } else { const h = hunt(q.copied, m); why.push(h.all[0] ? `sure ${h.all[0].sure.toFixed(2)} worth ${h.all[0].worth.toFixed(2)} cost ${h.all[0].cost.toFixed(2)} ${h.all[0].table}` : `nothing (${m.grids!.flatMap(blocksOf).length} blocks)`); }
      for (const z of [off(r, q.copied), swapped(q.copied)]) { if (same(z, q.copied)) continue; asked++; const g = behind(z, m); if (g) { fooled++; if (DEBUG) console.log("   fooled", name, z.rows.map((x) => x.cells.map((y) => y?.text).join("/")).join(" "), "for", q.copied.rows.map((x) => x.cells.map((y) => y?.text).join("/")).join(" "), g.table, g.stat, g.y.join(), g.sure.toFixed(1), JSON.stringify([g.only, g.rows, g.across, g.each])); } }
    }
    tried.decoys += asked; tried.through += fooled; if (DEBUG) console.log(`${kind}: ${name}: found ${found} of ${TIMES}, right ${right}, drawn ${drawn}, fooled ${fooled} of ${asked}, slowest ${slow.toFixed(0)} ms`, [...new Set(why)].slice(0, 3));
    is(`${kind}: ${name}: found`, found >= TIMES * 0.75, `${found} of ${TIMES}: ${[...new Set(why)].slice(0, 3).join("; ")}`); is(`${kind}: ${name}: every reading once`, right === found, why.join("; ")); is(`${kind}: ${name}: drawn`, drawn === found, [...new Set(why)].join("; ")); is(`${kind}: ${name}: no decoy`, fooled === 0, `${fooled} of ${asked}`);
  }
}
await walk("tally", { list: TALLIES });
await walk("sideways", { list: SIDE });
await walk("several", { list: BLOCKS });
/* ---------------- a file whose own sums don't bear the counts out ---------------- */
{
  const V = [1, 2, 3, 4, 5], a = [2, 5, 9, 11, 6], b = [7, 11, 8, 4, 2], A = spread(a, V), B = spread(b, V), rows = (n: [number, number], m: [string, string]): Put[][] => [["Rating", "Tea", "Coffee"], ...V.map((v, i): Put[] => [v, a[i]!, b[i]!]), ["n", ...n], ["Mean", ...m]], c = (x: number, y: number, dp = 2) => copy({ kind: "dots", measure: "Mean rating", rows: [["Tea", [x]], ["Coffee", [y]]], rowIs: "drink", dp }), go = async (q: Put[][], k: Copied) => behind(k, await readAll([text("drinks.csv", q), paper("People rated a drink.")]));
  const good = rows([A.length, B.length], [f2(mean(A)), f2(mean(B))]); is("sums that agree: found", (await go(good, c(mean(A), mean(B))))?.n === A.length + B.length);
  is("the counts don't add up to the file's own n: nothing is drawn from them", !(await go(rows([A.length + 3, B.length], [f2(mean(A)), f2(mean(B))]), c(mean(A), mean(B))))); is("the file's own mean is another number: nothing is drawn from them", !(await go(rows([A.length, B.length], ["3.91", f2(mean(B))]), c(mean(A), mean(B)))));
  // Two whole tenths from thirty people each are too easy to hit by luck, unless they were copied from the file's own row of means.
  const one = c(mean(A), mean(B), 1); is("two means to one decimal, from the write-up alone: not enough", !(await go(rows([A.length, B.length], [f1(mean(A)), f1(mean(B))]), one)));
  const placed: Copied = { ...one, rows: one.rows.map((q, i) => ({ ...q, cells: q.cells.map((x) => x && { ...x, place: { file: "drinks.csv", row: 8, col: i + 2 } }) })) }; is("the same two, copied from the file's own row of means: found", (await go(rows([A.length, B.length], [f1(mean(A)), f1(mean(B))]), placed))?.n === A.length + B.length);
  const wrong: Copied = { ...placed, rows: placed.rows.map((q) => ({ ...q, cells: q.cells.map((x) => x && { ...x, place: { file: "drinks.csv", row: 7, col: 2 } }) })) }; is("copied from another cell: not enough again", !(await go(rows([A.length, B.length], [f1(mean(A)), f1(mean(B))]), wrong)));
  // Weeks down the side with counts beside them are no tally: nobody answered "week 3".
  const weeks: Put[][] = [["Week", "Visitors", "Members"], ...[31, 25, 28, 40, 38, 22].map((v, i): Put[] => [i + 1, v, 60 - v])], w = (k: number) => spread(weeks.slice(1).map((q) => q[k] as number), [1, 2, 3, 4, 5, 6]); is("weeks in order with counts beside them are no answers", !(await readAll([text("w.csv", weeks)])).grids!.length || !behind(c(mean(w(1)), mean(w(2))), await readAll([text("weeks.csv", weeks), paper("Counted at the door.")])));
}
console.log(`decoys: ${tried.decoys}, through: ${tried.through}`);
end();
