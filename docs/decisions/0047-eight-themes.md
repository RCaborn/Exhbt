Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". Rory chose these from drawings on 22 Dec. Which plan opens which look has Rory's yes (23 Dec); Alex hasn't been asked yet.
Date: 22 Dec 2026
Amends: 0018 (the eight looks become "Earlier looks", and the order of the list no longer decides who has what) and 0034 (its rule against glass, blur and glow on a person's own page, for the eight new themes only).

# Eight new themes, behind a switch

Rory, 22 Dec 2026, on the looks people can choose: "maybe allowing the theme options to follow through onto all of these projects is essential", and if that meant refining the set, to do so. Of the first six drawn: "THIS IS MEGA", then "Maybe add 2 more themes!". Of all eight: "All with circular profile pics".

| Theme | Stored as | Opens at |
|---|---|---|
| Exhbt | `exhbt2` | Free |
| Plate, Field, Drawing | `plate`, `field`, `drawing` | Premium |
| Night, Ledger, Logbook, Gallery | `night2`, `ledger2`, `logbook`, `gallery` | Max |

Each has one colour. Three share a name with an earlier look, so their ids end in 2 and a stored `night` still means the earlier Night.

## Who gets which

- Every look, new or earlier, says the plan it opens at (`plan` in `lib/portfolio-themes.ts`). Before, its place in the list decided, so moving a line changed what people paid for. A test turns both lists round and checks that nobody's looks change.
- Nobody's page moves. An empty stored value is still today's Exhbt, and the eighteen earlier choices draw exactly as they did.
- An account from before the start day keeps the earlier looks its plan has, under "Earlier looks" below the new eight, and an upgrade later opens that plan's earlier looks too. A new account is offered the new eight only.
- A new account's page is stored as `exhbt2` when the person takes their address or starts their first project. The app's own code writes it. There is no default in the database, and looking at a page stores nothing.
- After a drop in plan, a page on a new theme shows the new Exhbt and a page on an earlier look shows today's. The stored choice stays, and comes back with the plan.

## The switch

`EXHBT_THEMES` is a runtime variable, like `EXHBT_PORTFOLIO` (decision 0031). `on` is on, and anything else is off. On live it is `on`, from `vars` in `wrangler.jsonc`. The rule is in `lib/themes-switch.ts`, beside `THEMES_FROM`, the day they started: 24 Dec 2026. An account made on or after it is a new one, and is offered the new eight only.

Off, everything is as it was, and the server refuses to save a new theme. A page that has one stored still draws it, so switching off never breaks a page. On, the plan list drops "in every colour", because the new themes come in one each.

With the switch off, someone who already has a new theme can still pick an earlier look. The Look menu says beforehand that they can't come back to theirs, and Undo doesn't offer it, so their next save is never refused.

`/universities` prints that plan list, so it is now drawn on each visit instead of when the site is built. That is a cost of a switch that works without a release, and it goes when the switch does.

In development, `/dev/themes?set=on` turns it on for one browser with every account an existing one, and `&from=2020-01-01` makes every account a new one.

## The rule of 0034 this changes

0034 says "No gloss, glass, blur or glow", and leaves people's pages to their look. On a page in one of the eight new themes, glass is allowed on what floats over the work (a graph's read-out, a dock) and a graph's finding may have a soft glow. Every theme gives a solid colour to use where glass can't be drawn or isn't wanted. The earlier looks and the site's own pages keep 0034 as it is.

## Contrast

`e2e/themes-new.spec.ts` checks each theme on screen and on paper: every pair the earlier looks answer for, then marks, notes, lines, axes, the focus ring, and words on glass over each colour that can lie behind it.

One mark is let off, by name. The many in Exhbt's graphs are the brand's `#3dcc9f`, which is 2.03 to 1 on white where the guideline is 3. A darker green met it, and hid the finding in the crowd. So the finding is larger and darker than the many, its value is printed in ink, and the numbers are to be open to everyone as a table. A reader who asks for more contrast gets `#179274` and ink, and so does paper. Those pass with nobody let off. In a reader's own contrast theme the marks, lines and axes are in that reader's colours, whatever the look (`e2e/contrast.spec.ts`).

## Where the values come from

`docs/design/new-themes/themes.json` is the approved design. `npx tsx scripts/new-themes.ts` writes `lib/portfolio-themes-new.ts` from it, and a test fails if the two differ. What was settled after the design was drawn is in the script, in `SETTLED`. Gallery's wall is Tomato. Mint, Sky and Concrete are in the script too, and changing it is one word, `GALLERY_PAINT`.

A theme sets more than an earlier look does: its marks, lines, axes, notes, glass, focus ring, tiles and sizes of type. `lib/theme-vars.ts` names each one and says what it is for. `lib/graph-vars.ts` hands them to the graph engine under the engine's own names.

## Choosing one

- With the switch on, the editor's Look menu, the step builder and Home's picture offer the eight as small pictures of their own marks (`components/portfolio/ThemeSwatch.tsx`).
- A press puts a theme on the page for its owner alone. Nothing is saved until they press "Use Plate", and Undo puts the old one back. That goes for an earlier look too, so both groups work one way. With the switch off, a press on a look saves it at once, as before.
- A theme from a higher plan can be tried. It names its plan and has no "Use".
- `/lab/design/themes` has the eight on a home page, a project and a job link, along a glass dock. A press moves everything from its old place to its new one in 0.68 seconds, and what is being read stays put. With reduced motion it changes at once.

