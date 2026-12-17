# The design lab

Design mock-ups for Rory and Alex to choose from (26 Nov 2026): real pages built with the real components on sample data, at `/lab/design`. Not part of the product. The chosen version is promoted into the real pages afterwards.

## Where it answers

Only in development, and where `EXHBT_LAB=1` (the preview Worker, set in `wrangler.jsonc`). On the live site every lab address is not found. The rule is `labEnabled()` in `server.ts`, read on each request. The layout also marks every lab page noindex.

The gate is in two places, and both are needed: `app/lab/design/layout.tsx`, and the first line of every page under it, `labGate()`. Next draws a page alongside its layout, so a page without the line is still drawn where the lab is off, and its words go out in the source of the not-found answer. To check a page: make a production build, start it without `EXHBT_LAB`, ask for the page with `curl`, and search the answer for a phrase from it.

No sign-in, no database, no AI. Sample data only: `samples.tsx`.

## What a lab page gets for nothing

A page under `app/lab/design/` is already inside:

1. the proposed theme (`themes/exhbt-next`), through a nested Astryx `Theme` in `LabFrame.tsx`;
2. the lab's root element, `<div data-lab-root data-level="…" data-motion="on|off">`;
3. the lab bar (`LabBar.tsx`).

So a page starts at `<main id="main">` and uses Astryx components directly. It never renders `Theme` itself and never imports the theme. (A page built on Astryx's `AppShell` leaves out its own `<main>`: the shell draws one, and the skip link.)

Every page has two lines of its own (`server.ts`): `labGate()` first in its component, and its title as `export const generateMetadata = labMetadata("Home")`, not a plain `metadata` export, which would put the lab's name on the live site's not-found page.

## Level and motion

| Where | How |
|---|---|
| CSS | `[data-level="restrained"] .thing`, `[data-level="maximal"] .thing`; confident is the default and needs no selector. |
| A server component | `const { level, motion } = await readLab()` from `@/components/lab/server`. |
| A client component | `const { level, motion, moves } = useLab()` from `@/components/lab/LabFrame`. `moves` is true only when Motion off isn't set and the device hasn't asked for less motion. It is false on the server and until the device has been asked, so start script-driven motion from an effect that depends on it, and don't draw different markup from it: showing and hiding is CSS's job (below). |
| A test or a screenshot | Cookies on `/lab/design`: `lab-level=restrained|confident|maximal`, `lab-motion=off`, `lab-bar=hidden|none`. |

Every authored animation is written so that the resting style is the finished state, and inside both guards:

```css
@layer components {
  @media (prefers-reduced-motion: no-preference) {
    [data-motion="on"] .thing {
      animation: thing-in var(--duration-slow) var(--ease-entrance) both;
    }
  }
}
```

Scroll-driven CSS also goes inside `@supports (animation-timeline: view())`. Nothing loops.

Motion off also drops the theme's duration tokens to 1ms on the lab's root, so every transition that reads them is still, Astryx's own included. It can't reach motion Astryx runs from script under a finger (a sheet's drag, a segment's slide).

## CSS

All lab CSS is inside a cascade layer (`@layer components { … }`, or `@layer base`). `app/globals.css` declares the layer order, and CSS outside a layer beats every layer, Tailwind's utilities included.

The Tailwind bridge to Astryx's tokens isn't loaded in this repo, so use the tokens through arbitrary values (`shadow-[var(--shadow-high)]`, `duration-[var(--duration-medium)]`, `rounded-[var(--radius-container)]`) or in a layered stylesheet. The site's own colour utilities work as everywhere (`bg-mint`, `text-jade`, `border-line`).

Inside the lab the site's `--radius` and `--radius-sm` are re-pointed at the theme (`lab.css`), so `rounded-[var(--radius)]` in a real component follows it. Tailwind's `shadow-pack` utility does not read a variable, so it stays today's shadow everywhere except on a `Frame`, where `lab.css` sets the theme's `--shadow-high`. For a raised thing of your own, write `shadow-[var(--shadow-high)]`.

`.lab-content` (`lab.css`) is the one content line: the theme's content width and gutter (`--exhbt-content-width`, `--exhbt-gutter`). The themed `TopNav` pads itself to the same edge, so a page whose content sits in `.lab-content` lines up with the bar above it at every width.

## The work, and today

- `Frame` (`Frame.tsx`): a person's page in the site's real browser frame. The one thing in the flow of a page that casts a shadow.
- `PersonPage` (`LabFrame.tsx`): puts a person's own page back under today's theme and tokens. `Frame` uses it. A person's page is never restyled by the lab.
- `SampleExhbt`, `SamplePortfolio`, `sample`, `lookOf`, `exhbtOf`, `sectionsAll` (`samples.tsx`): the lab's made-up person (`lib/exhbt/fictional.ts`, never the site's example on `/demo`), drawn by the real `ProjectView` and `PortfolioHome` in any of the eight looks.
- `Address` (`samples.tsx`): a person's address as a line of type, the name in jade (`nameClass="text-mint"` on ink), with its one place to break after the name's dot. At display size an address without it breaks inside a word.
- `Today` (`LabFrame.tsx`): wraps a sample of the site as it is now, for a comparison.

## Who changes what

The voice has one owner: `themes/exhbt-next/`, `lab.css`, `LabFrame.tsx`, `LabBar.tsx`, `lab.ts`, `server.ts`, `Frame.tsx`, `samples.tsx` and `kit/`. A screen is its own page (`app/lab/design/<screen>/`) and its own new files in `components/lab/<screen>/`, with its CSS in a stylesheet of its own that the page imports. A screen that needs the voice changed says so in its notes rather than rebuilding the theme: the built theme files are generated, and two rebuilds on one branch conflict.

## Files

| File | What it is |
|---|---|
| `lab.ts` | Levels, cookie names, the list of screens. Plain data. |
| `server.ts` | `labEnabled()`, `labGate()`, `labMetadata()`, `readLab()`. Server only. |
| `LabFrame.tsx` | `LabFrame`, `useLab()`, `Today`, `PersonPage`. |
| `LabBar.tsx` | The lab bar. |
| `lab.css` | The lab's root, the three levels' tokens, Motion off, the bar. |
| `Frame.tsx`, `samples.tsx` | The raised frame and the sample data. |
| `Coming.tsx` | The placeholder a screen shows until it is built. |
| `kit/` | The kit page's sections. |
