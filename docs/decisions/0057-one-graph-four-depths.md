Status: built, behind the graphs' own switch (`EXHBT_GRAPHS`). The founders can turn it on for themselves at `/admin/try`.
Date: 25 December 2026
Adds to: 0046 (a graph drawn from the person's own rows) and 0053 (a project's steps run into its graph).

# A graph says more when a reader asks

A graph has four depths. An employer who presses nothing gets the first two, and they have to be enough.

1. **See it.** The title says the finding, and only the marks behind it are dark.
2. **Trust it.** Every mark is a real record. A press on one reads it.
3. **How it was done.** A press draws the finished graph again a stage at a time, with one line of words for each stage.
4. **Could it be luck?** A press deals the labels out again a thousand times and shows how often chance alone came out as big.

The last two are quiet buttons under the graph, beside "See the numbers". They stand under a graph at its full size: on a project's page and at the end of a story. A tile, a step's small picture, a link picture and paper have neither, and nor does a page with its scripts off.

## Nothing plays by itself

Something moves only because a person asked for it (0035). A page opens with its graph finished, and most readers will never press anything, so the still picture carries the whole finding. Once "How it was done" is pressed the stages go on by themselves, at 200 words a minute and never under 1.6 seconds each. A press on Back, Next, a mark or the graph stops them. Marks may come in over half a second. Words and numbers change at once. With less motion asked for, nothing goes on by itself and the marks are simply there. The graph and everything under it stay where they are throughout.

## The student says yes before readers can ask about luck

Dealing the labels out again is only fair if every row stands by itself. Ten readings from one plant aren't ten plants, and a file often doesn't say which it is. The student knows. So the sheet of a graph shows them the pile and the sentence, says what would make it wrong, and asks them to tick "None of those is true here". Until they do, readers have no button and the page they are sent has nothing of the question in it.

- No code ever gives that yes. An edit of the rows can take it away, and the student is told.
- Where 1 in 20 deals or more came out as big, readers aren't offered the question. The sheet says why and has nothing to tick.
- It never holds up publishing.
- "How it was done" has no switch. Its words are code's own, made from the recipe, and the student sees the same button in "See as a visitor".

It never says a finding is proved, only how often luck does as well.

## Where it lives

- The words and the deals are the engine's: `lib/graphs/stages.ts`, `lib/graphs/luck-says.ts`, `lib/graphs/luck.ts`. No AI writes any of them.
- `components/graphs/depths.ts` works them out on the server and sends them as text. `withoutOwn` in `lib/graph-recipe.ts` takes the question out of a public page that may not have it.
- `components/graphs/depths-press.ts` is what the buttons do. It comes with the first press, at 6 KB zipped or less. Before a press a page with a graph carries about a tenth of a kilobyte more script.
- The browser makes the deals from the rows it already has, with the server's own seed, so its dots and the server's sentence agree. `e2e/graphs-depths-rules.spec.ts` checks that for every graph kept for the tests.
- The student's part of the sheet is `components/exhbt-editor/figures/graph/LuckPart.tsx`.
