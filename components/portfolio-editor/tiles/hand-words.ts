import { SIZE_NAMES, type TileShows, type TileSize } from "@/lib/tiles/hang";

/*
 * Every word shaping a wall by hand draws or says (decision 0050), in one place. Undo's labels are past tense and lower
 * case, as sections/words.ts has them.
 */

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const ORDINALS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
const number = (n: number) => NUMBERS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const place = (at: number, of: number) => (ORDINALS[at] ? `${ORDINALS[at]} of ${number(of)}` : `${at} of ${of}`);

const THE: Record<TileShows, string> = { graph: "the graph", picture: "the picture", number: "the number", quote: "the quote", words: "the words" };

/** What a tile tells at a size. */
function tells(z: TileSize, see: TileShows): string {
  if (z === 1) return see === "number" ? "the number" : "the title";
  if (see === "graph") return z === 2 ? "the graph\u2019s shape" : z === 3 ? "the graph you can touch" : "the graph and the steps";
  return z === 2 || (z === 3 && see === "picture") ? THE[see] : `${THE[see]} and the steps`;
}

const only = "Add a graph, a picture or a quote to make this larger";

export const H = {
  /* ---------- the tile ---------- */
  tile: (name: string, z: TileSize, at: number, of: number) => `${name}${/[.?!]$/.test(name) ? "" : "."} ${SIZE_NAMES[z]}, ${place(at, of)}`,
  tools: (name: string) => `Change ${name}`,
  grip: "Move. Press space, then the arrow keys",
  sizes: "Size",
  size: (z: TileSize, see: TileShows, can: boolean) => `${SIZE_NAMES[z]}${can ? `, ${tells(z, see)}` : `. ${only}`}`,
  sizeTip: (z: TileSize, can: boolean) => (can ? SIZE_NAMES[z] : only),
  tells: (z: TileSize, see: TileShows) => tells(z, see).replace(/^the /, ""),
  see: { graph: "Graph", picture: "Picture", number: "Number", quote: "Quote", words: "Words" } satisfies Record<TileShows, string>,
  seeName: (see: TileShows) => `Shows ${THE[see]}. Press to change`,
  earlier: "Move earlier",
  later: "Move later",
  more: (name: string) => `More for ${name}`,

  /* ---------- the foot ---------- */
  bench: "All your projects",
  rehang: "Rehang",
  rehangTip: "Try other sizes for every project",
  undo: "Undo",
  undoFor: (label: string | null) => (label ? `Undo: ${label}` : "Undo"),
  done: "Done",
  changeSize: "Change size",

  /* ---------- what is said ---------- */
  howMouse: "Drag a tile to move it. Pull its corner to size it.",
  howFinger: "Drag a tile\u2019s handle to move it.",
  smallest: "Already the smallest",
  largest: "Already the largest",
  only,
  first: "Already first",
  last: "Already last",
  oneThing: (z: TileSize) => `This one has ${z === 1 ? "one thing" : "only its words"} to show`,
  oneWay: "No other sizes suit these",
  noUndo: "Nothing to undo",
  /** After a new size: what the tile tells now, whether others made room, and what comes back when it grows again. */
  resized(z: TileSize, see: TileShows, others: number, back: TileShows | null) {
    const room = others ? ` ${cap(number(others))} other ${others > 1 ? "tiles" : "tile"} changed shape.` : "";
    return `${SIZE_NAMES[z]}, ${tells(z, see)}.${room}${back ? ` ${cap(THE[back])} comes back at Medium.` : ""}`;
  },
  shows: (see: TileShows) => `Shows ${THE[see]}`,
  at: (name: string, at: number, of: number) => `${name}, ${place(at, of)}`,
  dropped: (name: string, at: number, of: number) => `${name}, ${place(at, of)}. Dropped`,
  moving: (name: string) => `Moving ${name}`,
  lifted: "Lifted. Arrows move it, space drops it, escape puts it back.",
  putBack: "Put back",
  still: (z: TileSize) => `Still ${SIZE_NAMES[z]}`,
  /** "One full, two medium, one small". */
  dealt: (sizes: readonly TileSize[]) => cap(([4, 3, 2, 1] as const).flatMap((z) => (sizes.includes(z) ? [`${number(sizes.filter((q) => q === z).length)} ${SIZE_NAMES[z].toLowerCase()}`] : [])).join(", ")),

  /* ---------- what Undo takes back ---------- */
  didSize: (name: string, z: TileSize) => `made ${name} ${SIZE_NAMES[z].toLowerCase()}`,
  didShow: (name: string) => `changed what ${name} shows`,
  didRehang: "rehung your projects",
};
