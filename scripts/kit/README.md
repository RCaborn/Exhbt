# The affiliate kit's pictures

`npm run kit` draws all of them again and writes `public/kit/`, `public/kit/small/` and `lib/kit/pieces.json`. Nobody edits those by hand. That takes about eight minutes on four cores, nearly all of it for making the files small.

```bash
npm run kit -- geography,nan
```

draws only the ones you name. To look before you keep anything, draw them into a folder of your own, with a made-up affiliate's address on them:

```bash
npm run kit -- --look kit-look geography,nan
```

**When a price or a plan's figure changes** the words on the pictures follow by themselves, because they come from `lib/entitlements.ts`, `lib/exhbt/blocks.ts` and `lib/legal.ts`. Draw all of them again and commit what changed. `e2e/affiliates-kit-rules.spec.ts` fails until you have. One picture is about a page of exactly 200 words (`cvlines`, the fifth) and stops the script when that limit changes: it needs a new drawing.

## What is where

- `draw.ts` opens a browser, shows it each picture, measures where the address and the QR code go, checks that no word runs over an edge, and saves the files with those two places empty.
- `frame.cjs` is what every picture shares: the grounds and their colours, "Ad", the logo, the strip out of a CV, the address in its bar, what Exhbt is and what it costs.
- `pieces/` holds the pictures themselves, some to a file. Each is an object with its `id`, its `set` (which wall it hangs on), a `name`, an `alt` that says what is drawn, and either `did`, `cv`, `end` and a `draw` for the usual frame, or an `html` that draws all of it. `draw.ts` lists what else one may have.

The headline and the other words printed on a picture are read off the drawing and kept beside `alt`, so an `alt` needn't repeat them.

## For a new one

- A number in a headline is the number of things drawn. Count them in the code and stop if it's wrong, as `must()` does in `pieces/g-swipe.cjs`.
- Whatever we made up says "Made-up example" on it (`EG`), and a made-up person's address is kept back in `lib/hosts.ts`.
- "Free" never stands without what it costs and that it renews. `COST` says both.
- It shows only what a student can have today.
- Its captions are the ones in `lib/kit/words.json` that name its id under `with`.

## Typefaces

Bricolage Grotesque and Inter are in `fonts/`. The CVs, code and documents that are drawn use what the machine has: Liberation Serif, Sans and Mono, Carlito, Caladea and FreeSerif. A machine without them draws those in something else, a little wider or narrower, so look at the pictures before you commit them.