## The small things that wear a theme

A job link's page is laid out from the home page's tiles (`components/portfolio/themes/ThemedJob.tsx`). The link card is drawn in the theme's colours, face and ring (`lib/og/themed-card.tsx`), and its faces load only for that. The tab icon is the round picture, small (`lib/tab-icon.ts`). An earlier look keeps the page, card and icon it had.

## A person's home page

`PortfolioHome` hands over to `components/portfolio/themes/ThemedHome.tsx` when a theme has `parts`, with the same props and the same editor's slots. The public page, the editor and the step builder all draw it, and the earlier looks keep the code they had. It has no hooks, so on a visitor's page it runs on the server and sends no script. Its stylesheet goes on the page only when the theme is new.

- **The tiles.** `lib/portfolio-tiles.ts` decides where every project goes: columns, rows, which side the words are on and the room for the graph. It reads the theme's own data, and a row the last tiles don't fill is shared between them. When people can shape their own tiles, what they chose goes in as `chosen` and nothing else changes.
- **The name.** `lib/name-fit.ts` sizes it before the page is sent, from the widths of the heading face's letters (`lib/name-widths.ts`), so it keeps its size and its lines once the face has loaded. A word too long for a line is broken between two syllables, and a very long name takes three lines, so on a phone it is never under 22px. Gallery keeps every word whole, so a single word of 35 letters prints at 18px or more there. Gallery tries every way of breaking a name into one, two or three lines and keeps the one that prints largest. Run `scripts/name-widths.mjs` again if a heading face changes.
- **The number.** Drawing, Ledger and Logbook print a project's number apart from its title, and Gallery does when the title has none. `lib/figures.ts` finds it in the person's own summary, or takes the change their graph already prints, or the value of the bar they picked out. With none of these, no number shows, and a graph shown as an index gives none. The other four themes pick the number out where the summary says it.
- **While editing,** the best piece has a row to itself, so it can be picked up. In Exhbt, Drawing and Logbook a visitor sees it share a row.

## A project's own page

The page keeps its parts and their order. A new theme adds a stylesheet (`components/exhbt/project-sheet.ts`) and draws the graphs in its own marks and axis (`components/charts/themed/`). Both reach the page through one optional `dress` on `ProjectView`. An earlier look passes none, so its markup and its graphs are the ones it had.

Three things differ from decision 0022, in the new themes only, because the drawings Rory chose have them:

- The project's number leads, in the theme's own dress, with the person's summary beside it. 0022 took the headline figure off the page. This one is found the way the home page finds it. When it comes off their graph, the graph's own words stand beside it and say what it counts. A project without a number opens as before. Paper leaves it out, so that a full project keeps to one sheet.
- What was found and its graph sit one above the other, so the graph has the whole column.
- On a phone the page opens with the project. The person, the source and the skills come after the work.

On paper every theme prints dark on white. A line that a shadow draws on screen is a border on paper, because a PDF drops or clips the shadow. A full project prints on one sheet of A4 in all eight, which `e2e/themes-project-pages.spec.ts` checks. A home page prints its projects two to a row after the first (`components/portfolio/themes/home-paper.ts`), and Ledger keeps one to a row. Eight projects take three sheets, or four in Gallery.

When the graph engine arrives it reads the names in `lib/graph-vars.ts`, and the drawings in `components/charts/themed/` can go. Until then these graphs are plainer than the ones in the drawings Rory chose, which have thousands of marks. `/lab/design/themes` says so.

## What a page downloads

Two faces are new to the site, Instrument Serif and Mona Sans, and Plate has a true italic of Newsreader (`components/portfolio/fonts/`, with its licence). A browser fetches a face only when words on the page use it. On 23 Dec 2026 the home page fetched, in fonts:

| Theme | Fonts, in KB |
|---|---|
| Exhbt | 149 |
| Field | 164 |
| Night | 164 |
| Ledger | 165 |
| Logbook | 206 |
| Gallery | 223 |
| Drawing | 288 |
| Plate | 321 |

Plate's figure has its italic in it, and Drawing's has the code face of its labels. For comparison, the earlier Classic professional fetches 281. The eight earlier looks fetch the same faces as before, and a visitor's page carries none of the new themes' data in its script. A home page in a new theme has its stylesheet written into it, 9 to 13 KB, or about 3 KB compressed. Every page's stylesheet names the new faces, which adds under half a kilobyte once compressed.

The themes' data and their layouts stay out of what everyone downloads. The server hands the browser the themes a person may use (`lib/every-theme.ts` is for the server alone), and the layouts load when a page wears a new theme (`components/portfolio/themes/pages-lazy.tsx`). With the switch off the editor's own code is 3.7 KB larger than before, compressed, the step builder's 3.4 KB and Home's picture 2.3 KB. `e2e/themes-weight.spec.ts` fails if any of the eight gets in.

Two things to know. A name in a script the heading face doesn't have, such as Arabic or Chinese, is in the phone's or computer's own face. And a page moves a little as its faces arrive. Google scores that movement and asks for under 0.1. Ledger, Field and Gallery score about 0.06, and Classic professional 0.017.

## Not done here

The database's default and the pictures of looks on the public site have not changed.
