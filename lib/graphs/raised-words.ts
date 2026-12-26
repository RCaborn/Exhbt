import type { Checked } from "@/components/graphs/draw";

/** "10^-3 per second", "R^2" and "cm2" as they are read: 10⁻³, R² and cm². People type the hat, or nothing, where a keyboard has no raised figures. */
const UP = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
export const raised = (t: string): string =>
  t
    .replace(/(?<![\p{L}\d])(?:[cdkm\u00b5]?m)[23](?![\p{L}\d])/gu, (w) => w.slice(0, -1) + UP[Number(w.at(-1))]!)
    .replace(/(?<=[\p{L}\d)])(?:\^|\*\*)(?:([-\u2212+]?\d{1,3})(?![\d.]?\d)|[({]([-\u2212+]?\d{1,3})[)}])/gu, (_, a?: string, b?: string) =>
      (a ?? b)!
        .replace(/[-\u2212]/, "\u207b")
        .replace("+", "")
        .replace(/\d/g, (d) => UP[Number(d)]!),
    );
const deep = <T,>(v: T): T =>
  (typeof v === "string"
    ? raised(v)
    : Array.isArray(v)
      ? v.map(deep)
      : v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]))
        : v) as T;
/** Every word a person reads on a graph. `all` takes the names of its rows too, which only a graph of copied numbers can: those of a file are looked up in it again. */
export function raisedWords(g: Checked, all = false): Checked {
  const { from, ...r } = g.recipe;
  if (all) return { recipe: { ...deep(r), from }, data: deep(g.data) };
  const set = Object.fromEntries(Object.entries(r.set ?? {}).map(([k, v]) => [k, ["measure", "limit"].includes(k) ? deep(v) : v]));
  return {
    ...g,
    recipe: {
      ...g.recipe,
      title: raised(r.title),
      ...(r.names ? { names: deep(r.names) } : {}),
      ...(r.set ? { set } : {}),
      ...(r.note ? { note: raised(r.note) } : {}),
      ...(r.tested ? { tested: raised(r.tested) } : {}),
      ...(r.notes ? { notes: deep(r.notes) } : {}),
    } as Checked["recipe"],
  };
}
