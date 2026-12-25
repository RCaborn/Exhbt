# Writing a form

## Changed since the shapes

No signature has changed. Four things behave differently:

- An offer now reaches the model. `offers.ts` lists them as `O1 <file>: <says>`, three a table and eight a project at most, and none for a table code made itself. The answer names one in `file.form`, and `graphOf` draws it.
- `fromCopied` is asked in the order of the list, before the plain rows are shown. The first graph that stands is taken.
- `keeps` also empties each measured column in turn, as a person can in the editor. Your `facts`, `own`, `speak` and `table` must live through a picture with no rows. If `draw` can't, the page says there is nothing to draw.
- `a.title` in `means(g, a)` is always the title standing on the graph, yours or theirs. A graph under a title of code's own has `origin: "code"`, and the student is asked what it shows.

## The short of it

A form is one file, `forms/<id>.ts`, that exports a `Form` (every field has a comment in `forms/types.ts`). It has an empty module already, a line in `forms/all.ts` (a server, and the tests) and one in `forms/one.ts` (a page fetches the one form it draws): replace the stub and touch no other shared file. `forms/ranges.ts` is a whole one in about 100 lines. Read it first.

The road a graph takes: `offers(table)` says what the table could be drawn as, and the model answers with the offer it wants and its words → `fromFile(offer, told, material)` takes the rows and calls `finish` → `finish` ties the title's numbers to your `facts`, asks your `means`, and swaps in your `own` title if theirs can't stand → `draw`, `tile`, `count`, `speak`, `table` and `press` are called on the finished graph. After a person edits a cell, `facts` runs again, the words change with it, and `means` is asked again.

## Rules

- **Names of columns are yours.** `take(t, { name: "Factor", est: "Odds ratio" }, rows)` gives the rows with columns called `name` and `est`, so a drawing asks `g.val("est")` (real numbers, null for a gap), `g.col("est")?.unit`, `g.name("est")` (its heading in words) and `word(g, "name", i)`. At most 14 columns and 6,000 rows. Never use `row`, `rows`, `scale` or `lead` as a column's name. Columns you work out come from `made(name, values, dp)` and `groups(name, words)`. Settings go in `set` and are read with `set(g, "line", 0)`.
- **Everything is worked out from `g`** each time: nothing is kept from `fromFile`, or an edit wouldn't reach it. Rows aren't thinned for you. If there are thousands, draw fine lines and say in `count` what one is.
- **`facts` first gives what a title would say first.** Keys stay the same after an edit (`est:Final year`, never `row 3`). `says` holds the words a title would use near that number, with the names of its row and group: `bind` chooses by them when two numbers agree. "Week 26" in a title is left alone when some `says` has "week 26" in it.
- **`offers` is strict.** `[]` unless the table surely fits. `says` is 14 words at most and tells what the picture shows. Look at headings before rows: it runs on every table there is.
- **`means` faults only what code is sure of**, by the M rules below. `ask` is the question that would put it right. **`own` must always pass `means`** and hold only numbers from `facts`, in 12 words, with no colon.
- **`count`** says what one mark is and what its place or length means. The short one has about ten words. A page has 40 words in view, title included, and five go to "How the data was read". The names of a list of 16 rows or fewer aren't counted (class `gx-nm`): all of them stay. When it runs over, `draw` is called again with `g.brief` set: shorten names then (`short(name)`).
- Draw in layers, back to front: `ground` (axes, grid), `marks`, `groups` (names), `guides`, `finding`. A story shows them one at a time, so the finding's row goes in `finding`.
- Shades: `soft` for what is measured, `strong` for the one or two the title names (`dark(g)` gives their rows), `quiet` for what is outside the comparison, `ink` for lines that aren't data. No colour, width or font is written out: classes do it, and the eight looks change them. No filled blocks.
- `s.phone` (under 480 px) is composed for itself: names over rows, fewer ticks. A tile has `s.w` by `s.tall`, no words, thicker marks.
- Set `s.h`. Call `answers` last, or nothing can be pressed.
- The browser loads your file: no new package, no regex `/s` flag, no `10n`. Import from `./kit`, `./types`, `../draw/*` (not `../draw/index` or `../draw/figure`), `../num`, `../alike`, `../table`. From `../means`, `../plan`, `../paper`, `../draw` take types alone.

