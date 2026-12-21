Status: accepted
Date: 16 Dec 2026
Amends: 0035 ("Nothing moves because a page loaded or scrolled") and `DESIGN.md` (the motion dial, Motion, Components). It answers the question 0035 left open, 0033's second: whether a marketing page may move as it scrolls. 0033 and 0035 are not edited.

# The example exhbt: point to a part, and one picture put together as it is scrolled into view

The plan to give the site's interface depth and life comes in three stages. For the third the founder said "Build Stage 3 too" (16 Dec 2026), after pressing through a demo of it, and settled these:

1. The press comes first, then the scroll.
2. One picture a page: the example exhbt on Home and on What is an exhbt.
3. Beside the picture the list's rows are the choices. Where the section is stacked, a row of pills sits just above the picture.
4. The outline is 3px of ink with 4px clear, at those sizes on the screen whatever the zoom: a plain outline, never corner brackets.
5. Until someone points, the first part is outlined, and it arrives with the others.
6. A part appears whole, in one step, and only marks draw. A part pointed to is whole wherever the scroll has reached, and the marks undo on the way back up.
7. The picture is complete in print, without script, under reduced motion and where the browser cannot play it. Words never fade, slide or count; nothing loops; nothing moves a layout box; nothing moves the page unless the person asked.

Six more are defaults, taken until the founder answers:

- A choice, from a row or a pill, brings its part into sight at once, and the page moves only as far as it must. The demo did this for both.
- On a phone Home's window is cropped to the example's first screen, so it jumps to the part pointed to, at once. The demo left this open.
- On What is an exhbt the list sticks beside the picture, which is taller than the screens measured, so the list and the part pointed to stay on the screen together.
- What is an exhbt's "The work" keeps its place and its words in the list, in the list's own colours, but can't be chosen: the example draws no link to the work.
- What is an exhbt's parts arrive from top to bottom, where the plan said in the list's order. Its checks sit under the person, and in the list's order their place would stay empty on the screen for about 1,000px of scrolling. The other way is to move "The checks" up the list.
- Home's picture is put together only from 64rem, where its window shows the whole example. Below that the window shows only the example's first screen, and the picture stays whole.

## What changes

**Point to a part.** Home's second section and What is an exhbt each show the example exhbt beside a list of its parts. Beside the picture (Home from 80rem wide, What is an exhbt from 64rem) the list's rows become one choice, "Point to a part": an Astryx `RadioList`, one Tab stop, the arrow keys to move. Where the section is stacked, the list stays as it was and a row of pills just above the picture chooses (Astryx Buttons with `aria-pressed`). The part chosen wears an ink outline, 3px with 4px clear, at those sizes on the screen whatever the picture's zoom. It is a plain outline, not corner brackets. Until someone points, the first part is outlined. A choice also brings its part into sight at once: on a phone Home's window scrolls to it, and the page moves only as far as it must. On What is an exhbt the list sticks beside the picture from 64rem. Its "The work" stays in the list but is not a choice. The choices are for the screen; print shows the list as before.

**One picture a page, put together as it is scrolled into view.** On those two pages the example exhbt is the one picture. As it comes up the screen its parts arrive one after another, each whole in one step: on Home in the list's order, and on What is an exhbt from top to bottom. Its marks draw: the arrows between the flowchart's steps, the key-result chart's lines and the ticks. Every word and number is whole from the start. A part is held back and then whole, never faded, slid or counted; only a mark draws, by a clip that opens along it. It follows the scroll, not a clock, so stopping part-way leaves it as it is, and scrolling back up undoes it. Nothing loops, nothing moves a layout box, and nothing moves the page unless the person asked. A part someone has pointed to, or that holds the focus, is whole with its marks drawn wherever the scroll has reached. On Home this happens from 64rem.

It is complete in print, without script, under reduced motion and wherever the browser cannot tie an animation to the scroll: those see the picture whole, as before. Script turns it on only once the picture has been out of sight, so nothing changes as a page loads.

## Why

The example is what these pages are about, and the list beside it names its parts in words a reader has to match to the picture by eye. Pointing joins the two: the part named is the part outlined, and it is on the screen.

Both founders liked scroll-led pages (24 Nov, recorded in 0033). 0033 proposed this picture, and its default for question 2 was one scroll-led picture a marketing page, resting under reduced motion; 0035 left the question open. One picture a page, put together in the order the reader meets its parts, shows what an exhbt is made of without another word, and stays the finished picture for anyone who can't or won't see it move. 0033 turned down reveal-on-scroll on people's public pages, because employers skim and Save as PDF must print everything. These are marketing pages, and the picture prints whole.

