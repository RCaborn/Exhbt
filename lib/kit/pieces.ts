import { APEX } from "../hosts";
import film from "./films.json";
import json from "./pieces.json";

/**
 * THE AFFILIATE KIT (decision 0063): what an affiliate posts, prints and shows, with their address on it. This file is what each
 * picture is and where its address goes. It asks nothing of the browser or the server.
 *
 * pieces.json and public/kit are written by the script that draws the pictures, never by hand. The pictures have empty room
 * where the address and the QR code go: a page lays them over (components/affiliates/kit/Picture.tsx), and a file saved has
 * them drawn in (./draw.ts), both by the measures here.
 *
 *   PIECES, inSet    all of them, and one set's
 *   carries          the address and the code somebody's pictures carry: their own, or ours alone
 *   letterSize       how large an address is written, so that a long one fits its room
 *   written          the same, with its lines: on a strip of a notice a long one goes over two
 *   aFew             a few of them, for the pages that lead to the kit
 *   HUNG             all of them, in the order the page hangs them
 *   smallAt, fullAt  a picture's two files
 *   fileName         what a saved one is called
 */
export type Slot = {
  is: "link" | "qr";
  /** Where the maker's example stood, as it is seen, in the picture's own units. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The most an address may take along its line, and its letters at their largest. */
  room?: number;
  size?: number;
  /** An address on its side, read from the top down, or upside down. */
  turned?: string;
  /** The letters' size where an address that would be written smaller than this goes over two lines. */
  two?: number;
};
export type Shape = { w: number; h: number; slots: Slot[] };
/** `sticker` is the address and nothing else, to lay over a film. */
export type PieceSet = "course" | "pain" | "season" | "swipe" | "sticker" | "print" | "slide";
export type Piece = {
  id: string;
  set: PieceSet;
  /** What the page calls it. The six pictures of a swipe post share one name. */
  name: string;
  /** What is drawn, for somebody who can't see it. */
  alt: string;
  /** The ground it is drawn on, where it is made the usual way. */
  tone?: "ink" | "mint" | "paper";
  /** The words printed on it, as they were read off it: the headline, and what follows down to what it costs. */
  did?: string;
  says?: string;
  /** A swipe post's own id, and which of its pictures this is. */
  of?: string;
  slide?: number;
  shapes: Record<string, Shape>;
};
export type Film = { id: string; name: string; seconds: number; alt: string };

const KIT = json as unknown as { says: { premium: string; max: string; projects: number; words: number; days: number }; pieces: Piece[] };
export const PIECES = KIT.pieces;
/** The prices and the plan's figures as they stand inside the pictures. The files that own them have the ones that count. */
export const PICTURES_SAY = KIT.says;
/** Only the films that are there: public/kit/film/<id>.mp4 and .jpg. */
export const FILMS = film as Film[];

export const inSet = (set: PieceSet): Piece[] => PIECES.filter((p) => p.set === set);
/** Every picture in the order the page hangs them, which is the order the arrow keys go in. */
export const HUNG: Piece[] = (["course", "pain", "season", "swipe", "sticker", "print", "slide"] as const).flatMap(inSet);
export const pieceOf = (id: string): Piece | undefined => PIECES.find((p) => p.id === id);
/** A few to show what the kit is like: a course, a worry, a course, a worry, no two side by side on one ground. */
export function aFew(count: number): Piece[] {
  const from = [inSet("course"), inSet("pain")], few: Piece[] = [];
  while (few.length < Math.min(count, PIECES.length)) {
    const left = (pieces: Piece[]) => pieces.filter((p) => !few.includes(p));
    const its = left(from[few.length % 2]!).length ? left(from[few.length % 2]!) : left(PIECES);
    few.push(its.find((p) => p.tone !== few.at(-1)?.tone) ?? its[0]!);
  }
  return few;
}
/** The swipe posts, each with its pictures in order. */
export const swipes = (): { of: string; name: string; slides: Piece[] }[] => {
  const slides = inSet("swipe");
  return [...new Set(slides.map((p) => p.of ?? p.id))].map((of) => {
    const its = slides.filter((p) => (p.of ?? p.id) === of).sort((a, b) => (a.slide ?? 0) - (b.slide ?? 0));
    return { of, name: its[0]!.name, slides: its };
  });
};

