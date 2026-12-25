Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". Rory approved it from pressable drawings on 23 Dec ("Full approval").
Date: 24 Dec 2026
Amends: 0022 and 0027 (the steps, the findings and the first graph of a project saved as a story are drawn as one piece, and the facts follow them on a phone) and 0029 (what a draft is asked for).

# A project tells its story

Rory: "The projects need to tell the story", "the flow chart... should still be somewhat focal", and "remember story telling while being word count concious".

A project can be saved as a story. Its steps stand on one line. The line bends where the work turned, runs into the graph and meets the graph's own line there. An employer reads what was done and what was found in one look.

## What a project holds

All of these are optional, on the doc in `lib/exhbt/blocks.ts`:

| Field | What it is |
|---|---|
| `story` | the page is drawn as a story |
| `result`, `line` | what was found, in a few words, and one line about the work. The person types them and a tile prints them (0050). A draft isn't asked for them |
| a step's `said` | a sentence that opens under the step |
| a step's `turn`, `turnSaid` | where the work turned, and what happened |

Each has a limit on its letters (`LIMITS.story`, `LIMITS.tile`). They count towards the page's 200 words, opened or not. A step of a story may take 10 words, since it has a line to itself and no box to fit. A draft is still asked for 8. A project without `story` keeps the page it had, even if it holds the others.

## What shows and what opens

On 25 Dec 2026, 12 of 12 blind judges (nine students, three employers) liked a free chatbot's page better than ours, because its evidence could be read without pressing anything. So nothing that is evidence waits for a press now. The rules below are from that day.

- `lib/exhbt/story.ts` decides. The whole line under the title, every step's detail, the sentence behind a turning point, the other findings, the conclusion, what comes next and the skills are all in view. Two things open at a press: a person's own sentence behind a step, and how the graph was read.
- About 130 words in view is right and more than 160 is too many, without the graph's own labels, the person and the facts. `e2e/story-page.spec.ts` holds it at 160.
- A step leads with its own name, so a stranger learns what was done before how much of it. A detail the graph's axis prints is left out.
- A turning point is the size of a step, with its sentence under it. The bend in the line marks it. A sentence that only says the turn over again is left out.
- Each part after the graph says what it is, in the same quiet label the look gives "What it is" and "Where and when". The words are the layout's own (`FORMAT_COPY`), and a name the person typed takes their place. A first conclusion stands here too, where it used to be a section further down.
- The dotted line under what was found ends at an open circle beside what the person would do next.
- `components/exhbt/StoryLine.tsx` draws the line everywhere: the project page, a Full tile and a page for a job. It has no script and measures nothing, so the server sends it finished.
- On a phone the facts and the checks come after the story. A laptop keeps its side column.
- On paper everything is open, on one sheet of A4, in the graph's own column. How the data was read is left off the sheet.
- In the eight new looks the ticks say "Kofi confirmed every number, 25 Dec 2026" and, when there is one, "Source attached". A page with no number on it says "Confirmed by Kofi" and the day. What we check ourselves is a link under them, "What Exhbt checks". We first said it as a tick, "Exhbt checked none was missed", and all nine made-up students and the employers who read it took it for something it wasn't. The earlier looks keep "Confirmed by Kofi" and "Checked by exhbt, 25 Dec 2026", since those pages are other people's already.

## Where the line meets the graph

`components/graphs/meets.ts` reads the meeting point off the finished drawing, so the line can't say anything the graph doesn't.

- **Levels over time:** the level that starts furthest left, at the graph's edge. Every level takes the line's colour. The line used to go straight to the marked level, so it crossed June at July's height.
- **Dates:** the line of time, to its end.
- **People drawn as circles:** the row that was found, to the last person counted.
- **Anything else:** no meeting point. The line stops at what was found.

The levels have no names printed on them. The rows only hold their dates, and the axis below has those already.

## The AI copies and never writes

With the switch on, a draft is asked for the story too. Every sentence and the turn have to be found word for word in the person's own file (`lib/exhbt/said.ts`), or they are dropped and left for the person to type.

Finding the words isn't enough. "Halved the queue" is in "It never halved the queue". So a run of words is refused when what was left out would change it: a "not", an "almost", the rest of a figure, somebody else as the one who did it, or a second half that takes some of it back. A sentence that is lost can be typed. One kept wrongly would be a claim the person never made.

## Writing one

Both editors have the fields. The new editor has a switch over the steps, Boxes or Story, and going back to boxes loses nothing. A project already saved as a story is edited as one whatever the switch says.

## The switch

`EXHBT_STORY` is a runtime variable. `on` is on, and anything else is off (`lib/story-switch.ts`). On live it is `on`, from `vars` in `wrangler.jsonc`. It decides what a new draft is asked for and what the editors offer. It never decides whether a stored story is shown, so turning it off breaks nobody's page. An admin can turn it on for themselves (0054).

## Left as it was

- The gallery and event layouts stop the line at what was found and show today's chart. Research did too, until eight of nine drafts from real-sized reports came out as research, with their graph below the skills.
- A project with no graph from the engine (0046) stops there too.
- The earlier looks draw stories as well, in their own colours, and a change to how a story is told reaches them too. Everything else on a page in an earlier look stays as it was, down to how a number is printed ("3.58m", where a new look prints "3.58 m").

Not tried yet: Safari itself, Firefox, a real phone, a printer, a screen reader, a real database and the real AI.
