/**
 * The shapes and letter widths the app's eight themes hand the drawing, and beside them the widest face
 * and the largest mark there is. Colours aren't here: the drawing never sees one.
 */
import { readLook, type Look } from "@/components/graphs/draw";

const T: Record<string, [dot: string, soft: string, strong: string, quiet: string, halo: string, wide: string]> = {
  exhbt: ["1.9px", "disc", "disc", "disc", "5px", "1"],
  plate: ["1.6px", "disc", "disc", "ring", "5px", "1"],
  field: ["2.3px", "ring", "disc", "disc", "5px", "1"],
  drawing: ["2.8px", "cross", "diamond", "disc", "5px", "1.03"],
  night: ["1.64px", "disc", "disc", "disc", "5px", "1"],
  ledger: ["3px", "stroke", "square", "disc", "5px", "1"],
  logbook: ["3.2px", "tri", "tri", "disc", "7.5px", "1.2"],
  gallery: ["3.2px", "slash", "slash", "disc", "5px", "1"],
  widest: ["3.2px", "disc", "disc", "disc", "7.5px", "1.28"],
};
const NAMES = ["--g-dot", "--g-soft-shape", "--g-strong-shape", "--g-quiet-shape", "--g-halo", "--g-wide"];
export const LOOKS: { name: string; look: Look }[] = Object.entries(T).map(([name, v]) => ({ name, look: readLook((n) => v[NAMES.indexOf(n)]) }));
