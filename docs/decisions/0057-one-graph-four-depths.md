Status: built, behind the graphs' own switch (`EXHBT_GRAPHS`). The founders can turn it on for themselves at `/admin/try`.
Date: 25 December 2026
Adds to: 0046 (a graph drawn from the person's own rows) and 0053 (a project's steps run into its graph).

# A graph says more when a reader asks

A graph has four depths. An employer who presses nothing gets the first two, and they have to be enough.

1. **See it.** The title says the finding, and only the marks behind it are dark.
2. **Trust it.** Every mark is a real record. A press on one reads it.
3. **How it was done.** A press draws the finished graph again a stage at a time, with one line of words for each stage.
4. **Could it be luck?** A press shuffles the rows a thousand times and shows how often luck alone came out as big.

The last two are quiet buttons under the graph, beside "See the numbers". They stand under a graph at its full size: on a project's page and at the end of a story. A tile, a step's small picture, a link picture and paper have neither, and nor does a page with its scripts off.

## Nothing plays by itself

Something moves only because a person asked for it (0035). A page opens with its graph finished, and most readers will never press anything, so the still picture carries the whole finding. Once "How it was done" is pressed the stages go on by themselves, at 200 words a minute and never under 1.6 seconds each. A press on Back, Next, a mark or the graph stops them. Marks may come in over half a second. Words and numbers change at once. It waits while the graph is out of sight. The focus stays on the button it is on: at the last stage Next is still there and does nothing. With less motion asked for, nothing goes on by itself and the marks are simply there. The graph and everything under it stay where they are throughout.

"Could it be luck?" opens under its button. On a phone that can be past the foot of the window, so the page moves as far as shows it and no further. The button then says "Hide the pile".

## The answer comes in words

An employer may know no statistics, and "42 of 1,000" doesn't tell them which way that points. So the last line starts with the answer: "Luck alone rarely does this", or "hardly ever" when it never happened in a thousand. Then the count. The engine's word for one shuffle is a deal, which reads as a business deal, so on a page it is a try. What a dot is stands over the pile. A slope is given in the same step as on the graph: "2.5 points for every 10% more", and not 0.25 for each 1%.

## The student says yes before readers can ask about luck

Shuffling the rows is only fair if every row stands by itself. Ten readings from one plant aren't ten plants, and a file often doesn't say which it is. The student knows. So the sheet of a graph gives them two or three plain statements and one box, "All of these are true": each row is separate from the rest, the numbers for both groups were collected in the same way and over the same time, and they chose to compare these two before they saw the numbers. The statements stand above the pile, so that the question is met before the answer a yes would show off. Until the box is ticked, readers have no button and the page they are sent has nothing of the question in it.

- No code ever gives that yes. The yes is about the rows as they stood: a row more or less takes it away and the student is told, while another title or another number in a row doesn't.
- A title that stops claiming the gap switches the question off. When a title claims it again the box is offered again, and only a press ticks it.
- Where 1 in 20 tries or more came out as big, readers aren't offered the question. The sheet says why and has nothing to tick.
- It never holds up publishing.
- "How it was done" has no switch. Its words are code's own, made from the recipe, and the student sees the same button in "See as a visitor".

It never says a finding is proved, only how often luck does as well.

## Where it lives

- The words and the thousand tries are the engine's: `lib/graphs/stages.ts`, `lib/graphs/luck-says.ts`, `lib/graphs/luck.ts`. `components/graphs/luck-words.ts` puts the answer first and holds the statements for the student. The engine says "try" and "shuffle" itself now, so the site no longer rewords it (`e2e/graph-luck-plain.spec.ts`). No AI writes any of them.
- `components/graphs/depths.ts` works them out on the server and sends them as text. `withoutOwn` in `lib/graph-recipe.ts` takes the question out of a public page that may not have it.
- `components/graphs/depths-press.ts` is what the buttons do. It comes with the first press, at 6 KB zipped or less. Before a press a page with a graph carries about a fifth of a kilobyte more script.
- The browser makes the tries from the rows it already has, with the server's own seed, so its dots and the server's sentence agree. `e2e/graphs-depths-rules.spec.ts` checks that for every graph kept for the tests.
- The student's part of the sheet is `components/exhbt-editor/figures/graph/LuckPart.tsx`.
