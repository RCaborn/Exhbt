Status: accepted
Date: 16 Dec 2026
Amends: 0023 (the skill radar: "Nothing animates"), 0033 (the second of the six, "Only the work is raised", and the motion it proposed), 0034 ("the work in its frame keeps the pack shadow") and `DESIGN.md` (the motion dial, Motion, Shape and depth, the skill radar's rule and the banned list). 0023, 0033 and 0034 are not edited.

# Movement that answers, and the work's own shadow

The plan to give the site's interface depth and life comes in three stages. For the first, the founder answered three questions (16 Dec 2026):

1. Rewrite `DESIGN.md`'s Motion rule from "Feedback only" to "Answers only", and move the motion dial from 3 to 4.
2. Give the work in its frame a stronger shadow on the marketing pages: a hand-written value kept under one name in the theme, as the satin finish's shadows are. The two app screens that show the same frame, choosing how to add an exhbt and billing, keep today's shadow.
3. On the skill radar, your shape travels when Now or After is pressed: on a press, never when the page arrives.

## What changes

**Motion answers a person.** Something moves only because a person pointed at, pressed, chose, typed, dragged or opened something, and the movement shows what changed. A picture of the product may answer too. Two answers come with this decision:

- **Home's looks melt.** Choosing a look under "Try a look" melts the page in the frame into the next look in `--duration-medium` (320ms), drawn by the browser's View Transitions: the page in the new look is laid in the frame at once and a picture of the old look fades off it. Only the page inside the frame takes part: the frame, its bar and the look names stay as they are. The looks are not all the same height (at 1440 wide the page runs from 734px in Classic professional to 923px in Notebook), so from the first choice the window keeps the height it had, the default look's own: a taller look is cut at the window's foot, and a shorter one shows its own ground below it, as a browser window would. When the window's width changes (a phone turned on its side, a browser made narrower) it lets the height go, the page takes its own height at the new width, and the next choice holds that one. On paper (print, or Save as PDF) the window takes the page's own height: the print layout is narrower and its type smaller, and a held height would print a band of the look's ground under the page, black in Night, whose page paper redraws light. So the frame's box is the same before, during and after a melt, in every look, and nothing under the picture moves; before this, choosing a look could push the rest of Home down by up to 189px. Home at rest is drawn as before. A browser without View Transitions changes the look at once, as before, in the same window.
- **Your shape on the skill radar travels.** Pressing Now or After moves each of your points along its own axis to the other view in `--duration-medium`, and the fill follows. The real shape is final at once and the travel is drawn over it, then taken away, so anything that reads the shape reads the new one straight after the press. The job's outline never moves. Both radars have it: Home's example and the roadmap's Gaps view.

The radar's card also stops jumping. Its lists, its note and its legend were different heights in the two views, so pressing After grew Home's card by 16px on a phone and 27px on a laptop, and moved what was under it. Both views' lists, note and legend now take the same room, the taller of the two, so pressing changes what is shown and nothing around it.

Under `prefers-reduced-motion` neither moves: the look and the shape change at once. The site's reduced-motion rule in `app/globals.css` stops CSS transitions and animations, but it does not reach View Transitions, SVG's own animation or the Web Animations API, so each new movement has its own guard. The melt's script asks for the setting before it starts one, and its stylesheet stops the melt's animations under the setting too; the radar's script asks for the setting before it draws a travel, and draws none when it is on.

**The work's own shadow.** On a marketing page the work in its frame (`BrowserFrame`, through `Preview`) takes `--exhbt-shadow-work`: four layers of ink at a low alpha, deeper and longer than the pack shadow, kept in the theme (`themes/exhbt/exhbtTheme.ts`) beside the satin finish's tokens. It is on Home (the portfolio under the hero, the example exhbt and the graph beside the CV), What is an exhbt and For universities. Choosing how to add an exhbt and billing keep the pack shadow: nobody has looked at those screens with the new one. Everywhere else the work keeps the pack shadow too, and what floats keeps Astryx's own elevation.

## Why

The work is what the marketing pages are about, and the pack shadow left it lying flat on white. A deeper shadow makes it read as a thing standing on the page.

Movement that answers a person tells them what their press did: the look they chose arrives, and the gap between now and after the projects is seen as a distance travelled, not two pictures swapped. Without the rule rewritten, the next person to tidy the code would take the melt out as against the rules. Each movement runs once, ends at rest, and never moves the page around it.

## What does not change

- Nothing moves because a page loaded or scrolled, nothing plays by itself, and the page's own words and numbers don't fade, slide or count up. The one exception is a press that finishes on the screen it leads to: the finish a first publish ends on fills its ticks and settles its address into place (0033, the fourth of the six), and the portfolio editor scrolls to the part a button or a link sent you to, opens the sheet it asked for, and outlines the exhbt you've just published or come back from for two seconds. Only waiting repeats, and only while the wait lasts.
- 0033's question 2, whether a marketing page may move as it scrolls, is still open.
- The radar keeps every other rule of 0023: no numbers on it, Now without JS, the switch only when suggested projects exist, and the hidden table with every level.
- A person's own page takes none of this: the looks, an exhbt's page and a portfolio are drawn as before.
- The satin finish (0034), the pack shadow's value and Astryx's elevation for what floats.

## How it is held

- `scripts/check-raised.mjs` knows the work shadow's name: only `components/home/BrowserFrame.tsx` may use it. The frame and `Preview` take the pack shadow unless asked for the work shadow (`shadow="work"`), and only a marketing page or a part of Home that shows the work may ask, so a screen in the app that asks fails the check.
- `scripts/check-motion.mjs` (`npm run check:motion`, part of `npm run check` and of CI's check job) lists every transition, animation, view transition, SVG animation and smooth scroll in the site's own code, and every video or sound that plays by itself or that a script starts. It fails whenever a file moves more or less than its list says (so the change that takes a movement out takes it off the list too, and leaves no room for a new one), and on a named animation, smooth-scroll or carousel library in `package.json` or an import. It can't see movement a script draws frame by frame (`requestAnimationFrame`, a timer), an animated picture, a lone `transition` class kept in a variable, a style or class name pieced together while the page runs, or a movement put in place of another of the same kind in the same file in one change, so those are left to review. The melt and the travel are on its list, each with what it is.
- `e2e/motion.spec.ts` checks that with reduced motion on nothing animates after choosing a look or pressing After, the frame keeps its box, and the radar holds no animation; that with motion on the melt fades the old look off the new one without moving or resizing any picture of it, while the frame keeps the box it had at rest, height and all, before, during and after it, and lets the height go at a new width; that on paper the window takes the page's own height after Night, and back on screen holds the height it had; that at a phone's width each look in turn leaves the frame's box as it was at rest; and that your shape travels over its final self, only when pressed, while the radar's card keeps its place and size. Its reduced-motion test is also in the `safari` project in `playwright.config.ts`, which runs in Safari's engine when `E2E_WEBKIT` is `1` (`.github/workflows/webkit.yml`) and on Chromium when it is `chromium`.

The plan's third check, a record of the built pages' sizes, is not built yet: it needs a production build on a machine of its own. Until then, what this stage adds is measured file by file: each script it changes that the browser downloads, minified by esbuild and gzipped, on main at 5c488e21 and at the end of the stage (the pages it changes and `CvBeside.tsx` are drawn on the server and send no script). `SkillRadar.tsx` grows from 4,849 to 7,217 bytes (the travel is 1,714 of that, the card's fixes the rest), `LookPreview.tsx` from 2,067 to 2,889 (the melt 434, the held height 284), `BrowserFrame.tsx` from 703 to 785, `Preview.tsx` from 422 to 501 (the print rule for the held height 14), `SkillHighlights.tsx` from 1,019 to 1,038 and the theme's `exhbt.js` from 30,938 to 31,132 (the work shadow's token). That is 3,564 bytes more minified (1,564 gzipped), where the plan judged about 2 KB of script before compression for Stage 1. The stylesheets grow by 811 bytes minified (205 gzipped), 654 of them in `globals.css` and 157 in `exhbt.css`; the Tailwind classes the stage adds can only be counted in a build. Nothing has been cut to meet the plan's figure: the founders decide whether Stage 1 keeps it all or gives up part of the travel.

## How it reads with the earlier records

- **0023** says of the radar "Nothing animates." Read with this decision: nothing on it moves by itself; your shape travels once when Now or After is pressed, and not at all under reduced motion.
- **0033, the second of the six,** kept the pack shadow for pictures of work. On a marketing page the work in its frame now takes the work shadow; in the app it keeps the pack shadow.
- **0034** says the work in its frame keeps the pack shadow. It still does in the app; on a marketing page it takes the work shadow.
