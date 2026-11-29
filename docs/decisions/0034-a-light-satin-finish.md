Status: accepted
Date: 28 Nov 2026
Amends: 0033 (the second of the six, "Only the work is raised": a button, a card that lies in the page and the top bar now take a soft shadow) and `DESIGN.md` (Shape and depth; the banned list's line on gradients)

# A light satin finish

Rory, 28 Nov 2026: "it's a very matte kind of branding ... Can we unmatte it slightly ... I don't want it like shiny, but like a very light kind of glaze".

He was shown a proof of three finishes on the lab (`/lab/finish-proof`, branch `phase-2-appeal-matte`): A, today's matte; B, a light satin; C, the same recipe one step up. His answer the same day: "B with C's shadows please! Have a good design think... I do think it just needs good vibes! Use astryx rules like a bible too!"

## What changes

The app's chrome and the marketing pages take finish B, with C's two shadows for what lies in the page:

- **The mint button** has a top light over its own colour, a 1px highlight on its top edge and a soft shadow. Under the pointer the light stays over Astryx's own hover overlay and the shadow grows a little. Pressed is Astryx's overlay alone, with no light and no shadow, so it reads as pushed in. A press by touch stays Astryx's own.
- **The white button and the ink button** take the soft shadow only. The ink button has no top light: on ink it shows as a grey band.
- **A card that lies in the page** (an Astryx Card at elevation "none", and a ClickableCard) has a ground that falls a whisper towards its foot, and C's soft shadow.
- **The top bar** keeps its hairline, and C's soft shadow falls on the page under it.
- **A hero's ground** has a token (a little mint in white at the top, plain white by the button). Home's hero has it behind its heading, its line and its button; the picture of a portfolio under them sits on white. The top band of each other marketing page lies on it too: Pricing, What is an exhbt, For universities, How to read an exhbt, the legal pages and Unsubscribed. /start is all hero, so the whole page lies on it, on white where it was mist. So do the sign-in pages (log in, sign up, the sign-in link, password and reset), whose form lies in one column on it with no card round it, and Check your email.

Light is added, never hue. Every colour in the finish is white or ink at a low alpha, except the hero ground, which mixes mint into white at 5%.

## What does not change

- **A person's own page.** An exhbt's page, the portfolio's home and a job link's page are drawn exactly as before, for a visitor, in an editor and as a picture on a marketing page. The eight looks own those pages.
- **The brand's colours** (`docs/brand.md`). Mint, jade, ink and white are the same values.
- **No gloss, glass, blur or glow.** No bevel, no coloured shadow, no shine that moves.
- **What floats.** Menus, popovers, toasts, dialogs and sheets keep Astryx's `--shadow-low`, `--shadow-med` and `--shadow-high`, and the work in its frame keeps the pack shadow.
- **What stays matte:** the destructive and ghost buttons, a button that cannot be pressed, fields, choices, a muted card, banners, tags.
- **The focus ring.** It is the outline (3px jade, 2px clear), so a button's shadow cannot hide it.
- **Text contrast** is WCAG AA or better everywhere. The tightest is slate small print on the hero ground's deepest point (#F6FEFB), 4.71:1. Ink on the lightest point of the button's light is 13.5:1.

## How it is built

Through Astryx's theme, in `themes/exhbt/exhbtTheme.ts`:

- The values are the theme's own tokens (`localTokens`, the `SATIN` block), named `--exhbt-finish-*` and `--exhbt-shadow-*`. Astryx's shadow scale is for what floats, so it has no token for a thing at rest in the page; that is the one place a local token was needed.
- The `button`, `card`, `clickable-card` and `top-nav` entries read those tokens. Hover and pressed are written with Astryx's `--color-overlay-hover` and `--color-overlay-pressed`, so the overlays on ink and on the error toast still apply.
- One rule in `app/globals.css` sets the tokens back to matte under `.xp`, `[data-portfolio-home]` and `[data-job-page]`. It is the only part of the finish outside the theme, because a theme entry cannot be scoped to a wrapper.

## The two rules this bends

- **0033, the second of the six** said nothing is raised but what floats or what is the work. Read with this decision, it means nothing is *lifted off the page* but what floats or what is the work. 0033 itself is not edited. A button, a card and the top bar rest on the page with the finish's soft shadow; a card is still not given Astryx's `elevation` or the pack shadow to make it look important. `scripts/check-raised.mjs` still checks exactly that (the pack shadow, or a raised `elevation`, in a new file), and it is still right. An Astryx Card takes the finish from the theme with no code of its own. A hand-built card that cannot be a Card reads the card's two tokens in its own class (on Home, `components/home/HowItWorks.tsx` and `components/home/SkillsGapExample.tsx`; in the app, the cards of the roadmap, Your exhbts, the portfolio builder, teams, job links and admin), and `check:raised` does not see any of those, so a review must.
- **`DESIGN.md`'s ban on gradients** now allows the finish's three (the button's top light, a card's ground, a hero's ground), each a theme token. A gradient written in a screen's own file, or one between two hues, is still banned.

## Still to do, by the jobs that own the screens

Home's hero and the other marketing pages' top bands read the ground's token, and the plan cards on Home, Pricing and Billing, Pricing's Universities and Employers boxes, the steps on What is an exhbt and the account's address box are Astryx Cards (29 Nov 2026). Other hand-built cards, on the screens other jobs own, are not Astryx components, so the theme cannot reach them. Each takes the finish when its job moves it onto an Astryx Card, or, where a Card does not fit, reads the card's two tokens in its class (`[background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)]`), as two boxes on Home do: the steps of how an exhbt gets made, where a Card would clip the arrows that sit outside each step, and the radar's box, which keeps its 14px corner. The app's own hand-built cards read the same two tokens (29 Nov 2026): on the roadmap, the list of exhbts, the portfolio builder, teams, job links and admin. A card inside a card that has the finish stays flat, since Astryx's Card page says not to nest cards, and a roadmap's rows stay rows: they have no box. The exhbt editor's bar and the bar its loading view draws in its place (`components/exhbt-editor/StandIn.tsx`), which the theme cannot reach either, read the bar's token (`--exhbt-shadow-bar`): the bar in its stylesheet, the stand-in in its class.
