Status: accepted
Date: 22 Dec 2026
Amends: 0031 (the site header scrolls away, now only in the app), 0033 (Home's looks sat above the picture), 0034 ("No gloss, glass, blur or glow", now for what lies in the page), 0035 (a button's answer), 0036 (the pills above a stacked picture) and `DESIGN.md` (Shape and depth, Motion, Components, Banned). The older decisions are not edited.

# Glass on what floats, and buttons that answer

The founder saw a glass bar drawn over a dotted graph and said "glass is looking hella good! lets implement throughout!" and "glass is really good and the animated buttons really could lift it all throughout!" (22 Dec 2026).

## The rule

If content passes under it, it is glass. If it lies in the page and is there to be read, it is solid. Never glass on glass, never a paragraph on glass, and never over plain white with nothing behind it, unless something will scroll under it.

A dialog, a sheet, a form and a tooltip stay solid.

## The glass

One recipe, in `app/globals.css`: a 9px blur, a flat fill, a white rim, an ink hairline and a soft shadow. Its measures are in the theme. The worst case is black under white glass and white under ink glass, with the pressed tint where there is one.

| Class | Fill | Carries | Worst case |
| --- | --- | --- | --- |
| `glass-clear` | white 56% | ink | 4.99:1 |
| `glass-bar` | white 74% | ink, graphite | 4.54:1 |
| `glass-panel` | white 92% | jade and error words too | 4.68:1 |
| `glass-ink` | ink 90% | white | 7.28:1 |
| `glass-mint` | mint 55% inside glass, 68% alone | ink | 4.89:1 |

On a person's page the fill is the look's own card at 68%, 84% and 92%. Those are higher because of Night, whose quiet grey on a dark card is the hardest pair (4.50:1).

It is solid until the browser is known to have glass. It is solid again when someone asks for less transparency or more contrast, in forced colours, and on paper. On a touch screen the tools on the page and the chip on a picture are a flat 92% fill with no blur, because there can be many. The bars, a menu and a sheet's head stay glass, three at most in view.

Over a dark look the app's white glass is 96% white. At 74% it came out mid grey over Night. Ink glass is 90% for the same reason: at 78% it was grey over a white page.

A blur can't see past its own box, so words passing under the edge of a strip came out sharp there. A strip's glass runs 27px on past that edge and is cut back to it. A pill (`glass-pill`: the marketing bar, the docks, a section's or a tile's tools, the bar at a selection) does the same all the way round, but by 14px. What runs past a pill's right side counts in the page's width, and at 27px the page scrolled sideways on phones and on small laptops. At 14px the words are as soft. The portfolio's tools stand 8px from the window's side, so theirs runs 8px.

In the project editor a section's tools are one pill, not a row of round chips. In the editors, a tool or a button on the page turns solid as it scrolls under the top bar, so no glass lies on glass.

Three choices the brief left open:

- The phone menu takes the panel's strength, and its veil is 18% ink where a dialog's is 50%. At the bar's strength it looked grey.
- A menu with a red choice takes the panel's strength, and the red choice has a solid pale ground under the pointer.
- A menu's layer used to fade in. Glass inside something see-through has nothing to see, so the layer now grows and the glass itself fades.

`scripts/check-glass.mjs` keeps the blur in one place and the strengths at or over these. `scripts/check-tokens.mjs` works out the contrast, for every look.

## A second recipe, for the start alone

23 Dec 2026. The start's sheet floats over a page made of fine dots (decision 0045). At this recipe's blur they went grey, so the sheet and the chips over that page have their own, `glass-fine`: a 5 pixel blur at twice the colour, white from 68% at the top to 48% at the foot, a rim, a line of light and a line of shade. Where there is a lot to read it is 92% to 86% (`data-glass="thick"`), and on the finished page it is solid. It turns solid where the first recipe does.

The worst case is worked out at its thinnest, 48%, over solid jade: ink 8.4:1, graphite 4.6:1. `check:glass` knows it by name, holds its numbers and refuses it anywhere but `components/start/`. A third blur still fails.

## The public pages

- **The top bar stays in view.** Drawn both ways over Home's hero, the pill looked better than the full-width bar: the page passes on every side of it, so it reads as floating. The full-width bar read as a white band across the headline. Under 64rem the bar runs edge to edge.
- **A press on a stuck bar doesn't move the page.** The page keeps room clear under a bar for what the keyboard reaches. The bar's own controls are left out of that, or the browser scrolls up as soon as one has the focus. Their scroll margin is a pair, -7rem and 7rem, which moves the box and keeps its size. With the first alone the box had less than no height, and Safari scrolled the page to find it.
- **The looks float over Home's picture.** The dock never rises above the example person's headline, so it doesn't cover their name. With the private preview line on, a phone shows only its top edge until the first scroll.
- **The same dock points to a part** where the picture and its list are stacked.
- **The chip on a person's picture** is glass by its own class name, `xp-zoom-chip`. The golden copies hold its markup, so it takes no new class. About 35 pixels at its corners differ from the solid chip, from the blur's own layer. They can't be seen.
- While a look melts, the browser draws the melt over the page. The bar and the dock have names of their own, so they stay on top of it. A named part can't see the page, so they have their names only while the melt runs and are solid for that third of a second.

## The buttons

- **Press.** To 97% in 90ms, then back past its size once, by about 1%, in 320ms, by mouse, space bar or Enter. A finger gets the 97% and comes back plainly, because Astryx draws a touch press itself. A finger that is only scrolling presses nothing.
- **Light.** It follows the mouse on the mint, white and ink buttons, in the button's own colour made lighter. The cards on Add a project go without it: it is drawn on the button's `::after`, and theirs is what makes the whole card a press.
- **Icons.** They move the way they point, by the icon's own class.
- **Tick.** A button that says it has worked draws it.

No button changes its width or moves its neighbours. Under reduced motion only colours change.

On a person's page a button takes the press and keeps its own colours. It takes no light, and its boxes are as they were, so no golden copy changes.

## What it costs

`components/site/ButtonLight.tsx` is 976 bytes minified, 497 gzipped, mounted once. The styles add 13.7 KB minified, about 2.3 KB gzipped. No library, colour or font is added.

## What was not tried

- The glass in Safari or Firefox, or on a real phone. The pictures are from Chromium.
- How fast it scrolls on an old phone.
- Glass that bends what is behind it. It isn't drawn in every browser.

An automatic contrast check can't judge words on `glass-behind`, whose glass is a layer of its own. The worked-out contrast stands in for it.
