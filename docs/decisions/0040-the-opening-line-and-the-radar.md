Status: accepted
Date: 22 Dec 2026
Amends: 0033 (its first point, "One loud line", says "Home's opening line keeps its own larger fluid step"; four pages now share one step), 0034 (it says of Home's hero "the picture of a portfolio under them sits on white"; the picture's lower part now stands on mist), 0003 (its "two short lists under each chart" now holds on Home and below 64rem) 0039 (it says these three parts are held, and that the lines of 0003, 0033 and 0034 named here stand unchanged) and `DESIGN.md` (the mist row of the colours, the display steps, the shadows bullet and `SkillRadar`). 0003, 0033, 0034 and 0039 are not edited.

# A larger opening line on a laptop, and the roadmap's radar beside its lists

Decision 0039 left three parts of the interface plan's second stage out, built and held for the founders. They are Home's first screen, the larger opening line on three more marketing pages, and the roadmap's radar beside its lists. On 22 Dec 2026 Rory asked for the held parts to be merged. Alex last set Home's first screen (commit 8678beef), and from 64rem the new layout replaces how that commit set the title and the spaces round it, the space above the picture included. The yes is Rory's; none from Alex is recorded here.

## The opening line

From 64rem wide (Tailwind's `lg`), the opening line of Home, Pricing, For universities and What is an exhbt takes the theme's hero size, `--exhbt-hero-size`: 86px at 1024 wide and 96px from about 1143, where it was 74 to 76px. The class is `.display-hero` in `app/globals.css`, used beside `.display`, and its leading and tracking are the theme's `Heading type="hero"`, so the two change together. Below 64rem those pages keep `.display`, and How to read an exhbt keeps it at every width.

0033 asks each screen for one line that is plainly the loudest. Home's wasn't: its title was 76px, and the name in the picture under it is drawn at about 95px. At 1440 wide the title is now 96px, about the name's size, and it runs across the page in two lines above the name.

## Home's first screen

From 64rem:

- the title runs across the page in two lines, "A website of your own" and "built from your projects.", where it was four lines in a narrower column;
- the paragraph and the button sit side by side in one row under it. They were beside the title, one above the other, which came near the banned "large headline beside a small floating paragraph";
- the space above the picture goes from 64px to 24px. 8678beef had raised it from 40px to 64px, so this takes back that step and 16px more.

At every width a floor of mist lies under the picture, edge to edge, from 96px below the frame's top (64px in a window narrower than 64rem) to the hero's foot, so the frame and its shadow stand on a surface. It's a ground, not a raised thing. It casts no shadow and only the note under the picture lies on it, in graphite and ink, because slate falls under 4.5:1 on mist. Screen readers don't meet it, and it isn't printed. It's as wide as the hero, which is a size container, and not `100vw`, which counts a scrollbar and would scroll the page sideways.

Measured in Chromium, without the preview bar, on the two branches that held these parts and on main as it was then (fb4fe771). Nothing merged since changes Home's hero or the radar:

| Window | Title | Frame's top | Picture in the first screen | Button |
|---|---|---|---|---|
| 1440 by 900 | 76px in 4 lines, now 96px in 2 | 639px, now 593px | 261px, now 307px | whole in view, before and now |
| 1280 by 720 | 76px in 4 lines, now 96px in 2 | 639px, now 593px | 81px, now 127px | whole in view, before and now |
| 1024 by 768 | 74px in 4 lines, now 86px in 2 | 682px, now 625px | 86px, now 143px | whole in view, before and now |
| 390 by 844 | 44px in 4 lines, unchanged | 629px, unchanged | 215px, unchanged | whole in view, before and now |

At 1280 by 720 and 1024 by 768 only a strip of the floor shows before the page is scrolled (31px and 47px).

On Pricing, For universities and What is an exhbt everything under the opening line moves down about 18px at 1440 and 1280, and about 10px at 1024. Pricing was read as it is when plans can be bought: there the first main button was already below the first screen at each of the four sizes above, against `DESIGN.md`'s rule that the primary action is in the first viewport. This doesn't mend that.

## The roadmap's radar

On the roadmap's Gaps, from 64rem, "Level up next" and "In the bag" move from under the chart to a 13rem column beside it (`layout="beside"` on `SkillRadar`, laid out by `[data-radar="beside"]` in `app/globals.css`). Gaps gives the chart the card's whole width, but its box stopped at 30rem, with about 135px empty on each side, and the lists took a row of their own beneath.

Beside the lists the box fills the rest of the row, 510px where it was 480. The chart keeps the shares Home draws it with, so the ring and the room for its labels both grow by about 6%, and the labels' type stays the same size. A first draft drew the ring larger inside the box. It was dropped because its shares left the side labels less room than before, too little for a word such as "Documentation" (worked out from the shares, not seen in a browser).

On main and on the branch, at 1024 and 1440, with four, five and six skills, no label takes more lines than it did and no word splits; two five-skill labels go from two lines to one. In the narrower column the chart's legend sits under its title once After is on offer, where the two shared a line, and the note under the chart takes two lines. Before the project ideas are unlocked there's no After to offer and no switch, and there the chart starts 16px lower than it did (worked out from the CSS: a grid doesn't fold its first child's margin into its own). Home doesn't ask for this layout, and its radar's HTML came out byte for byte as before.

## What it costs

Minified with esbuild, then gzipped, against main at f8c65021: 123 bytes more script (48 gzipped), of which `LookPreview.tsx` is 77 (25) and `SkillRadar.tsx` 46 (23), and 532 bytes more of `globals.css` (149 gzipped). The theme's `exhbt.css` and `exhbt.js` don't change. Tailwind's own classes aren't in those figures: nine short rules come in for Home's hero, and three that only it used go. No build was run.

## Tests

- `e2e/home.spec.ts` checks, at 1440 and 390, the title's size, that the button is in view, and where the floor starts, how wide it is and where it ends; at 1440 it also checks that the title takes two lines and that the paragraph and the button share a row.
- `e2e/landing.spec.ts` checks the size on What is an exhbt. Pricing and For universities have no check of their own for it.
- `e2e/motion.spec.ts` checks that the floor isn't printed.
- `e2e/phase1.spec.ts` checks the radar: the lists are beside the chart at 1440 and under it at 375, the plot takes the same share of its box at both, every label at 1440 is inside the box, and pressing After and then Now leaves the card and the gaps list under the chart where they were. It also runs the accessibility scan with After pressed.

## Not tried

The readings and the pictures were made in Chromium only. The radar hasn't been looked at in Safari or on paper, nor with a role of three skills.