## In the kit (`forms/kit.ts`)

| For | Call |
| --- | --- |
| Reading a table | `numbers(t)`, `namer(t)`, `headed(cols, /re/)`, `colOf(t, name)`, `kept(t)`, `has(col, i)`, `take`, `made`, `groups`, `namesOf` |
| Finishing | `finish(form, { t, data, names, set, notes, by }, told, m.wrote ?? m.text)` |
| Words | `say(v, dp, unit)`, `span(lo, hi, dp, unit)` for "2.4 to 8.2", `plainDp(values, dp)`, `plural`, `list`, `low`, `cap`, `doubts(title)`, `about(names, title)`, `titleOf(g)` |
| Scales | `ratioScale(lo, hi, x0, x1)` with 1 on it, `plainScale(lo, hi, x0, x1, { zero, n, unit })`, `dateTicks`; `footAxis`, `leftAxis` draw them with the measure's name |
| Marks | `fine(s, layer, shade, d, width)` for any number of thin lines in one path, `whisker`, `dots(…, open)`, `s.line(layer, d, "gx-run gx-s-soft")` |
| Words on the picture | `beside(s, layer, lines, x, y, anchor)` at a place you know is clear; `near(s, layer, text, point, box)` finds a clear place and draws the thin line back, and is false when there is none; `fitRows` breaks a name; `upright` and `level` draw a line that breaks for words, so call them after the words |
| Room | every word written holds its box in `s.room`; hold your own marks with `s.room.hold(box, "mark")` or `s.room.dot(x, y)` |
| Under the picture | `under(s, text)` in view, `under(s, text, true)` behind the press |
| Pressing | `answers(s, form, g, [{ x, y, k, shade }], first)`; `press(g, k)` says mark `k` |

A line of words is `{ text, weight: "b" | "r" | "f", size, tone: "muted" }`: `f` is the face for the finding's large number (25 px, 21 on a phone), and plain words are `s.tag` high. `y` in `s.write` is the top of the words, in `beside` their middle.

## What makes it ours

One point: the title states the finding and only what it names is dark. Every record is a mark, never a bar of an average. Cover the title and the picture still tells it. How sure we are stands in words beside its line ("the range it could be, 95% sure"). Numbers are printed at their marks, names stand beside them, and nothing is averaged away, made up, or left out without saying so.

The M rules `means` answers for: **M1** a line joins only one thing measured twice. **M2** a share shows its whole. **M3** nothing the files have is said to be missing. **M4** a number printed large is the title's. **M5** what the title names is on the picture by name. **M6** scales and keys say in words what was measured, with the unit. **M7** a picture of the sample is no finding. **M8** at most six names beside lines. **M9** a dated event that is picked out says what it did. **M10** a ratio has its line at 1. **M11** one sentence says what longer, higher or further right means, and the finding compares exactly that.

## Trying it

```ts
// test/form-<id>.mts
import { drawn, keeps, material } from "./forms-kit"; import { is, end } from "./ok";
const m = await material("walks.csv", [["site", "low"], ["Elm", 3]], "# Walks\n\nThe write-up, with its numbers.");
const g = drawn("<id>", m, { title: "…", strong: ["Elm"] }); keeps("walks", g); end();
```

`keeps` tries three widths, eight looks, tiles, words, numbers, an edit, the hidden table, the spoken line, the small drawing, presses and arrow keys. Run it from this folder with `/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx test/form-<id>.mts`. `edited(g, { part, row, to })` then `recounted(…)` from `../recount` shows what an edit does.

From end to end, with a real project and an answer that names an offer: `run8.mts` in `/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/run` (its first lines say how), and `ask8.mts` beside it prints what each project is offered. `test/offers.mts` shows the same road in a test.

Types: from `/home/user/Exhbt/.claude/worktrees/rel-e`, `node_modules/.bin/tsc --noEmit -p /tmp/claude-0/s/707838359436/scratchpad/night/graphs/tsconfig.<this folder>.json`.

Pictures, laptop, phone, tile and dark: `import { pictures } from "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/run/page8.mts"; await pictures("<this folder>", { "try-1": g }, "<out folder>")`. Read the PNGs. Don't commit them.
