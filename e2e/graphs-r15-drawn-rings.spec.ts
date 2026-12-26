import { test } from "@playwright/test";
import { drawnPdf, graphsOf, num, truth } from "./fixtures/graphs/cases/drawn-kit";
import { type RawTable } from "../lib/graphs/read";
import { type Ring } from "../lib/graphs/rings";
import { is } from "./graphs";

/** A ring for every reading, at its own place: the number beside each ring is the number its place on the page says. */
test("a ring for every reading, at its own place", async () => {
  /** How far the furthest of these stands from the straight line through them, as a share of the whole range. */
  function off(p: [number, number][]): number {
    const n = p.length,
      mx = p.reduce((a, q) => a + q[0], 0) / n,
      my = p.reduce((a, q) => a + q[1], 0) / n,
      k = p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / (p.reduce((a, q) => a + (q[0] - mx) ** 2, 0) || 1),
      wide = Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1])) || 1;
    return Math.max(...p.map((q) => Math.abs(my + k * (q[0] - mx) - q[1]))) / wide;
  }
  let rings = 0;
  const check = (say: string, t: RawTable, scale: { x: string; y: string }, stacked: boolean) => {
    const r = t.rings!,
      cell = (m: Ring) => t.rows[m.row]?.[m.col];
    rings += r.marks.length;
    is(`${say}: every ring has its number`, r.marks.length > 0 && r.marks.every((m) => cell(m) !== undefined && cell(m) !== ""));
    is(
      `${say}: no reading without a ring`,
      t.rows.every((_, i) => r.marks.some((m) => m.row === i)),
    );
    const [a, b, c, d] = r.box;
    is(`${say}: rings stand on the graph`, a >= 0 && b >= 0 && c <= 1 && d <= 1 && r.marks.every((m) => m.x > a && m.x < c && m.y > b && m.y < d));
    is(`${say}: it says how fine it is`, (r.fine.y ?? r.fine.x ?? 0) > 0);
    // The values against their places. Where bars lie on their side the values run across the page.
    const plain = r.marks.filter((m) => !/^Error/.test(t.head[m.col]!)),
      v = (m: Ring) => (scale.y === "log" ? Math.log10(num(cell(m)!)) : num(cell(m)!)),
      lies = scale.y === "category";
    if (!stacked)
      is(
        `${say}: numbers and places agree`,
        off(plain.map((m) => [lies ? m.x : m.y, v(m)])) < 0.004,
        off(plain.map((m) => [lies ? m.x : m.y, v(m)])),
      );
    const firsts = plain.filter((m) => Number.isFinite(num(t.rows[m.row]![0]!)));
    if (scale.x !== "category" && !lies && firsts.length === plain.length && new Set(firsts.map((m) => t.rows[m.row]![0])).size > 1) {
      const at = (m: Ring) => (scale.x === "log" ? Math.log10(num(t.rows[m.row]![0]!)) : num(t.rows[m.row]![0]!));
      is(`${say}: they stand over the right place`, off(firsts.map((m) => [m.x, at(m)])) < 0.004);
    }
  };
  for (const t of truth) {
    if (t.want !== "read") continue;
    const got = graphsOf(await drawnPdf(t.id));
    for (const [i, g] of got.entries())
      check(t.id, g, t.graphs[i] ?? t.graphs[0]!, /stack|share|100%/i.test(t.note + t.id) || /stack|fill/.test(t.id));
  }

  // The ends of an error bar stand above and below its reading.
  {
    const [t] = graphsOf(await drawnPdf("p13-bars-err")),
      top = t!.rings!.marks.filter((m) => m.col === 2),
      own = t!.rings!.marks.filter((m) => m.col === 1);
    is("an error bar has a ring at its end", top.length === 3 && top.every((m, i) => m.y < own[i]!.y && Math.abs(m.x - own[i]!.x) < 0.002));
    is("the table says which column the error is on", t!.errors?.[2] === t!.head[1]);
  }
  // Five rings for each box, from the lowest up.
  {
    const [t] = graphsOf(await drawnPdf("p01-box"));
    is("a box has five rings", t!.rings!.marks.length === 5 * t!.rows.length);
    const one = t!.rings!.marks.filter((m) => m.row === 0).sort((a, b) => a.col - b.col);
    is(
      "they climb",
      one.every((m, i) => !i || m.y < one[i - 1]!.y),
    );
  }
  // The rings keep their places on a page that was turned or cut down.
  const flat = graphsOf(await drawnPdf("p20-lines"))[0]!,
    turned = graphsOf(await drawnPdf("turned"))[0],
    cropped = graphsOf(await drawnPdf("cropped"))[0];
  is("a turned page gives the same table", JSON.stringify(turned?.rows) === JSON.stringify(flat.rows));
  is("a page cut down gives the same table", JSON.stringify(cropped?.rows) === JSON.stringify(flat.rows));
  if (turned)
    is(
      "rings turn with the page",
      turned.rings!.marks.every((m, i) => Math.abs(m.x - (1 - flat.rings!.marks[i]!.y)) < 0.001 && Math.abs(m.y - flat.rings!.marks[i]!.x) < 0.001),
      JSON.stringify([turned.rings!.marks[0], flat.rings!.marks[0]]),
    );
  if (cropped) {
    const lean = (k: "x" | "y") => off(cropped.rings!.marks.map((m, i) => [flat.rings!.marks[i]![k], m[k]]));
    is("rings move with the cut", lean("x") < 0.001 && lean("y") < 0.001 && cropped.rings!.marks[0]!.x !== flat.rings!.marks[0]!.x);
  }
  // A page in larger units, a graph set small inside a page as a form, and a page that is cut, turned, moved from its corner and scaled.
  for (const id of ["g03-userunit", "g04-form-small", "g07-all-at-once"]) {
    const t = graphsOf(await drawnPdf(id))[0];
    is(`${id}: the same table`, JSON.stringify(t?.rows) === JSON.stringify(flat.rows));
    if (!t) continue;
    const over = id.startsWith("g07"),
      lean = (k: "x" | "y") => off(t.rings!.marks.map((m, i) => [flat.rings!.marks[i]![over ? (k === "x" ? "y" : "x") : k], m[k]]));
    is(`${id}: rings keep to their marks`, lean("x") < 0.001 && lean("y") < 0.001, lean("x"), lean("y"));
  }
  {
    // The place itself: this graph stands on an A4 page from 60 points in and 90 down, at 62 parts in a hundred of its size.
    const t = graphsOf(await drawnPdf("g04-form-small"))[0]!,
      [m, n] = [t.rings!.marks[0]!, flat.rings!.marks[0]!];
    is("the ring is where the form put it", Math.abs(595 * m.x - 60 - 0.62 * 460.8 * n.x) < 0.3, 595 * m.x);
  }
});
