Status: started. The engine, the drawing and the storing are in the code, behind a switch that is off, and no page uses them yet.
Date: 22 Dec 2026
Adds to: 0011. Its typed-in graphs stay as they are.

# A graph is drawn from the person's own rows

A project shows its result as a graph with one mark for each thing that was measured. The title says the result. Rory asked for graphs with fine marks and real depth, and no blocks of colour.

## Who does what

- **The AI points.** It names the columns, the split and the fact to mark, and it writes the title with a slot where each number goes, such as `{F26}`.
- **Code does the numbers.** It reads the files, works out every figure, fills the slots and draws. An answer with a digit in it, or with a claim the rows don't back, is mended or refused, and code's own choice of graph takes its place.
- **The server checks again.** It works every number out from the rows before it draws. A recipe that disagrees with its rows isn't drawn. That covers how each number prints, its minus, the rows it is said of, the place of a line and the write-up's own number beside it. No drawing is ever accepted from a browser.
- A number the write-up gives, and the rows can't, is held to its own sentence until the graph is published. Nothing else can settle it.
- A file cut down to fit is the other gap. Its counts and averages can only be checked against the highest and lowest rows kept, and `recheck` names the ones it couldn't settle.

## When there is no graph yet

Code never makes up a finding. When nothing in the rows backs what the write-up says, and the AI hasn't pointed at a result, the graph is empty and its origin is `none`. The student gets one question and up to three small graphs to pick from. A graph that came with no good title gets a plain label, such as "Height by feed at 28 days", and the question "What does this show? One line, in your own words." If the write-up has a sentence that would do, it is offered as the answer (`suggest`).

When the AI's answer lost its title or its columns, `again` gives one short message to send back, of 90 words at most. It is sent once. If the second answer is worse, the first is kept.

The AI can also ask for a ready view, such as `V1`, which gives back numbers the write-up already states.

## Tables of a few rows

A table where each row is a thing of its own, such as a wax, a room or a year, has four drawings: one dot a name, two dots a name, a line through every point, and named points. A wide table, with a column for each month or year, is turned round so that each thing is a line. The field is `small` in the recipe, and recipes kept before it still draw.

Here the rows are the numbers. The table under the graph lists them, and the plain chart shows them as bars or a line, not only the numbers in the title. A few that don't fit a plain chart, such as seven pairs, get the big numbers instead. Every one of these bars and lines can be protected. The names of the rows then go with the numbers, so Wexley and Stainby become "Town 1" and "Town 3". Dates, weeks and years stay. A load or a temperature along the bottom becomes its place in the order, and the axis says so. A label the person typed is left alone.

A small table's graph prints the name of each row. That can be a person's name, so the student has to see the graph before it goes live.

## How one is kept

- **Beside the plain chart.** A project's graph section has an optional `recipe` next to its `chart`. Code writes the chart from the recipe's own numbers (`lib/graph-twin.ts`), and it is what the word count, the number check, the classic editor, search and link pictures read. A copy of the site that can't read a recipe drops it and draws the chart. A field that an older copy doesn't know stays in the recipe when that copy saves it.
- **The server's check on every save** (`lib/graph-check.ts`). It checks the shape, the sizes and the text, works every number out again from the rows, and makes the plain chart and the small drawing itself. A recipe that fails is taken out and its chart stays. The save itself goes through, so nobody loses other work. A recipe that hasn't changed isn't worked out again.
- **The person's own edit wins.** If someone changes the plain chart by hand, as they can in the classic editor, their chart is kept and the recipe goes. `twin` is a short mark of the chart the server wrote, which is how it can tell.
- **Up to 400 rows go in the project.** More go in one private file of the project's, in the `evidence` bucket, at most 128 KB, and only the server writes it. It has a record in `exhbt_files` like any upload, so it counts towards the plan's storage and is deleted with the project and the account. There was no migration. A rows file is never changed: new rows are a new file. The three newest unused ones are kept so that an undo in the editor still finds its rows, and older ones are deleted. Teammates are never given one.
- **Columns nothing draws are left out** before the rows are kept.
- **Publishing** copies the recipe. Its rows file stays for as long as either copy of the project uses it. What the engine couldn't draw, and the sentences it quoted from the write-up, stay out of the public copy.
- **Protected numbers.** A graph whose numbers are protected keeps the chart alone. Saving takes its rows out of the working copy, and publishing takes them off the live page and deletes the file. A title that code or the AI wrote with a figure in it, or a row's name from a small table, gives way to what was measured, such as "Response time". The names of groups in a larger table stay, as they do on any protected chart. A title the person typed is left alone. To undo it later, the person has to add their files again.

