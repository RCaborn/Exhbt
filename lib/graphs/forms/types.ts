import type { Checked } from "@/components/graphs/draw";
import type { Graph, Readout, Scene, Shade } from "@/components/graphs/draw/scene";
import type { Around, Fault } from "../means";
import type { Copied } from "../plan";
import type { Paper } from "../paper";
import type { Material } from "../read-all";
import type { MoreForm, PlotData, Recipe } from "../recipe";
import type { Table } from "../table";

/**
 * What one form of forms/ is. A form is one module: it says which tables it fits, takes the rows it draws, vouches for
 * every number in its picture, draws itself for a page and for a tile, and says itself in words. Everything else in the
 * engine asks forms/index.ts for it and knows nothing of it by name.
 *
 * A module imports from ./kit, ./types and the leaves of the drawing (draw/scene, draw/kit, draw/scale, draw/plane,
 * draw/text, draw/place) and from num, alike and table. Never from draw/index, means, graph5 or plan, except as types:
 * those import the forms, and the list would be asked for before it is made.
 */
export interface Form {
  /** One of MORE_FORMS in recipe.ts. */
  id: MoreForm;
  /**
   * What this table could be drawn as, best first. Strict: [] whenever it doesn't fit, since an offer is read by the model as "this works".
   * It is called for every table of every project, so look at the headings before the rows.
   */
  offers(t: Table, m: Material): Offer[];
  /** The finished graph of an offer the model took: take the rows, then hand them to `finish`, which ties the words to the numbers. */
  fromFile(o: Offer, told: Told, m: Material): Made;
  /**
   * The same from numbers the model copied out, where a write-up's own table or sentences can hold them, or where the copied numbers belong to a
   * table with more to show (an estimate copied without its range). null: this answer has nothing to do with this form, and the next is asked.
   */
  fromCopied?(p: Copied, paper: Paper): Made | null;
  /** Every number this picture can vouch for, the ones a title is likeliest to give first. Worked out from the graph's rows and from nothing else, so after an edit the same keys come out with new values. */
  facts(g: Graph): Vouched[];
  /** Draws a page. The width is `s.w` and `s.phone` is true under 480: a phone is composed for itself. Set `s.h` to the height it came to. */
  draw(s: Scene, g: Graph): void;
  /** Draws a tile: the finding's shape in `s.w` by `s.tall`, which is all the room there is. `s.words` is false on most, and then nothing is written whatever you call. */
  tile(s: Scene, g: Graph): void;
  /** The names under a tile that has room for words, at most two, where the dark marks' own (draw/caption.ts) would say too little: "Inner 13.7", "Outer 4.8". */
  key?(g: Graph): { shade?: "strong" | "soft" | "quiet"; name: string; text?: string }[];
  /** The line under the title: what one mark is and what its place or its length means. `short` is for a page with no words to spare: at most ten or so. */
  count(g: Graph, short: boolean): string;
  /** What a screen reader hears after the title: the finding's own numbers and the rest, in a sentence or two. */
  speak(g: Graph): string;
  /** The numbers behind the picture, a line for every record while there are 60 or fewer. Every number printed on the picture is in here. */
  table(g: Graph): Sheet;
  /** What mark `k` says when it is pressed or reached with the arrow keys: `title` is its name, `rows` its record. `k` is the number the drawing gave `answers`. */
  press(g: Graph, k: number): Readout;
  /** A title of code's own, at most twelve words, true of these rows whatever they are. It stands when the student's can't, and after an edit that makes theirs untrue. */
  own(g: Graph): string;
  /** What is wrong with this picture under this title, for the last door: [] when nothing is. Only what code can be sure of. */
  means(g: Graph, a: Around): Fault[];
  /** Whether the picture settles by itself that the title's gap is no chance: true where the range it speaks of leaves "no difference" out, false where that range takes it in, null where it can't tell. */
  sure?(g: Graph): boolean | null;
}

/** One thing a table could be drawn as. */
export type Offer = {
  /** "O1", given by the engine when the offers are listed. Left out by a form. */
  id?: string;
  form: MoreForm | "time" | "cloud" | "marks" | "spreads";
  /** One of the plain views of a file, over a column code worked out (worked.ts). No module of forms/ draws it. */
  view?: { form: string; x: string; y: string[]; by: string };
  table: string;
  /** The part each column plays, by the table's own column names: { name: "Factor", est: "Odds ratio", low: "95% CI lower" }. */
  parts: Record<string, string>;
  /** What was settled while looking, kept on the recipe: { line: 1, sure: 95 }. */
  set?: Recipe["set"];
  /** What the picture would show, in at most fourteen words, for a reader who hasn't seen the table: "who was left, week by week, for each offer". */
  says: string;
};

/** The words the model gave, before any of them are checked. */
export type Told = {
  title: string;
  /** The names the finding is about. */
  strong: string[];
  note?: { text: string; on: string };
  tested?: string;
  /** What the numbers are, in the write-up's words. */
  measure?: string;
  /** "factor" and "factors". */
  rowIs?: string;
  rowsAre?: string;
};

/** A finished graph, or why there is none and the question to the student that would put it right. */
export type Made = { g: Checked } | { miss: string; ask?: string };

/** One number the picture can vouch for. */
export type Vouched = {
  /** What the picture prints for it, where that is rounded further than `value`. */
  prints?: number;
  /** Its own name, the same after any edit that leaves the row where it is: "est:In a society", "clear". */
  key: string;
  value: number;
  /** Decimals it is known to. */
  dp: number;
  unit?: string;
  /** What it is, in words, with the names of its row and group: "times the odds, in a society". `bind` chooses by these where two numbers agree. */
  says: string;
  /** What a person is shown for it: "Food sales, what it took away". `namedFacts` in ./names.ts fills it for every form, so a form gives one only where that file's line wouldn't do. */
  name?: string;
  /** Out of how many, for a count: "3 of 5" ties both. */
  of?: number;
  /** The key of the number it is out of, where an edit can change that too: the 86 in "61 of the 86". */
  whole?: string;
};

/** A table as rows of words: `heads` is as long as each row, and the first cell of a row is its name. `more` is how many rows of the file it leaves out, so that whoever prints it can say so. */
export type Sheet = { heads: string[]; rows: string[][]; more?: number };

/** A mark that answers a pointer: where it stands, and `k`, the number `press` knows it by. */
export type Mark = { x: number; y: number; k: number; shade: Shade };

export type Column = PlotData["cols"][number];
export type { Checked, Copied, Fault, Around, Graph, Material, Paper, Readout, Scene, Shade, Table };
