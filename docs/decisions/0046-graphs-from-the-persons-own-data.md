Status: started. The engine and the drawing are in the code, behind a switch that is off, and no page uses them yet.
Date: 22 Dec 2026
Adds to: 0011. Its typed-in graphs stay as they are.

# A graph is drawn from the person's own rows

A project shows its result as a graph with one mark for each thing that was measured. The title says the result. Rory asked for graphs with fine marks and real depth, and no blocks of colour.

## Who does what

- **The AI points.** It names the columns, the split and the fact to mark, and it writes the title with a slot where each number goes, such as `{F26}`.
- **Code does the numbers.** It reads the files, works out every figure, fills the slots and draws. An answer with a digit in it, or with a claim the rows don't back, is mended or refused, and code's own choice of graph takes its place.
- **The server checks again.** It works every number out from the rows before it draws. A recipe that disagrees with its rows isn't drawn. No drawing is ever accepted from a browser.
- A file cut down to fit is the one gap. Its counts and averages can only be checked against the highest and lowest rows kept, and `recheck` names the ones it couldn't settle.

## How it is drawn

- Three drawings, at 320, 520 and 720px. The stylesheet shows the one that fits, so type and marks keep their size.
- Five layers, always in this order: ground, marks, groups, guides, finding. A graph can be drawn up to any of them and nothing moves between one and the next. There is a small size, 150 by 100, with no words.
- Seven mark shapes. Each look picks one for each shade. Today's looks all use the dot.
- The strong and soft marks are at least 3:1 apart, and 3:1 from the ground. Exhbt's own mint and jade are the one exception: mint is 2.03:1 on white, and the two are 2.79:1 apart. On paper, and for a reader who asks for more contrast, that look takes a darker pair that passes. `e2e/graphs-page.spec.ts` measures every look.
- A graph never shows more than 400 marks a set where thousands would overlap, and it says so. The largest sample has 4,986 rows, and its three drawings come to 52 KB before compression.
- **See the numbers** opens the table a screen reader already has.
- The script for touch and keys loads when a graph is near the screen. The graph is whole without it.

## What the trial showed

On 22 Dec 2026 Claude Haiku answered the prompts for the twelve sample projects once each, outside the site. It chose the right graph and the right columns on all twelve. The engine's checks then spoiled five of the good answers and dulled two more. One sample lost its graph for a list of loose numbers because of a single wrong column. The checks were changed so that one wrong field no longer costs the whole answer, and the twelve answers are now tests (`e2e/graphs-haiku.spec.ts`). The changed prompt has not been put to Haiku again, and the site's own call has never run it.

## The switch

`EXHBT_GRAPHS` (`lib/graphs-switch.ts`) is off unless it is `on`. It decides whether new drafts ask for one of these graphs. A project that already holds one draws it either way.

## Not known yet

- How it looks in Safari and Firefox, on a real phone and on paper, and how it sounds in a screen reader.
- What Haiku does with files nobody here has seen.
- Graphs already inside a PDF aren't read.