/** What the pictures carry: the address as it is written, and the link a code or a post holds. `advert` opens the roadmap, for a text about pasting an advert. */
export type Carries = { address: string; link: string; advert: string };
export const carries = (name: string | null): Carries => {
  const address = name ? `${APEX}/with/${name}` : APEX;
  return { address, link: `https://${address}`, advert: name ? `https://${address}/advert` : `https://${address}/roadmap/new` };
};

/** How wide each letter of a name is in Inter at 600, beside itself, in hundredths of its size, rounded up. */
const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789-./";
const WIDE = [58, 63, 59, 63, 60, 39, 63, 62, 27, 27, 57, 27, 90, 62, 61, 63, 63, 40, 55, 36, 62, 59, 84, 57, 59, 57, 66, 43, 63, 64, 67, 62, 64, 60, 64, 64, 47, 32, 38];
/** What a letter comes to as a rule, with the -0.02em between two of them. */
const MOST = 0.535;
/** How far an address runs, in sizes of its letters. A name of wide ones ("www", "mmm") runs further than the rule says. */
export const across = (address: string): number =>
  Math.max(address.length * MOST, [...address].reduce((sum, l) => sum + (WIDE[LETTERS.indexOf(l)] ?? 90) / 100 - 0.02, 0));
/** A long address is written smaller. */
export const letterSize = (slot: Pick<Slot, "room" | "size">, address: string): number =>
  Math.min(slot.size ?? 42, Math.floor((slot.room ?? 830) / across(address)));

export function written(slot: Pick<Slot, "room" | "size" | "two">, address: string): { lines: string[]; size: number } {
  const size = letterSize(slot, address), name = address.lastIndexOf("/") + 1;
  if (!slot.two || size >= slot.two || !name) return { lines: [address], size };
  const lines = [address.slice(0, name), address.slice(name)];
  return { lines, size: Math.min(slot.two, ...lines.map((l) => letterSize(slot, l))) };
}
/** From one line of an address to the next, in sizes of its letters. */
export const LINE = 1.1;

/** Paper is saved as a PDF, everything else as a picture. */
export const isPaper = (shape: string): boolean => shape.startsWith("a4");
/** Which tip goes with a picture opened large: where its shape is posted, or where a sheet is hung or handed out. */
export const placeOf = (piece: Piece, shape: string): string | null =>
  piece.set === "swipe" ? "A swipe post"
  : piece.set === "sticker" ? "TikTok or Reels"
  : piece.set === "slide" ? "A lecture slide"
  : ["standup", "flyers"].includes(piece.id) ? "A stall"
  : isPaper(shape) ? "A noticeboard"
  : shape === "story" ? "A story"
  : shape === "post" ? "A post"
  : null;
const SHAPE_NAMES: Record<string, string> = { post: "Post", story: "Story", a4: "Poster" };
/** The shapes somebody chooses from. A notice, a slide, a header or a sticker has only its own. */
export const shapesOf = (piece: Piece): { id: string; name: string }[] =>
  piece.set === "print" || piece.set === "slide" || piece.set === "sticker"
    ? Object.keys(piece.shapes).slice(0, 1).map((id) => ({ id, name: piece.name }))
    : ["post", "story", "a4"].filter((id) => piece.shapes[id]).map((id) => ({ id, name: SHAPE_NAMES[id]! }));

export const fullAt = (id: string, shape: string): string => `/kit/${id}-${shape}.webp`;
/** How wide the full file is: a poster has 200 dots to the inch, the rest one for each of its units. */
export const fullWidth = (piece: Piece, shape: string): number => (shape === "a4" ? 1650 : piece.shapes[shape]!.w);
export const smallAt = (id: string, shape: string): string => `/kit/small/${id}-${shape}.webp`;

/** exhbt-geography-post.png, exhbt-geography-poster.pdf, exhbt-cvlines-2.png. A whole swipe post is exhbt-cvlines.zip or .pdf. */
export const fileName = (piece: Piece, shape: string): string =>
  `exhbt-${piece.id}${shapesOf(piece).length > 1 ? `-${SHAPE_NAMES[shape]!.toLowerCase()}` : ""}.${isPaper(shape) ? "pdf" : "png"}`;
