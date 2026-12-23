import { SHAPES, THEME_VARS, type Shape } from "@/lib/graphs/limits";

/**
 * What the drawing needs to know about a theme before it can write a path: a dot's size, each
 * shade's shape and how wide the face runs. Everything else (every colour, face, corner, line
 * width and line end) stays in the stylesheet and never enters the drawing.
 *
 * On the server the reader is the theme's own list of variables; in the browser it is the page.
 */
export type Look = { dot: number; soft: Shape; strong: Shape; quiet: Shape; wide: number; halo: number };

const fallback = (name: string) => THEME_VARS.find((v) => v.name === name)?.fallback ?? "";

export function readLook(read: (name: string) => string | number | undefined = () => undefined): Look {
  const text = (n: string) => String(read(n) ?? "").trim() || fallback(n);
  const num = (n: string) => {
    const v = parseFloat(text(n));
    return Number.isFinite(v) && v > 0 ? v : parseFloat(fallback(n));
  };
  const shape = (n: string): Shape => ((SHAPES as readonly string[]).includes(text(n)) ? (text(n) as Shape) : "disc");
  return {
    dot: num("--g-dot"),
    soft: shape("--g-soft-shape"),
    strong: shape("--g-strong-shape"),
    quiet: shape("--g-quiet-shape"),
    wide: num("--g-wide"),
    halo: num("--g-halo"),
  };
}
