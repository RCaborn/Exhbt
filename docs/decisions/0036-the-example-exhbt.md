Status: accepted
Date: 16 Dec 2026
Amends: `DESIGN.md` (Components).

# The example exhbt: point to a part

The plan to give the site's interface depth and life comes in three stages. For the third the founder said "Build Stage 3 too" (16 Dec 2026), after pressing through a demo of it, and settled these:

1. The press comes first, then the scroll.
2. Beside the picture the list's rows are the choices. Where the section is stacked, a row of pills sits just above the picture.
3. The outline is 3px of ink with 4px clear, at those sizes on the screen whatever the zoom: a plain outline, never corner brackets.
4. Until someone points, the first part is outlined.

Four more are defaults, taken until the founder answers:

- A choice, from a row or a pill, brings its part into sight at once, and the page moves only as far as it must. The demo did this for both.
- On a phone Home's window is cropped to the example's first screen, so it jumps to the part pointed to, at once. The demo left this open.
- On What is an exhbt the list sticks beside the picture, which is taller than the screens measured, so the list and the part pointed to stay on the screen together.
- What is an exhbt's "The work" keeps its place and its words in the list, in the list's own colours, but can't be chosen: the example draws no link to the work.

## What changes

**Point to a part.** Home's second section and What is an exhbt each show the example exhbt beside a list of its parts. Beside the picture (Home from 80rem wide, What is an exhbt from 64rem) the list's rows become one choice, "Point to a part": an Astryx `RadioList`, one Tab stop, the arrow keys to move. Where the section is stacked, the list stays as it was and a row of pills just above the picture chooses (Astryx Buttons with `aria-pressed`). The part chosen wears an ink outline, 3px with 4px clear, at those sizes on the screen whatever the picture's zoom. It is a plain outline, not corner brackets. Until someone points, the first part is outlined. A choice also brings its part into sight at once: on a phone Home's window scrolls to it, and the page moves only as far as it must. On What is an exhbt the list sticks beside the picture from 64rem. Its "The work" stays in the list but is not a choice. The choices are for the screen; print shows the list as before.

## Why

The example is what these pages are about, and the list beside it names its parts in words a reader has to match to the picture by eye. Pointing joins the two: the part named is the part outlined, and it is on the screen.

## What does not change

- The example is still the product's own `ProjectView` with the made-up demo, inert in its frame on Home. Its markup is not changed: the parts are found by the classes and attributes it already has.
- The list's words are not changed.
- Nothing moves because a page loaded or scrolled.

## How it is held

- `components/home/example-parts.css` says once which elements make up each part (`--example-part`); the outline and the tests read it from there.
- `e2e/example-parts.spec.ts`: the list's rows and the pills choose and outline, by pointer and by keys, and bring the part into sight; on What is an exhbt the list and the part pointed to are on the screen together.
