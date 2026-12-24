import { PLANET_ROWS, SESSION_ROWS } from "@/lib/front/example-data";

/**
 * The files that go in under the glass, as pictures of a file. Their words are drawn by the stylesheet from `data-t`, so
 * they are not text of the page: a search engine, a screen reader and "find on this page" pass them by. Each is one string,
 * which costs the page less than an element for every cell.
 */

type Cell = readonly [text: string | number, on?: boolean];

const safe = (s: string | number) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const cell = (s: string | number, cls = "") => `<i${cls && ` class="${cls}"`} data-t="${safe(s)}"></i>`;
const line = (n: string | number, cells: readonly Cell[]) => cell(n, "no") + cells.map(([s, on]) => cell(s, on ? "on" : "")).join("");

/** A workbook: its letters, its headings and its rows. `heads` goes under the glass, as a frozen top row does. */
function book(names: readonly string[], rows: string): { sheet: string; heads: string } {
  const heads = names.map((n) => cell(n, "hd")).join("");
  const letters = names.map((_, i) => cell("ABCD"[i]!, "co")).join("");
  return { sheet: cell("", "no") + letters + cell(1, "no") + heads + rows, heads: cell(1, "no") + heads };
}

const found = (yes: boolean) => (yes ? "Found" : "Missed");

/** Forty of the test planets, one after another. The rows only the per-star filter found are marked. */
export const planetBook = book(
  ["Size", "Noise", "Median filter", "Per-star filter"],
  PLANET_ROWS.map(([row, size, noise, by]) => line(row.toLocaleString("en-GB"), [size, noise, found(by === 0), found(by !== 2)].map((s) => [s, by === 1] as const))).join(""),
);

/** Twenty-eight sessions of the charity's. The school holidays are marked. */
export const sessionBook = book(
  ["Week", "People", "Rain, mm", "Holiday"],
  SESSION_ROWS.map(([row, week, people, rain, off]) => line(row, [week, people, rain, off ? "Yes" : ""].map((s) => [s, off] as const))).join(""),
);

/** *Stars* mark what the page takes from the essay. */
const words = (s: string) => s.split("*").map((q, i) => (q ? `<${i % 2 ? "u" : "s"} data-t="${safe(q)}"></${i % 2 ? "u" : "s"}>` : "")).join("");
const para = (s: string, cls = "") => `<p${cls && ` class="${cls}"`}>${words(s)}</p>`;

/** The essay, which is made up, as its place and its people are. Its dates are the ones in lib/front/example-data.ts. */
export const essayDoc = [
  para("Why did the Carrow Schools Act pass in 1884, and not before?", "t"),
  para("The Schools Act of 1884 made the island of Carrow pay for a school in every parish and made parents send their children to it. People had been asking for something like it for a generation. The vote was widened in 1867, and the census of 1871 counted the children who were at work. So the question is one of timing. Older writers saw the Act as the natural end of a slow climb. More recent work gives more weight to the accident of the mill fire."),
  para("Money and the parishes", "h"),
  para("Things got worse in 1876, when the government cut its grant to the church schools. Then on *14 November 1879* the High Bench ruled that a parish had no power to spend its rates on a school at all. Yet no bill came in 1880 or 1881."),
  para("The fire and the press", "h"),
  para("On *2 February 1882* the carding shed at Ellery Mill burned down during the morning shift. Most of the dead were children of school age. Both papers covered it at length two days later. What matters for this essay is how quickly the story changed from a factory story to a school story."),
  para("The government appointed a commission on *8 June 1882*. It reported on *12 March 1883* and recommended a school in every parish, paid for from the rates."),
  para("The election", "h"),
  para("The general election of *25 October 1883* was the first in which every candidate in the towns was asked about schools. The new government brought in its bill in the spring, and the bishops, short of money since the grant was cut, let it through. It became law on *19 May 1884*."),
].join("");
