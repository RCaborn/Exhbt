import { SHAPES, THEME_VARS, type Shape } from "@/lib/graphs/limits";
import { plural } from "./text";

/**
 * What the drawing needs to know about a theme before it can write a path: a dot's size, each
 * shade's shape and how wide the face runs. Everything else (every colour, face, corner, line
 * width and line end) stays in the stylesheet and never enters the drawing.
 *
 * On the server the reader is the theme's own list of variables; in the browser it is the page.
 */
export type Look = { dot: number; soft: Shape; strong: Shape; quiet: Shape; wide: number; one: number; halo: number };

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
    one: num("--g-one"),
    halo: num("--g-halo"),
  };
}

/** What a mark of each shape is called. Over a graph about pupils, "one mark each" would read as a grade. */
const CALLED: Record<Shape, string> = {
  disc: "dot",
  ring: "circle",
  cross: "cross",
  saltire: "cross",
  diamond: "diamond",
  square: "square",
  stroke: "stroke",
  slash: "stroke",
  tri: "triangle",
  tridown: "triangle",
};
/** What the marks beside a count are called: "31 dots". Nothing where a theme's two shades have two shapes, for the line over the picture names them both. */
export const besideCount = (look: Pick<Look, "soft" | "strong">): string =>
  CALLED[look.soft] === CALLED[look.strong] ? plural(CALLED[look.soft], 2) : "";
/** The words for a drawing's marks: each of them, two of them, and all of them. `large` is what its larger ones are, "averages" or "medians", where those are of the small ones. */
export type Marks = {
  one: string;
  two: string;
  all: string;
  large?: string;
  /** Its larger ones where the small ones behind them have another shape: each, and all. */ loud?: [string, string];
  /** A thin line through each says how sure it is (whisker.ts). */ whisk?: true;
};
/** What marks of these shapes are called. A dot among circles is a circle filled in, and two shapes that aren't alike are both named. */
export function marksOf(
  given: Iterable<Shape>,
  look: Pick<Look, "soft" | "strong"> & Partial<Pick<Look, "quiet">> = { soft: "disc", strong: "disc" },
): Marks {
  const words = (q: Iterable<Shape>) => {
      const w = [...new Set([...q].map((k) => CALLED[k]))];
      return w.includes("circle") ? w.filter((k) => k !== "dot") : w;
    },
    join = (w: string[], by: string) => (w.length > 1 ? `${w.slice(0, -1).join(", ")} ${by} ${w.at(-1)}` : (w[0] ?? CALLED.disc)),
    shapes = [...given],
    drawn = words(shapes),
    pair = words([look.soft, look.strong]),
    front = words(shapes.filter((k) => k !== look.quiet || k === look.soft || k === look.strong));
  return {
    one: join(drawn, "or"),
    two: pair.length > 1 ? `a ${pair[0]} and a ${pair[1]}` : `two ${plural(pair[0]!, 2)}`,
    all: join(
      (drawn.length ? drawn : [CALLED.disc]).map((w) => plural(w, 2)),
      "and",
    ),
    ...(front.length && front.join() !== drawn.join()
      ? {
          loud: [
            join(front, "or"),
            join(
              front.map((w) => plural(w, 2)),
              "or",
            ),
          ] as [string, string],
        }
      : {}),
  };
}
/**
 * A newer kind speaks of its marks as dots. Where the theme draws strokes or squares, the words say so. A path with an open dot at its
 * start and a full one at its end has dots in every theme, and the pale dots behind an average are the theme's quiet ones. The large
 * ones in front of those are never quiet, so they are called what they are and nothing else. `own` is what the file calls its things:
 * "40 quantum dots" are dots in any theme, and then nothing is changed.
 */
export const asDrawn = (text: string, marks: Marks | undefined, own = ""): string =>
  !marks || (marks.one === CALLED.disc && !marks.loud) || /\bopen (?:dot|one)\b/.test(text) || /\bdots?\b/i.test(own)
    ? text
    : text.replace(/(?<!\bpale )\bdots?\b/g, (w, i: number) => {
        const large = marks.loud && /\blarger? $/i.test(text.slice(0, i));
        return w === "dot" ? (large ? marks.loud![0] : marks.one) : large ? marks.loud![1] : marks.all.replace(/ and /g, " or ");
      });
/** The file's own words for its things, for `asDrawn`. */
export const ownWords = (r: { title: string; names: Record<string, string>; set?: Record<string, unknown> | null }): string =>
  [r.title, ...Object.values(r.names), ...Object.values(r.set ?? {}).filter((v) => typeof v === "string")].join(" | ");
