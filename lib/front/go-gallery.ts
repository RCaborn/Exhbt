import type { ExampleKey } from "./example-graphs";

/**
 * /go/gallery: what hangs in each room, and where the walk puts the eye. No request and no DOM in here, so the page, the
 * browser and a test read the same list.
 *
 * A room has one wall that faces you, with one thing on it, and a door beside it that leads to the next room. The doors
 * change sides from room to room and each room stands behind the last one's door, so every piece is met face on and the
 * next is always in sight through a doorway.
 */
export type Hung =
  | { kind: "words" }
  /** One of the example's four projects, with its own graph as the picture. */
  | { kind: "project"; of: ExampleKey }
  /** A made-up object, labelled with a straight face. Nobody's work, and the first wall says so. */
  | { kind: "joke"; of: "group" | "sheet"; title: string; year: string; medium: string }
  /** The empty frame, which is the way in. */
  | { kind: "yours" };

export const HUNG: readonly Hung[] = [
  { kind: "words" },
  { kind: "project", of: "small-planets" },
  { kind: "joke", of: "group", title: "Group project", year: "2026", medium: "Four names, one author." },
  { kind: "joke", of: "sheet", title: "Spreadsheet, untitled", year: "2025", medium: "Mixed formulas on grid." },
  { kind: "yours" },
];

/**
 * The one thing each room has that the others don't, so that it is five rooms and not one room five times: a skylight over
 * the first wall's words, a bench, somebody looking, a window that throws its light across the floor, and a skylight over
 * the empty frame. Each stands on the side away from the room's door, out of the way through.
 */
export type Own = "skylight" | "bench" | "visitor" | "window";
export const OWN: readonly Own[] = ["skylight", "bench", "visitor", "window", "skylight"];

/** Which side a room's door is on: right, then left, and none in the last. */
export const doorOf = (room: number, rooms: number = HUNG.length): "r" | "l" | "none" => (room >= rooms - 1 ? "none" : room % 2 ? "l" : "r");

/** Which way a room's door is from its middle: 1 is right, -1 left. The last room has none, and is set out as if it were on the right. */
export const sideOf = (room: number): 1 | -1 => (room % 2 ? -1 : 1);

/** A name over the door: on one line, or on two where it is long and has a space to break at. The break is the space nearest the middle. */
export function nameLines(name: string): string[] {
  if (name.length <= 13 || !name.includes(" ")) return [name];
  const mid = name.length / 2;
  let at = -1;
  for (let i = name.indexOf(" "); i >= 0; i = name.indexOf(" ", i + 1)) if (at < 0 || Math.abs(i - mid) < Math.abs(at - mid)) at = i;
  return [name.slice(0, at), name.slice(at + 1)];
}

/**
 * The building's measures, in pixels, as the stylesheet gives them for this window (gallery.css, .gal-walk[data-walk]).
 *
 *   p       how far the eye is from a thing drawn at its real size
 *   view    how far the eye stands from a wall to look at it. At `p` a piece is drawn at its real size, so its words are
 *           sharp; in a short window it is further, and the piece smaller.
 *   deep    from one facing wall to the next
 *   door    how far a door's middle is from the middle of its wall; doorW and doorH are its width and height
 *   half    half a room's width; floor and ceil are how far below and above the eye they are; thick is a wall's depth
 */
export type Plan = { p: number; view: number; deep: number; door: number; doorW: number; doorH: number; half: number; floor: number; ceil: number; thick: number; rooms: number };

/** How far before the first wall the walk starts, which is outside the way in, and how long it stays in the last room, in rooms. */
export const LEAD = 0.9;
export const STAY = 0.5;
/** The share of the way between two pieces that the step sideways takes. Only when it is in front of the door does it walk on. */
const STEP = 0.3;

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Between two pieces: slow at each, without ever stopping, so the scroll always answers. */
const pace = (t: number) => 0.28 * t + 0.72 * smooth(t);

/** The rooms walked, for a share of the scroll from 0 to 1: room `i`'s piece is looked at when this is `i`. */
export const roomsAt = (share: number, rooms: number): number => Math.min(rooms - 1, -LEAD + share * (rooms - 1 + LEAD + STAY));

/** The share of the scroll at which room `i`'s piece is looked at. */
export const shareOf = (room: number, rooms: number): number => (room + LEAD) / (rooms - 1 + LEAD + STAY);

/**
 * How far across a room stands, in doors: each room's middle is behind the door of the one before, so the next piece is
 * seen through the doorway. The way in (-1) is a wall with its door in the middle, in front of the first room.
 */
export const acrossOf = (room: number): number => (room < 0 ? 0 : room % 2);

/** How far into the building room `i`'s facing wall stands: further is less, as CSS counts. The way in is wall -1. */
export const wallAt = (room: number, deep: number): number => -(room + 1) * deep;

/**
 * Where the eye is after `at` rooms: across (right is more) and into the building. It always looks straight ahead, so every
 * wall that faces it is a plain rectangle on the screen.
 *
 * From a piece it steps sideways to the door first, still at looking distance, so the piece slides out of the window at the
 * size it was read. Only then does it walk straight through, with the next piece ahead in the doorway all the way.
 */
export function eyeAt(at: number, { view, deep, door, rooms }: Pick<Plan, "view" | "deep" | "door" | "rooms">): { x: number; z: number } {
  const room = Math.max(-1, Math.min(rooms - 2, Math.floor(at)));
  const part = Math.max(0, at - room);
  const z = view - (room + 1 + pace(Math.max(0, part - STEP) / (1 - STEP))) * deep;
  if (room < 0) return { x: 0, z };
  const from = acrossOf(room) * door;
  const to = acrossOf(room + 1) * door;
  return { x: from + (to - from) * smooth(part / STEP), z };
}

/** The visitors: flat grey figures, as an architect's drawing has them for scale, each drawn in a box 120 wide and 420 tall. */
export const VISITORS = {
  stands: "M60 8c15 0 26 12 26 27 0 11-6 20-14 25 18 6 30 22 30 46v96c0 7-5 12-11 12h-3v186c0 7-5 12-12 12s-12-5-12-12V232h-8v168c0 7-5 12-12 12s-12-5-12-12V214h-3c-6 0-11-5-11-12v-96c0-24 12-40 30-46-8-5-14-14-14-25C34 20 45 8 60 8z",
  leans: "M52 10c15 0 26 12 26 27 0 10-5 19-13 24 20 5 35 20 39 44l8 70c1 7-4 12-10 13-6 0-11-4-12-10l-6-48v82l6 186c0 7-5 13-12 13s-12-5-13-12l-9-160-10 160c-1 7-6 12-13 12s-12-6-12-13l8-186v-96c0-26 13-43 31-49-8-5-13-14-13-24 0-15 11-27 25-27z",
} as const;

