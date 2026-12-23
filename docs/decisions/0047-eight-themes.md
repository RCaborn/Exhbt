Status: built, and switched off. Rory chose these from drawings on 22 Dec 2026. Switching them on, and the day new accounts start on them, wait for Rory and Alex.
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

`EXHBT_THEMES` is a runtime variable, like `EXHBT_PORTFOLIO` (decision 0031). `on` is on, and anything else is off. The rule is in `lib/themes-switch.ts`, beside `THEMES_FROM`, the start day. That is empty until the founders pick it, and while it is empty every account counts as an existing one.

Off, everything is as it was, and the server refuses to save a new theme. A page that has one stored still draws it, so switching off never breaks a page. On, the plan list drops "in every colour", because the new themes come in one each.

In development, `/dev/themes?set=on` turns it on for one browser, and `&from=2020-01-01` makes every account a new one.

## The rule of 0034 this changes

0034 says "No gloss, glass, blur or glow", and leaves people's pages to their look. On a page in one of the eight new themes, glass is allowed on what floats over the work (a graph's read-out, a dock) and a graph's finding may have a soft glow. Every theme gives a solid colour to use where glass can't be drawn or isn't wanted. The earlier looks and the site's own pages keep 0034 as it is.

## Contrast

`e2e/themes-new.spec.ts` checks each theme on screen and on paper: every pair the earlier looks answer for, then marks, notes, lines, axes, the focus ring, and words on glass over each colour that can lie behind it.

One mark is let off, by name. The many in Exhbt's graphs are the brand's `#3dcc9f`, which is 2.03 to 1 on white where the guideline is 3. A darker green met it, and hid the finding in the crowd. So the finding is larger and darker than the many, its value is printed in ink, and the numbers are to be open to everyone as a table. A reader who asks for more contrast gets `#179274` and ink, and so does paper. Those pass with nobody let off.

## Where the values come from

`docs/design/new-themes/themes.json` is the approved design. `npx tsx scripts/new-themes.ts` writes `lib/portfolio-themes-new.ts` from it, and a test fails if the two differ. What was settled after the design was drawn is in the script, in `SETTLED`. Gallery's wall is Tomato. Mint, Sky and Concrete are in the script too, and changing it is one word, `GALLERY_PAINT`.

A theme sets more than an earlier look does: its marks, lines, axes, notes, glass, focus ring, tiles and sizes of type. `lib/theme-vars.ts` names each one and says what it is for. `components/portfolio/graph-vars.ts` hands them to the graph engine under the engine's own names.

## What a page downloads

Two faces are new to the site, Instrument Serif and Mona Sans, and Plate has a true italic of Newsreader (`components/portfolio/fonts/`, with its licence). A browser fetches a face only when words on the page use it. On 23 Dec 2026 the home page and a project page fetched, in fonts:

| Theme | Fonts, in KB |
|---|---|
| Exhbt | 149 |
| Field | 164 |
| Night | 164 |
| Ledger | 165 |
| Logbook | 206 |
| Gallery | 223 |
| Drawing | 247 |
| Plate | 257 |

That was before the new tops and the graphs' notes were drawn. Plate's italic is another 65 when a page uses it, so measure again when they are. For comparison, the earlier Classic professional fetches 281. The eight earlier looks fetch the same faces as before, and a visitor's page carries none of the new themes' data in its script. Every page's stylesheet names the new faces, which adds under half a kilobyte once compressed.

## Not done here

The new tops, the project page's parts, the pickers and the lab page are separate work on this branch. The database's default and the pictures of looks on the public site have not changed.
