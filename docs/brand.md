# Exhbt brand

The product is named after what it makes: an exhibit. The identity borrows from how a museum treats an object. Each piece is framed, labelled, numbered and checked. Everything below follows from that, so if you're unsure about a new use, ask whether a museum would do it.

## Colour and type
Brand kit v1 (9 Nov 2026). Mint `#4FE9B4`, jade `#00755D`, ink `#0E0F12` on a white canvas, with neutral greys. Bricolage Grotesque for display, Inter for everything else. The tokens, ratios and rules are in `DESIGN.md`. Rory's rule: the colours are fixed; the rest can be improved.

## Mark
The kit's **Frame** route: viewfinder brackets put one piece of work in focus, the way a hiring manager scans a project. The dot is the evidence. (The kit also sketched a Stack route; Frame is the one in use because the kit's own in-use example shows it. Swapping is one component.)

- Source: `components/brand/Logo.tsx` (`<Mark />` and `<Logo />`). Favicon: `app/icon.svg`. Apple touch icon: `app/apple-icon.png`. Email: `public/brand/exhbt-mark.png`.
- Three colourways: a mint tile with ink brackets on white and on ink; on mint, `tone="on-mint"` flips it to an ink tile with mint brackets.
- Smallest size 16px as an icon. Clear space: the tile's corner radius on every side.
- Never stretch it, recolour it, add a shadow, or set mint on a mint background.
- The logo is still a sketch. Before paying for final artwork, run a UKIPO search for EXHBT and EXHIBIT in classes 9, 35, 41 and 42.

If the PNGs need regenerating after a change to the mark, render `app/icon.svg` at 96px (email, transparent) and 180px (Apple, on mint).

## Wordmark
`exhbt`, lower case, Bricolage Grotesque 600, tracking −0.04em, always to the right of the mark. Sizes: `sm` (footers and sign-offs), `md` (site header), `lg` (rare).

Lower case because it reads as a product and as the URL people will type. In sentences, the company is "Exhbt", a person's whole page is "their exhbt", and each piece of work on it is "a project".

## Catalogue numbers
Every project in an exhbt has a number like a museum accession number: `EX·01`, `EX·02`.

- Derived from its position in the owner's exhbt (`catalogueNo(position)` in `lib/exhbt.ts`). Never stored and never typed by hand.
- Inter with tabular numbers, semibold, ink. On a tile it sits top left; on the demo card (`Exhbt.tsx`) it sits above the author line. The project page itself doesn't show one (decision 0022).
- Use them only for projects. Don't number marketing sections, features or steps with them; DESIGN.md still bans decorative numbering.
- On a job-specific link, the numbers follow that link's order.

## The seal
`components/brand/Seal.tsx`: the mark, "checked by exhbt" and the check date in a hairline pill.

- Wording is "checked", never "verified" or "certified". The checks confirm the author stands behind the work and, where "Source attached" shows, that the work is attached. There is no originality check yet (`ORIGINALITY_CHECK_LIVE`). They don't confirm the results, and the employer guide says so.
- On the full project the seal is a link to `/how-to-read-an-exhbt#checks`. On a tile it's plain (`asLink={false}`, `compact`), because the tile is already a link.
- The three mint ticks stay next to it on the full project.

## Brand band
One coloured surface per exhbt page: the "My best piece of work" band on the exhbt home (decision 0016). Its colour comes from the person's look (decision 0018): wash in the default Exhbt look. The demo's slim `PortfolioBar` keeps the dark band.

- Every text on the band reaches WCAG AA (4.5:1) in every look. On a dark band text is white, or `#C9CBCF` for secondary text.

## Looks
Eight looks for different people (`lib/portfolio-themes.ts`, decision 0018, from Rory's spec): Exhbt, Classic professional, Notebook, Mono, Night, Studio, Ledger and Bloom. Classic, Studio and Bloom come in a few colourways.

- An exhbt is the person's page, not ours, so a look may leave the brand palette and faces: Classic's deep accents and Newsreader serif, Studio's loud block of colour, Bloom's pastels, Mono's JetBrains Mono. Marketing and app pages keep the kit.
- The look carries over from the exhbt home to every project, the pager, the sign-off and a per-job page.
- Every look is fixed and checked once: every pairing on both pages reaches WCAG AA, and its graphs keep one hue in two shades in its own colour. A test works this out for every look, so a new one can't land below it.
- The mark keeps its own colours in every look, and the wordmark keeps Bricolage Grotesque.
- The default is Exhbt: white, mint, rounded, as the site is.

## Sign-off
`components/brand/MadeWith.tsx`: "Made with exhbt · Build your own roadmap →", at the foot of every public exhbt and project. Employers read these pages, and it's how the next student finds us. Keep it to one quiet line; no banners or pop-ups.
