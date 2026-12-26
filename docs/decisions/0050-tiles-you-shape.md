Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". Rory approved it from pressable drawings on 23 Dec ("Full approval").
Date: 24 Dec 2026
Amends: 0031 (tiles in the exhbt editor can be sized, and dragged by any part) and 0047 (what its tiles do once a person has shaped them).

# Tiles you shape

A person's projects stand on their page as a wall of tiles, each at the size they gave it.

| Size | What it tells |
|---|---|
| Small | one number, or the title |
| Medium | what was found, beside the graph's shape, a picture, a quote or a number |
| Large | what was found and what the work was, over a graph with both scales, which a hand can read |
| Full | the same words, the steps, and the graph they run into (0053) |

A project with nothing but words stops at Medium, unless its story has two steps or more.

What was found heads a tile: the result the person typed, else what their story found, else the project's title. The line they typed stands under it, or the title. A quote stands by itself only where the project tells no finding, or where the person picks it. A large figure is one they typed. We print none that we worked out: "+29%" oversold a result whose own student said it could be chance.

## The rules

- **The order is the person's.** `lib/tiles/lay.ts` finds places that fill every row for the sizes they chose, on a laptop and on a phone. A tile that makes room changes its shape and never its size.
- **No word is cut.** `lib/tiles/fit.ts` sets the type from the letters, the tile's size and its shape. A long word is set smaller, and one with no spaces (a file's name, a web address, a Chinese title) breaks inside its tile.
- **Every word is the person's own.** `lib/tiles/tile.ts` reads them from the published project. A sentence the AI wrote about why a project fits is never printed.
- **Medium graphs have no words** but one kind. People drawn as circles keep the names of their rows, because nothing else says which row is which.
- **A small table keeps every value and name** on Large and Full, the finding's among them, since a gap would fall on the row that matters most. Its rows close up to the tile's height before its words get smaller. Other graphs leave the finding to the tile's heading.
- **The server draws it all**, at the size and shape it is shown, for four widths of wall. A visitor is sent the graph's code only when a hand touches a graph.
- **Nothing moves as the letters arrive.** Drawing and Gallery set their words in a narrow face, so a narrowed Arial holds the place until it comes.

- **A Full tile is as tall as what is in it.** It has a row of its own, so nothing beside it needs a set height, and no strip is left empty under it. A graph starts level with the heading.
- **A Large or Full tile says where a press leads**: "Read the project", under everything else in it. The heading is still the tile's one link, so a screen reader doesn't hear this line.

A project with no graph from the engine shows today's chart. On a Full tile that chart is drawn larger, by how many rows it has. With one row or two it is no taller than the heading, so the steps run under both.

On a Medium tile today's chart is its shape too (`components/charts/themed/SmallChart.tsx`, 25 December 2026). It keeps the names of its series, the two ends of a line, and the name and value of every row where there are three or fewer, or else of the row its finding names. The whole chart stood there before. It had 200 pixels beside the tile's words, so its values stood against the wrong points, and the tile grew to twice the height of its row and left a gap under its neighbour. A table and a set of numbers have no shape, so they are shown whole. A line graph keeps to 190 pixels however tall its tile is, because a stretched one makes a small fall look steep. In Gallery today's chart hangs on a white mount, as every other graph does there: on the red wall its lighter lines could hardly be seen.

Words alone are set no larger than the person's name above them. On 25 Dec eight of nine made-up students named the empty strip under a Full tile, and one called a finding set across the whole card "a boast".

## The top of the page

Over a wall, the page's first tile is what a visitor came for. So the count of projects and the button to the work are gone, and "Get in touch" is the page's one button. On a laptop a short bio stands beside the name in the five themes that leave that side free (`SIDE` in `components/portfolio/tiles/wall-css.ts`). In Exhbt the first tile starts 292 px down the page. It was 527.

The line under the name starts with what they study, from the line under About me with the latest year: "Computer science, finishing 2029" (`lib/study-said.ts`). A year gone by is printed as typed, and so is this one from July. When that line is all About me holds, a visitor gets neither the section nor its link. In the editor the section stays, because that is where the line is typed. All eight new themes do this, hung or not, and so does a page for a job.

## Where it is kept

`hang` in `profiles.portfolio_layout`: a size and a view for each project (`lib/tiles/hang.ts`). The order stays where it was. A page with no `hang` is drawn as it was before tiles, and so is a page in one of the earlier looks.

A page is hung for the first time by something its owner presses: a new theme, "Change size", or making their first project, which is hung Full (`lib/tiles/first-hang.ts`). After that nothing changes a size but its owner.

## Shaping it

Press a tile and its tools come up: size, what it shows, earlier, later, More. Drag it, or pull its corner. A finger drags by the handle and scrolls everywhere else. Every one of these has a button and a key. One drag is one change and one Undo. "Rehang" deals other sizes for every project, and Undo puts the old ones back.

The editor draws a tile's graph for the width of wall on the page and leaves out the other three, so a new size waits for one drawing. The public page still has all four, because the server can't know the width.

## On paper

Four projects print on one sheet of A4 in all eight themes. The links at the foot are left off, since paper can't open them.

## The switch

`EXHBT_TILES` is a runtime variable. `on` is on, and anything else is off (`lib/tiles-switch.ts`). On live it is `on`, from `vars` in `wrangler.jsonc`. It carries the pages for a job too (0049). It decides what is offered and never what is shown. Tiles need one of the eight new themes, so for a new account `EXHBT_THEMES` has to be on as well. An admin can turn either on for themselves (0054).

Not tried yet: Safari itself, Firefox, a real phone, a printer, a screen reader and a real database.
