/** Whether the words of a tile have room: read from the picture itself, so it says what a person would see. */
import type { Measure, Weight } from "./text";

const at = (tag: string, n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(tag)?.[1];
/** Words that lie on other words, or run out of the box. */
export function piled(svg: string, w: number, h: number, m: Measure): boolean {
  const T = [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].map((q) => {
    const cls = at(q[1]!, "class") ?? "",
      size = Number(at(q[1]!, "font-size")),
      x = Number(at(q[1]!, "x")),
      t = q[2]!.replace(/&(?:[a-z]+|#\d+);/g, "x"),
      wide = m(t, size, (/\bgx-f\b/.test(cls) ? "f" : /\bgx-b\b/.test(cls) ? "b" : "r") as Weight),
      end = at(q[1]!, "text-anchor");
    return { x: end === "end" ? x - wide : end === "middle" ? x - wide / 2 : x, y: Number(at(q[1]!, "y")) - 0.74 * size, w: wide, h: 0.94 * size };
  });
  return T.some(
    (a, i) =>
      a.x < -1 ||
      a.x + a.w > w + 1 ||
      a.y < -1.5 ||
      a.y + a.h > h + 1.5 ||
      T.slice(i + 1).some((b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1),
  );
}
/** How much larger a tile may be drawn and then brought down to its box, before its words are too small to read. Past that its marks stand without words. */
export const LARGER = [1.12, 1.25, 1.4];
