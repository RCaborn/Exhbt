Status: started. The engine, the drawing and the storing are in the code, behind a switch that is off, and no page uses them yet.
Date: 22 Dec 2026
Adds to: 0011. Its typed-in graphs stay as they are.

# A graph is drawn from the person's own rows

A project shows its result as a graph with one mark for each thing that was measured. The title says the result. Rory asked for graphs with fine marks and real depth, and no blocks of colour.

## Who does what

- **The AI points.** It names the columns, the split and the fact to mark, and it writes the title with a slot where each number goes, such as `{F26}`.
- **Code does the numbers.** It reads the files, works out every figure, fills the slots and draws. An answer with a digit in it, or with a claim the rows don't back, is mended or refused, and code's own choice of graph takes its place.
- **The server checks again.** It works every number out from the rows before it draws. A recipe that disagrees with its rows isn't drawn. No drawing is ever accepted from a browser.
- A file cut down to fit is the one gap. Its counts and averages can only be checked against the highest and lowest rows kept, and `recheck` names the ones it couldn't settle.

## How one is kept

- **Beside the plain chart.** A project's graph section has an optional `recipe` next to its `chart`. Code writes the chart from the recipe's own numbers (`lib/graph-twin.ts`), and it is what the word count, the number check, the classic editor, search and link pictures read. A copy of the site that can't read a recipe drops it and draws the chart. A field that an older copy doesn't know stays in the recipe when that copy saves it.
- **The server's check on every save** (`lib/graph-check.ts`). It checks the shape, the sizes and the text, works every number out again from the rows, and makes the plain chart and the small drawing itself. A recipe that fails is taken out and its chart stays. The save itself goes through, so nobody loses other work. A recipe that hasn't changed isn't worked out again.
- **The person's own edit wins.** If someone changes the plain chart by hand, as they can in the classic editor, their chart is kept and the recipe goes. `twin` is a short mark of the chart the server wrote, which is how it can tell.
- **Up to 400 rows go in the project.** More go in one private file of the project's, in the `evidence` bucket, at most 128 KB, and only the server writes it. It has a record in `exhbt_files` like any upload, so it counts towards the plan's storage and is deleted with the project and the account. There was no migration. A rows file is never changed: new rows are a new file. The three newest unused ones are kept so that an undo in the editor still finds its rows, and older ones are deleted. Teammates are never given one.
- **Columns nothing draws are left out** before the rows are kept.
- **Publishing** copies the recipe. Its rows file stays for as long as either copy of the project uses it. What the engine couldn't draw, and the sentences it quoted from the write-up, stay out of the public copy.
- **Protected numbers.** A graph whose numbers are protected keeps the chart alone. Saving takes its rows out of the working copy, and publishing takes them off the live page and deletes the file. Code wrote the title with the real figures in it, so the title gives way to what was measured, such as "Response time". A title the person typed is left alone. To undo it later, the person has to add their files again.

## More than 400 rows on a page

The page holds the drawing and no rows. The touch script fetches the file the first time a reader touches the graph, through the same signed link the project's other published files have. The link works for an hour. A link opened before the numbers were protected stops working when the file is deleted.

## Drawings aren't kept

`graphToDraw` in `lib/graph-store.ts` checks and draws a graph when a page asks for it. It keeps the result in memory while that server stays up, by recipe, rows and look.

All 24 sample graphs were measured on 23 Dec 2026, each in a fresh process, four times, on a machine with four times more work than it has processors. The first drawing took 4 to 300 ms of processor time. For the twelve that Haiku chose it was 4 to 138 ms, and three of them went over 100 ms, two of those every time. The same graph in another look took 1 to 70 ms for those twelve. A repeat took less than 1 ms.

The rule we set was to keep drawings if a public page would wait more than 100 ms. Three samples did here, and we still chose not to keep them:

- A drawing depends on the look, and a job page can have its own. It also depends on the engine's version, so a kept one goes out of date.
- In the project it would add 5 to 55 KB a graph to every read of that project, a list of projects included. In a file it would cost a download, which takes about as long as drawing.
- Most of the time is spent finding clear places for the words. One early exit in that step more than halved it for the slowest graph and changed no drawing, in a trial outside the code.

Nobody has timed it on the live servers. If a page there waits more than 100 ms, keep the drawing of the exhbt's own look in a file beside the rows.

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

`EXHBT_GRAPHS` (`lib/graphs-switch.ts`) is off unless it is `on`. It decides whether new drafts ask for one of these graphs. A project that already holds one draws it either way, and can go on being edited. With the switch off, no recipe can be saved into a project that has none.

## Not known yet

- How it looks in Safari and Firefox, on a real phone and on paper, and how it sounds in a screen reader.
- What Haiku does with files nobody here has seen.
- Graphs already inside a PDF aren't read.