## More than 400 rows on a page

The page holds the drawing and no rows. The touch script fetches the file the first time a reader touches the graph, through the same signed link the project's other published files have. The link works for an hour. A link opened before the numbers were protected stops working when the file is deleted.

## Drawings aren't kept

`components/graphs/drawn.ts` checks and draws a graph when a page asks for it. It keeps the result in memory while that server stays up, by recipe, rows and look.

All 24 sample graphs were measured on 23 Dec 2026, each in a fresh process, four times, on a machine with four times more work than it has processors. The first drawing took 4 to 300 ms of processor time. For the twelve that Haiku chose it was 4 to 138 ms, and three of them went over 100 ms, two of those every time. The same graph in another look took 1 to 70 ms for those twelve. A repeat took less than 1 ms.

The rule we set was to keep drawings if a public page would wait more than 100 ms. Three samples did here, and we still chose not to keep them:

- A drawing depends on the look, and a job page can have its own. It also depends on the engine's version, so a kept one goes out of date.
- In the project it would add 5 to 55 KB a graph to every read of that project, a list of projects included. In a file it would cost a download, which takes about as long as drawing.
- Most of the time is spent finding clear places for the words. One early exit in that step more than halved it for the slowest graph and changed no drawing. It went into the code after these times were taken.

Nobody has timed it on the live servers. If a page there waits more than 100 ms, keep the drawing of the exhbt's own look in a file beside the rows.

## How it is drawn

- Three drawings, at 320, 520 and 680px. The stylesheet shows the one that fits. It keeps its height in a box a little narrower, so the script's own drawing can take its place without moving the page.
- Five layers, always in this order: ground, marks, groups, guides, finding. A graph can be drawn up to any of them and nothing moves between one and the next. There is a small size, 150 by 100, with no words.
- Seven mark shapes. Each look picks one for each shade. Today's looks all use the dot.
- The strong and soft marks are at least 3:1 apart, and 3:1 from the ground. Exhbt's own mint and jade are the one exception: mint is 2.03:1 on white, and the two are 2.79:1 apart. On paper, and for a reader who asks for more contrast, that look takes a darker pair that passes. `e2e/graphs-page.spec.ts` measures every look.
- A graph never shows more than 400 marks a set where thousands would overlap, and it says so. The largest sample has 4,986 rows, and its three drawings come to 52 KB before compression.
- On a project's page it stands where the plain chart would, in every look (`components/exhbt/project-dress.tsx`). A finding never has both. A project with no recipe, or with protected numbers, keeps its plain chart.
- On the person's page and a job link's page a card shows the small drawing kept in the recipe, under the finding (`components/graphs/SketchView.tsx`).
- **See the numbers** opens the table a screen reader already has. Its last line says which columns of which file the readings are, by the names on the graph.
- The readout and the handle are glass, by the recipe in decision 0043. The graph's stylesheet writes it out, because it goes where `app/globals.css` isn't, and `check:glass` holds it to the same rules: the blur, the solid ground before it and after it, and at least the strength of a bar.
- The script for touch and keys loads when a graph is near the screen. It is 92 KB zipped (24 Dec 2026), because it draws the graph again at the exact width. The graph is whole without it.

## What the trial showed

On 22 Dec 2026 Claude Haiku answered the prompts for the twelve sample projects once each, outside the site. It chose the right graph and the right columns on all twelve. The engine's checks then spoiled five of the good answers and dulled two more. One sample lost its graph for a list of loose numbers because of a single wrong column. The checks were changed so that one wrong field no longer costs the whole answer, and the twelve answers are now tests (`e2e/graphs-haiku.spec.ts`). The changed prompt was put to Haiku once more for the same twelve. It chose the right graph on all twelve again, and those answers are tests too.

A third round wrote 56 made-up projects, each with a true title and a false one, for tables and surveys the engine had got wrong. On the last ten, before anything was mended for them, it kept 7 of 10 true titles and let 1 of 10 false ones through. After mending, two true titles in the 56 are still turned away and no false one gets through (`e2e/graphs-sceptic.spec.ts`). A true title that is turned away becomes a plain label and a question. None of these answers came from Haiku, and the site's own call has never run the prompt.

## The switch

`EXHBT_GRAPHS` (`lib/graphs-switch.ts`) is off unless it is `on`. It decides whether new drafts ask for one of these graphs. A project that already holds one draws it either way, and can go on being edited. With the switch off, no recipe can be saved into a project that has none.

## Not known yet

- How it looks in Safari and Firefox, on a real phone and on paper, and how it sounds in a screen reader.
- What Haiku does with files nobody here has seen.
- Graphs already inside a PDF aren't read.
