Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". Rory approved it from pressable drawings on 23 Dec ("Full approval").
Date: 24 Dec 2026
Amends: 0022 and 0027 (the steps, the findings and the first graph of a project saved as a story are drawn as one piece, and the facts follow them on a phone) and 0029 (what a draft is asked for).

# A project tells its story

Rory: "The projects need to tell the story", "the flow chart... should still be somewhat focal", and "remember story telling while being word count concious".

A project can be saved as a story. Its steps stand on one line. The line bends where the work turned, runs into the graph and meets the graph's own line there. An employer reads what was done and what was found in one look, and presses a step for the rest.

## What a project holds

All of these are optional, on the doc in `lib/exhbt/blocks.ts`:

| Field | What it is |
|---|---|
| `story` | the page is drawn as a story |
| `result`, `line` | what was found, in a few words, and one line about the work. A tile prints them (0050) |
| a step's `said` | a sentence that opens under the step |
| a step's `turn`, `turnSaid` | where the work turned, and what happened |

Each has a limit on its letters (`LIMITS.story`, `LIMITS.tile`). They count towards the page's 200 words, opened or not. A project without `story` keeps the page it had, even if it holds the others.

## What shows and what opens

- `lib/exhbt/story.ts` decides. Before a press a sample project shows 48 to 76 words, where the same project shows 76 to 153 today. Nothing stored is cut. What isn't in view opens at a press, is already printed by the graph, or both.
- A step leads with its detail only when the detail has a number and says what it counts ("88 days of takings"). Otherwise its name leads.
- `components/exhbt/StoryLine.tsx` draws the line everywhere: the project page, a Full tile and a page for a job. It has no script and measures nothing, so the server sends it finished.
- On a phone the facts and the checks come after the story. A laptop keeps its side column.
- On paper everything is open, on one sheet of A4, in the graph's own column. How the data was read is left off the sheet.

## Where the line meets the graph

`components/graphs/meets.ts` reads the meeting point off the finished drawing, so the line can't say anything the graph doesn't.

- **Levels over time:** the level that starts furthest left, at the graph's edge. Every level takes the line's colour. The line used to go straight to the marked level, so it crossed June at July's height.
- **Dates:** the line of time, to its end.
- **People drawn as circles:** the row that was found, to the last person counted.
- **Anything else:** no meeting point. The line stops at what was found.

The levels have no names printed on them. The rows only hold their dates, and the axis below has those already.

## The AI copies and never writes

With the switch on, a draft is asked for the story too. Every sentence, the turn, the result and the line have to be found word for word in the person's own file (`lib/exhbt/said.ts`), or they are dropped and left for the person to type.

Finding the words isn't enough. "Halved the queue" is in "It never halved the queue". So a run of words is refused when what was left out would change it: a "not", an "almost", the rest of a figure, somebody else as the one who did it, or a second half that takes some of it back. A result that is lost gets typed. One kept wrongly would be a claim the person never made.

## Writing one

Both editors have the fields. The new editor has a switch over the steps, Boxes or Story, and going back to boxes loses nothing. A project already saved as a story is edited as one whatever the switch says.

## The switch

`EXHBT_STORY` is a runtime variable. `on` is on, and anything else is off (`lib/story-switch.ts`). On live it is `on`, from `vars` in `wrangler.jsonc`. It decides what a new draft is asked for and what the editors offer. It never decides whether a stored story is shown, so turning it off breaks nobody's page. An admin can turn it on for themselves (0054).

## Left as it was

- The gallery, event and research layouts stop the line at what was found and show today's chart.
- A project with no graph from the engine (0046) stops there too.
- The earlier looks draw stories as well, in their own colours.

Not tried yet: Safari itself, Firefox, a real phone, a printer, a screen reader, a real database and the real AI.