## What does not change

- Words and numbers never fade, slide or count up. Nothing plays by itself; only waiting repeats.
- Nothing else moves because a page loaded or scrolled. A person's own page, an exhbt's page, a portfolio and the app take none of this.
- The example is still the product's own `ProjectView` with the made-up demo, inert in its frame on Home. Its markup is not changed: the parts are found by the classes and attributes it already has.
- The list's words are not changed.

## How it is held

- `components/home/example-parts.css` says once which elements make up each part (`--example-part`), which the outline and the tests read. CSS can't choose elements by a custom property's value, so the scroll's rules name the same elements again, and `e2e/example-parts.spec.ts` fails when a part's elements stop arriving together.
- `e2e/example-parts.spec.ts`: the list's rows and the pills choose and outline, by pointer and by keys, and bring the part into sight; on What is an exhbt the list and the part pointed to are on the screen together. It also checks one picture a page, that every rule that moves the picture still finds an element, that the parts arrive whole and in order, that every mark is still to draw before the picture is reached and drawn by its end, and that What is an exhbt's picture passes axe when whole. Two of its tests are also set to run in Safari's engine (see below): the outline sits on its part through Home's zoom, and the picture is whole in print, under reduced motion and once scrolled past.
- `scripts/check-motion.mjs` fails anything tied to the scroll outside `components/home/example-parts.css`. In that file it fails any rule that moves something unless each of its selectors starts at the picture's frame (`[data-example-parts]`) and steps into it, so no rule there can reach outside the picture; and only `ExampleParts.tsx` may put that attribute on an element. It also fails the picture drawn anywhere but once on Home and once on What is an exhbt.
- `e2e/a11y.spec.ts`'s wait leaves out animations tied to the scroll inside the picture, and still waits for any other. `e2e/motion.spec.ts` leaves the same ones out of what Home is animating, so one tied to the scroll anywhere else still counts, and under reduced motion it asks for no animation tied to the scroll at all.

## What was tried, and what it costs

As of 17 Dec 2026, everything this record says the picture and the press do was measured in Chromium, on `next dev`, on one machine. The two tests set to run in Safari's engine have run only in Chromium with the `safari` project's settings, not yet in WebKit itself, and neither Firefox nor a real phone has been tried. The production build was checked only by reading the stylesheet it wrote; no browser has loaded it. The picture without script was seen in Chromium with script turned off, and print and reduced motion were Chromium's own emulation of them. A browser that can't tie an animation to the scroll was only simulated, by taking the `@supports` rule out of the live stylesheet.

Later the two tests ran in WebKit itself (Playwright's, on Linux, in CI). With Amara Okafor's example they passed. With Alex McNeil's (decision 0038), found on 21 Dec 2026, WebKit left the last two of Home's ticks part-drawn with the picture's end on the screen. It sets the zoomed example's title smaller than Chromium does (its `7cqi` came to 7% of the column's zoomed width, where Chromium takes the unzoomed one) and the sidebar's words on more lines, so the ticks stood about 69px nearer the picture's end than in Chromium, short of the 144px they needed. Each mark's timeline was the page's own and WebKit applied the zoom to the ranges as Chromium does. Since then Home's ticks draw from when they are wholly on the screen until they are 40px up (`example-parts.css`), which leaves room to spare in both. Safari itself has not been tried.

What it costs, measured as 0035 measured Stage 1 (minified by esbuild, then gzipped): `ExampleParts.tsx`, the one script this adds, is 2,957 bytes (1,418 gzipped), and `example-parts.css` is 6,073 bytes (1,194 gzipped). The two pages stay server components, and their parts reach `ExampleParts` as props, in the page's data. With Stage 1's 3,564 bytes (1,564 gzipped), the new hand-written script comes to 6,521 bytes (2,982 gzipped), where the plan judged under 6 KB (about 2.5 KB compressed) for all three stages, and Stage 2 is not built yet. The styles, with Stage 1's 811 bytes, come to 6,884, inside the plan's 10 KB. The press also brings Astryx's `RadioList` and `Item`, library code the plan's figure leaves out. Built on Stage 1's last head, First Load JS in `next build`'s route table went from 267 to 282 kB on `/` and from 236 to 252 kB on `/what-is-an-exhbt` with the press, and the scroll added 1 kB on `/` and nothing on `/what-is-an-exhbt`. With main brought in, the build gives 284 and 252 kB; main itself has not been built to compare. Nothing has been cut to meet the plan's figure: the founders decide whether it rises or something comes out.
