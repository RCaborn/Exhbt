/*
 * The marks of the new themes (decision 0047) as paths, centred on 0,0. One place for a dot, ring, cross, saltire,
 * diamond, square, stroke, slash and triangle, so a graph, its key, a list's bullets and the flowchart's stops draw
 * the same mark. Pure: numbers in, strings out.
 */
export type ShapePath = { d: string; /** A filled shape, or one drawn as a line this wide. */ line: number };

const n = (v: number) => String(Math.round(v * 100) / 100);
const poly = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** `size` is a disc's or ring's radius and half of any other shape; `weight` is the line it is drawn with, 0 for filled. */
export function shapePath(shape: string, size: number, weight: number): ShapePath {
  const s = size;
  const line = weight > 0 ? Math.max(0.9, weight) : 0;
  const bar = Math.max(0.9, weight) / 2;
  switch (shape) {
    case "cross":
      return { d: `M${n(-s)} 0H${n(s)}M0 ${n(-s)}V${n(s)}`, line: line || 1 };
    case "saltire": {
      const k = s * 0.85;
      return { d: `M${n(-k)} ${n(-k)}L${n(k)} ${n(k)}M${n(k)} ${n(-k)}L${n(-k)} ${n(k)}`, line: line || 1 };
    }
    case "diamond":
      return { d: poly([[0, -s], [s, 0], [0, s], [-s, 0]]), line };
    case "square":
      return { d: poly([[-s, -s], [s, -s], [s, s], [-s, s]]), line };
    case "stroke":
      return { d: poly([[-bar, -s], [bar, -s], [bar, s], [-bar, s]]), line: 0 };
    case "slash": {
      // A stroke that leans to the right by 24 degrees.
      const c = Math.cos((24 * Math.PI) / 180);
      const q = Math.sin((24 * Math.PI) / 180);
      const at = (x: number, y: number): [number, number] => [x * c - y * q, x * q + y * c];
      return { d: poly([at(-bar, -s), at(bar, -s), at(bar, s), at(-bar, s)]), line: 0 };
    }
    case "tri":
    case "tridown": {
      const up = shape === "tri" ? 1 : -1;
      const r = s * 1.05;
      return { d: poly([[0, -up * r], [r * 0.87, (up * r) / 2], [-r * 0.87, (up * r) / 2]]), line };
    }
    default:
      return { d: `M${n(-s)} 0a${n(s)} ${n(s)} 0 1 0 ${n(2 * s)} 0a${n(s)} ${n(s)} 0 1 0 ${n(-2 * s)} 0Z`, line: shape === "ring" ? line || 1 : line };
  }
}

/** A filled mark as a CSS `clip-path` in a square box, for a bullet: whatever colour is behind it takes its shape, on paper too. */
export function shapeClip(shape: string, size: number, box: number): string {
  const c = box / 2;
  // Every number in a filled shape's path that is a place, moved to the middle of the box; a disc's arcs are lengths.
  const d = shapePath(shape, size, 0).d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, k: string, x: string, y: string) => `${k}${n(Number(x) + c)} ${n(Number(y) + c)}`);
  return `path("${d}")`;
}
