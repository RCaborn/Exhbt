Status: accepted by Rory on 23 Dec 2026, who picked this drawing ("Sharp") from three. Alex sees it before it goes live, and the founders sign off the stored pages.
Date: 23 Dec 2026
Amends: `docs/brand.md` (Mark, Wordmark, The seal) and `DESIGN.md` (Identity, Pattern, Email). 0033, 0038 and 0043 are not edited.

# The logo is redrawn

Rory, 22 Dec 2026: "It may involve a branding boost logo wise & all as well... not major, just a freshen up".

The name, the colours, the brackets and the dot stay. The drawing under them was a sketch: at 16px its brackets were 1.5px thick and went soft in a browser's tab, the dot was small beside them, and the word was live text next to a picture.

## What changed

- **One grid.** The tile is ten squares across, and every part keeps to the squares. At 20, 30 and 40px high each edge lands on a whole pixel.
- **The dot is bigger**, two squares across where it was one and a half, so the eye goes to what the brackets frame.
- **The word is a drawing**, made from Bricolage Grotesque's own letters. It stands on the foot of the brackets, two squares from the tile. It no longer waits for the typeface to load, so it can't change shape as a page opens.
- **A second drawing for small sizes.** On its own at 24px or less the mark has one square of margin where the main one has two, on a grid of 16. The browser's tab, the seal and the emails use it.
- **The pattern** behind Home's example project is the same frame at three pixels a square.

## Where it is kept

`components/brand/logo-art.ts` holds the paths, once. The header, the footers, the seal, "Made with exhbt" and the pictures for shared links draw from it as the page is made. `scripts/logo-files.mjs` saves the tab icon, Apple's icon, the emails' picture and the files in `docs/brand/` from it, and `e2e/logo.spec.ts` fails if a saved SVG differs. The pattern is written out in `app/globals.css`, because a stylesheet can't read the file.

## What stayed where it was

- **Nothing else on a page moves.** The logo keeps the room the old one took: about 75 by 20 in a sign-off and 102 by 28 in the header and the footer. The new drawing is 72 by 20 and 108 by 30, so the larger one runs 6px past its room on the right and 1px above and below.
- **It is read out as "exhbt"**, from words only a screen reader meets. As a link home it is still "Exhbt home".
- **Emails keep their word in Arial.** Many email programs drop drawings, so only the mark is a picture there.

Two things did change in a line with the logo. "Made with" now stands on the word's line, where before the two were centred on each other. And signed in, on a screen narrower than 360px, the header shows the mark alone: at 320px the Menu button covered the end of the word.

## Sizes

The logo is a fixed size, so it doesn't grow with a browser's text size. The old word did and its mark didn't. It still grows with the page's zoom. WCAG leaves a logo's words out of its rule on text size.

## The stored pages

48 pages in `e2e/golden/portfolio/` draw the logo, so their 96 files were recorded again. Each was compared with the copy before it, with the logo taken out of both. One class differs, on the line round "Made with" and the logo. The rest of the markup is the same, and no other box moved. `npm run check:protected` refuses them until the founders sign them off and `scripts/check-protected.mjs` names the commit. `what-is-an-exhbt` is not recorded any more (0037), so its copy still holds the old logo.

## Not done

- The brackets closing round a link as it is claimed. It is a later job.
- A search of the trade mark registers. Do it before anyone registers the logo.
