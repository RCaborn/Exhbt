Status: built, behind a switch that is off (`EXHBT_GRAPHS`). The founders can turn it on for themselves at `/admin/try`.
Date: 22 Dec 2026. How a graph is chosen was changed on 24 Dec 2026 ("round five" in the tests' names) and again on 25 Dec 2026 ("asked", "eye" and "round fifteen"). A second reader of the finished pictures came on 27 Dec 2026, and on the same day two readers of the title.
Adds to: 0011. Its typed-in graphs stay as they are.

# A graph is drawn from the person's own rows

A project shows its result as a graph with one mark for each thing that was measured. The title says the result. Rory asked for graphs with fine marks and real depth, and no blocks of colour.

## How a graph is made

*Changed on 25 December 2026. Until then the AI pointed at numbers, code chose the picture, and a second look read the words on the graph and never saw the graph itself. Too many of those graphs were correct and said nothing.*

Haiku asks for a graph, code draws exactly that, and Haiku then looks at the finished picture twice over: is it true, and does it show what the project found?

The browser holds the files, so most of this happens there. It starts once the draft is stored, so it can't hold up or undo a write-up, and it uses up no draft. The form for one project starts it, and so does the start at `/build` (`lib/graph-making.ts`). The folder import makes none of these graphs, because it promises that only headings and a row count leave the browser.

1. **The paper.** The browser reads the files and sets out the write-up, the small tables cell by cell, a short description of each long one, and a list of the special pictures code could draw. Files or sheets with the same columns are also offered as one table, one under the other, with a column that says which file each row is from; a graph made of it says it was read from "before.csv and after.csv". The editor reads up to eight files together and names any it left out. Emails, phone numbers and student numbers are taken out, a long file's own column of them included. A paper with no number in it is never sent.
2. **The plan.** Haiku answers with the finding, what a reader has to see to believe it, and the whole graph: its kind, its title, its rows and what to mark. It may name up to two special pictures from the list.
3. **The pictures.** Code looks each number up in the files and draws the plan as it stands. It puts nothing right and leaves nothing out. Beside it go the same numbers in other ways, four pictures at most: every reading behind an average, and the special pictures the plan named. A picture that would print somebody's email address, phone number or student number is left out here (`lib/graph-maker/private.ts`), because a finished picture can't be cleaned as words can. If none is left, Haiku is told why and gets its second try. The page turns each picture into a PNG 720 px wide, in the light look, off the screen.
4. **The look.** The browser sends the pictures once, and the server asks Haiku two questions about them at the same time. Both get the pictures with the words printed on them.
   - **Is it true?** This one also has the finding and the paper. For each picture it says what the marks tell, whether they show the finding, and which printed words the files don't bear out. Then it names the best one, or none.
   - **Does it show what the project found?** This one has the write-up and no more: no tables, and nothing of what the plan set out to prove, so it can't repeat the plan's own opinion. It works out the project's main result from the write-up, says what a picture needs to show it, and calls each picture `main`, a `piece` of the result or a `side` point, with what the picture lacks (`lib/graphs/main-ask.ts`). Without this question, too many graphs were true and beside the point.
5. **The choice.** Only a picture that is called `main` is taken, with two exceptions for one called a `piece`. A picture in the shape of the student's own graph is taken, because without it that very graph would stand there as a picture. And a cloud of points is taken where a picture that draws its two measures apart was called `main`, because what goes with what is what the title speaks of. Of those, code takes the fuller one, which draws every record or is of the project's own kind, where Haiku also said it shows the finding and called nothing on it untrue. Otherwise it takes the picture Haiku named, without any line it called untrue. Asked for the best, Haiku takes the plainest, which is why code chooses here (`chosen` in `lib/graphs/eye.ts`). If the graph then says something round the picture that Haiku was never shown, such as the same claim in other words, that goes too. If the title is untrue, or something else that can't be taken off, that picture is out.
6. **One second try.** If the plan couldn't be drawn, or no picture was taken, Haiku gets its own answer back with the one reason, and plans again. For a true picture of a side point the reason is the project's result, what the picture lacks and what a better one would show. The second reader makes a new list each time of what a picture has to hold, and the second list used to forget what the first one missed; so on a second try that reader is given it too, and holds the new pictures against it. A picture also goes back once when it picks out one row while another stands above it and another below, and the title says nothing of either (`lib/graphs/asked-among.ts`): whoever sees that asks why the larger one isn't the finding. If nothing better comes, it may still be kept, and it is kept too when a failure or a refusal stops the second try, because without this rule it would have been the student's graph. Steps 3 to 5 then run once more. There is never a third plan. If the first plan never came at all, the second is asked for from the paper alone.

   **The last word.** Sometimes the second reader calls a picture a `piece` and can't name anything it lacks. That picture waits, because a second plan may do better. When no better one is to come, it is kept: the second plan's first, or else the first plan's (`last` in `lib/graph-maker/steps.ts`). The second plan may have been drawn and turned down, or have come to nothing, or never have come because the service failed. Two plans can also draw the same graph, and it's looked at twice then. It is kept at the last only if neither look turned it away.
7. **The title, last.** The plan writes its title before there is a picture, and among 135 graphs of projects we know the title was what our AI judges most often wanted changed. So when a picture has been taken, a reader sees it with the write-up. They say what somebody who reads only the title would believe, name each place where the project says otherwise, and give the title they would print, with as few words changed as it takes. Most often that is the one already there. Where it isn't, the engine draws the same picture under the new title. That title goes the whole way the first one went: its numbers have to be the picture's, and one that says the opposite of the marks or needs another picture is dropped (`lib/graphs/title-last.ts`). A fourth reader then sees the picture under both, isn't told which is the newer, and picks one.

   Code prints the new title only where that reader picked it and calls it no less true than the old one, and either something was wrong with the old one or the choice was a clear one (`printsNew`, `lib/graphs/title-ask.ts`). We tried that rule on graphs whose judges didn't know which title was which. Of 44 titles it changed they liked 35 better. Left to a slight preference with nothing wrong, it did no better than a toss. Whatever fails here, the graph keeps the title it has.
8. **Keeping it.** The server checks the graph again and keeps it. The next picture that both readers also passed, with nothing untrue on it, is kept beside it, and the student can change to that one. What the making changed goes with each picture, in up to four short lines for the student alone (`ask.told` and `ask.toldOther`, `lib/graph-recipe.ts`): a number their write-up gives and their file gives differently, a title that had to give way, why readers aren't offered "Could it be luck?". No visitor, published copy or AI call is sent them (`e2e/graph-told.spec.ts`). The engine keeps a line about a number of the title with the picture drawn as asked. A mended title that still has the number keeps the line, though nothing had to be put right the second time. Both pictures are drawn under one title, so each of them has that line (`choose` in `lib/graph-maker/steps.ts`, `e2e/graph-told-shown.spec.ts`).

A picture that nobody has looked at is never shown. If either question of a look fails, or the browser gives back an empty canvas or one filled with noise, as some do for privacy, there is no graph.

There are six requests at most, `plan`, `again`, `eye`, `eye-again`, `title` and `pick`, and each can be made once for a draft (`POST /api/exhbts/[id]/graph/plan`). A look is two calls to Haiku, so that is eight calls at most. A graph is right before its title is read, so a call about a title waits 20 seconds at most where the others wait 45, and one that fails takes nothing from the day's limit. The browser gives both questions 45 seconds in all, since a lost connection can say nothing for minutes, and then keeps the graph under the title it has. The person must own the project and must have drafted it. One request runs at a time, and the day's limit on failures counts each that failed, once. That one failure is written down with what both calls used. The browser sends the material and never the instructions: the server adds the rules, the answer's shape, the model and the way the message is set out. It cleans and cuts every word again. It takes one to four pictures, lettered in order, and only real PNGs small enough that Haiku reads them whole. The pictures aren't stored. The calls log their cost as `graph_plan`, `graph_again`, `graph_eye` (is it true), `graph_main` (does it show what the project found) and `graph_title` (both calls about the title), which need a migration (`20261224000000_graph_plan.sql`). Until it is applied the live database refuses those rows. The student still gets the graph, and the cost goes to the server's log alone.

### When the page is left

The form for one project opens the editor without loading a new page, so the work goes on there and ends if the tab is closed. The start goes to the next page by a full page load, which ends everything a page was doing. So the start does two things more. Its files wait in the browser's own storage (`lib/graph-waiting.ts`), and the server keeps each answer in a private file of the project's until there is a graph or none to be had. The next page of the app does the drawing again and picks up the answers it already has, so no call is paid for twice. Then the graph itself waits in that browser for the project's editor to open and take it in. Only then does the browser tell the server to let its answers go, so a page can be left at any moment on the way. A graph that is ready to keep is sent again if the connection drops. If the connection stays away, it waits for the next page, five pages at most.

The browser's half goes after seven days, when somebody clears the start, and when the person logs out or deletes their account. The server's half goes at log-out and with the account too, and when the start is cleared. Nothing on our server runs by the clock, so there an answer older than seven days is never used, and is deleted the next time it is looked for or the person makes another graph. If they never come back, it stays with the project until the project is deleted.

A graph from the start therefore needs the same browser. On another device the project keeps the chart its draft gave it.

## Who is answerable for what

- **The AI points and code does the numbers.** Every number on a graph is one the student's work holds or one code worked out from their rows. The AI writes the title and the note, and code puts the numbers in.
- **The server checks again.** It works every number out from the rows before it draws. A recipe that disagrees with its rows isn't drawn. That covers how each number prints, its minus, its unit, the rows it is said of and the place of a line. No drawing is ever accepted from a browser.
- **The student says it is right.** A new graph waits for them. The editor shows it with each number beside the place it was copied from, and a line under any word that couldn't be matched to their files. What the making changed is said first, above where the numbers came from, and follows the picture on show when the student changes to the other one. One press, "Looks right", is the yes, and those lines go with it. They describe the graph as it was made, so they also go while a row stands changed by hand (`toldNow` in `lib/graph-recipe.ts`). A line about a number of the title goes once the student writes a title without that number, and comes back with it. A quote from the write-up is shown as the sentence its number is in, or as whole words with "…" where the piece the engine kept was cut (`wholeQuote` in `components/exhbt-editor/figures/graph/edit.ts`). The two pictures of a pair are named in one order whichever is on show, so the name a student presses is the one that is picked (`namedFirst` in the same file, `e2e/graph-pair-places.spec.ts`). Until then visitors get the project without the graph, and the publish step names it. A change to the numbers, the rows or the words asks again. A graph that loses its rows before the yes leaves a plain chart, and that waits for the same yes.
- A number the write-up gives, and the rows can't, is held to its own sentence. A file cut down to fit is the other gap: its counts and averages can only be checked against the highest and lowest rows kept.

## Two graphs from one plan

The graph that is shown and the one beside it are both pictures that Haiku called right and that show what the project found. They hold the same finding and are drawn under the same title. Where the title of the shown one was mended, the one beside it keeps the title it was looked at under, or goes if something was wrong with that: nobody has seen it under the new one. The student can swap them. The other is kept beside it in the working copy and never reaches a visitor. Where only one was right, there is only one.

## When there is no graph

*Changed on 25 and 27 December 2026.*

There is none when Haiku's first plan says that no number proves the finding, or when the second try comes to nothing as well and no picture is left for the last word. The project then keeps the chart its draft gave it, and the student is asked one question: "What did you find, in one sentence with its number?" It is always that question, and never Haiku's own words. It is kept with the AI's version of the project, once for each draft, and the graph's sheet in the editor asks it. A sentence with its numbers in, or a file, gives up to three small graphs to pick from. That part uses no AI. Code never makes up a finding.

When something broke on the way, such as a look that failed, nothing is said and the drafted chart stays.

## Tables of a few rows

A table where each row is a thing of its own, such as a wax, a room or a year, has four drawings: one dot a name, two dots a name, a line through every point, and named points. A wide table, with a column for each month or year, is turned round so that each thing is a line. The field is `small` in the recipe, and recipes kept before it still draw.

Here the rows are the numbers. The table under the graph lists them, and the plain chart shows them as bars or a line, not only the numbers in the title. A few that don't fit a plain chart, such as seven pairs, get the big numbers instead. Every one of these bars and lines can be protected. The names of the rows then go with the numbers, so Wexley and Stainby become "Town 1" and "Town 3". Dates, weeks and years stay. A load or a temperature along the bottom becomes its place in the order, and the axis says so. A label the person typed is left alone.

A small table's graph prints the name of each row. That can be a person's name, so the student has to see the graph before it goes live.

## How one is kept

- **Beside the plain chart.** A project's graph section has an optional `recipe` next to its `chart`. Code writes the chart from the recipe's own numbers (`lib/graph-twin.ts`), and it is what the word count, the number check, the classic editor, search and link pictures read. A copy of the site that can't read a recipe drops it and draws the chart. A field that an older copy doesn't know stays in the recipe when that copy saves it.
- **The server's check on every save** (`lib/graph-check.ts`). It checks the shape, the sizes and the text, works every number out again from the rows, and makes the plain chart and the small drawing itself. A graph in the form that says nothing changed is held to its rows too: where the groups plainly differ, or two measures go together, it is refused (`differs` in `lib/graphs/recheck.ts`, `e2e/graph-nothing.spec.ts`). Among more than two groups it is asked about the two its marked gap is between. A column of what each rate was divided by (`per`) is kept with the rows and shown nowhere (`e2e/graph-per.spec.ts`). A recipe that fails is taken out and its chart stays. The save itself goes through, so nobody loses other work. A recipe that hasn't changed isn't worked out again.
- **The browser asks the same question first.** Until 26 December 2026 the check read a proof more strictly than the engine did. A title's "10 seconds" stood on the write-up's "9.9 seconds" for one and not for the other, so the student got no graph and no word about it. Both now ask `bears` (`lib/graphs/backed.ts`). The browser also runs the check on each picture before anyone looks at it (`turnedAway` in `lib/graph-maker/steps.ts`), so a refusal leads to another picture or a second plan. A line on how much was measured that has a number nobody can show is left out, and the graph stays. On 27 December the 237 pictures that code draws from the plans of 183 known projects were put to the check. It turned one away wrongly, eight plates where one disc of forty was missing, and took a true line off five more. All six are mended. `e2e/graphs-server-agrees.spec.ts` holds the two together.
- **The person's own edit wins.** If someone changes the plain chart by hand, as they can in the classic editor, their chart is kept and the recipe goes. `twin` is a short mark of the chart the server wrote, which is how it can tell.
- **Up to 400 rows go in the project.** More go in one private file of the project's, in the `evidence` bucket, at most 128 KB, and only the server writes it. It has a record in `exhbt_files` like any upload, so it counts towards the plan's storage and is deleted with the project and the account. There was no migration. A rows file is never changed: new rows are a new file. The eight newest unused ones are kept so that an undo in the editor still finds its rows, and older ones are deleted. Teammates are never given one.
- **Columns nothing draws are left out** before the rows are kept.
- **Publishing** copies the recipe. Its rows file stays for as long as either copy of the project uses it. What the engine couldn't draw, and the sentences it quoted from the write-up, stay out of the public copy.
- **Protected numbers.** A graph whose numbers are protected keeps the chart alone. Saving takes its rows out of the working copy, and publishing takes them off the live page and deletes the file. A title that code or the AI wrote with a figure in it, or a row's name from a small table, gives way to what was measured, such as "Response time". The names of groups in a larger table stay, as they do on any protected chart. A title the person typed is left alone. To undo it later, the person has to add their files again.

## More than 400 rows on a page

The page holds the drawing and no rows. The touch script fetches the file the first time a reader touches the graph, through the same signed link the project's other published files have. The link works for an hour. If the fetch fails the drawing stays as it was, and the next touch asks again. If the server can't read the file, the plain chart stands in. The editor and the publish step draw the same graph from the same file, so neither speaks of a plain version of a long graph any more (`e2e/graph-long-drawn.spec.ts` for the words and what each look draws, `e2e/graph-long.spec.ts` for the editor's sheet and a visitor's page, `e2e/editor-graph-mended.spec.ts` for the publish step's drawing of a long graph that has names). A link opened before the numbers were protected stops working when the file is deleted.

## Drawings aren't kept

`components/graphs/drawn.ts` checks and draws a graph when a page asks for it. It keeps the result in memory while that server stays up, by recipe, rows and look.

All 24 sample graphs were measured on 23 Dec 2026, each in a fresh process, four times, on a machine with four times more work than it has processors. The first drawing took 4 to 300 ms of processor time. For the twelve that Haiku chose it was 4 to 138 ms, and three of them went over 100 ms, two of those every time. The same graph in another look took 1 to 70 ms for those twelve. A repeat took less than 1 ms.

The rule we set was to keep drawings if a public page would wait more than 100 ms. Three samples did here, and we still chose not to keep them:

- A drawing depends on the look, and a job page can have its own. It also depends on the engine's version, so a kept one goes out of date.
- In the project it would add 5 to 55 KB a graph to every read of that project, a list of projects included. In a file it would cost a download, which takes about as long as drawing.
- Most of the time is spent finding clear places for the words. One early exit in that step more than halved it for the slowest graph and changed no drawing. It went into the code after these times were taken.

Nobody has timed it on the live servers. If a page there waits more than 100 ms, keep the drawing of the exhbt's own look in a file beside the rows.

## How it is drawn

- Beside "What I found" a graph would be the size of a phone's, so on every look it takes the whole column.
- A long run of days with an average over each stretch stands on stems, one a day. Joined up, the line ran through the words.
- If the student's own test says the gap could be chance, that is in view under the graph.
- Three drawings, at 320, 520 and 680px. The stylesheet shows the one that fits. It keeps its height in a box a little narrower, so the script's own drawing can take its place without moving the page.
- Five layers, always in this order: ground, marks, groups, guides, finding. A graph can be drawn up to any of them and nothing moves between one and the next. There is a small size, 150 by 100, with no words.
- Seven mark shapes. Each look picks one for each shade. Today's looks all use the dot.
- The strong and soft marks are at least 3:1 apart, and 3:1 from the ground. Exhbt's own mint and jade are the one exception: mint is 2.03:1 on white, and the two are 2.79:1 apart. On paper, and for a reader who asks for more contrast, that look takes a darker pair that passes. `e2e/graphs-page.spec.ts` measures every look.
- A graph never shows more than 400 marks a set where thousands would overlap, and it says so. The largest sample has 4,986 rows, and its three drawings come to 52 KB before compression.
- On a project's page it stands where the plain chart would, in every look (`components/exhbt/project-dress.tsx`). A finding never has both. A project with no recipe, or with protected numbers, keeps its plain chart.
- On the person's page and a job link's page a card shows the small drawing kept in the recipe, under the finding (`components/graphs/SketchView.tsx`).
- **See the numbers** opens the table a screen reader already has: every mark first, then the marked numbers and what each one is. Its last line says which columns of which file the readings are, by the names on the graph.
- The readout and the handle are glass, by the recipe in decision 0043. The graph's stylesheet writes it out, because it goes where `app/globals.css` isn't, and `check:glass` holds it to the same rules: the blur, the solid ground before it and after it, and at least the strength of a bar.
- The script for touch and keys loads when a graph is near the screen. It is 92 KB zipped (24 Dec 2026), because it draws the graph again at the exact width. The graph is whole without it.

## What the tests showed

The fair test (24 December 2026, projects 81 to 92, never seen before): two graphs right, two rightly none, eight wanting a small mend, none wrong.

The sealed test (projects 93 to 104, never seen, two judges who had not built it): of ten graphs one was right, six wanted a small mend and three were wrong; two projects rightly got none. The three wrong ones:

- Tenths of a second cut off a list of rowing times. The reader dropped them from the spreadsheet's cells.
- A share of a measured amount drawn as a count, "1 of 1" for 1.02 of 1.32 J.
- A graph of two rows out of a longer story whose title and note said more than it showed.

All are mended, and each mend has a check. Of the 72 projects known before the sealed test, those mends changed four, each looked at.

The second look of 24 December, which read words and is no longer used, was tried on 711 lines of words with false ones planted. It caught 167 of 170 false lines and kept 510 of 512 true ones. Haiku ran it as a helper reading files and not through the app's own call.

A search for the readings behind the copied numbers found every reading in 5 of the fair twelve. On made-up files where the numbers belong to something else it was wrong 0 times in 4,902 on the newer layouts, 3 in 647 on the older ones, and 1 in 825 where times were two to nine seconds out.

All of these projects were made up for the tests. Two reviewers then tried to break it inside the app. They got through with a number copied from the wrong table, with a wrong unit, and with an unchecked graph that went live once its rows were lost. Those are mended, each with a check (`e2e/graphs-round5-sceptic.spec.ts`, `e2e/graphs-keeping.spec.ts`).

## The newer kinds

Some data needs a picture of its own: a map, a Gantt chart, a survival curve, a network. Each of those is a file in `lib/graphs/forms/` that says when it applies, which numbers it stands behind, how it is drawn, and what table lies under it.

- **Code offers, the AI chooses.** Code reads the files and lists up to eight pictures they could make, one line each, in a `<pictures>` block. The AI plans a plain graph in full and may name up to two codes from that list ("O2") beside it. It never sends the rows or a number for such a picture. The look then takes the better one. The server lets a line through only if it has the shape code writes (`lib/graph-wire.ts`).
- **The form vouches for its own numbers.** Every number in the words carries the key of a number the form works out from the rows. The server works it out again, and refuses the graph if it differs (`byItself` in `lib/graphs/recheck.ts`). Where the form finds the title untrue of its picture, the person is asked to look at the title.
- **The plain chart is the form's own table**: bars where it holds one number for each name, or a table of at most six rows. The rows and columns the title is about come first, then as much of the rest as leaves room in the page's 200 words (`lib/graph-twin.ts`).
- **An edit that is put back leaves the graph as it was.** Columns that name the same things, such as a network's people and its links, keep one list of names (`components/exhbt-editor/figures/graph/names.ts`). `e2e/graphs-own.ts` tries it on every form's own graphs.
- **An edit takes away the words it makes untrue.** A title that no longer holds gives way to one of the graph's own, and a line or a sentence with a number that has changed comes off the graph. The sheet says which, and they come back if the number does.
- **A value that can't be isn't taken**, such as a low end above its high end. The sentence for each is in `lib/graph-values.ts`. A row the graph leaves out says so in the rows grid.
- **A row that starts as a copy says so.** Where an empty row can't be drawn, a new one starts as a copy of the last and the sheet says it. If the row has the name the sheet gave it, such as "Row 5", its note stays until its numbers differ, and "Looks right" waits for that. It waits too while a graph's steps don't come to its last total, and the sheet asks which line needs putting right.
- **One yes still covers the graph.** A map of 33 boroughs is confirmed the way a cloud of 400 readings is: the person looks at it, opens the table behind it if they want each number, and says it is right.
- A server loads every form (`lib/graphs/forms/all.ts`). A browser fetches only the one it has to draw (`forms/one.ts`).

## The switch

`EXHBT_GRAPHS` (`lib/graphs-switch.ts`) is off unless it is `on`. It decides whether new drafts ask for one of these graphs. A project that already holds one draws it either way, and can go on being edited. With the switch off, no recipe can be saved into a project that has none.

## Not known yet

- What it does with real students' files.
- How the plan and the look at the pictures do through the app's own AI call, what they cost there and how long a student waits. Every test of them so far ran Haiku another way, and the site's tests use a stand-in. Whether the API accepts the three answers' shapes isn't known either: `npm run probe:ai` now sends them, and it is paid for, so it is run by hand.
- How it looks in Firefox, on a real phone and on real paper, and how it sounds in a screen reader.
- Graphs already inside a PDF aren't read.
