Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". Rory approved it from pressable drawings on 23 Dec ("Full approval"). Five points at the end were not asked, so they wait for Rory and Alex.
Date: 24 Dec 2026
Amends: 0008 and 0031 (what a job link's page shows, and that a new link starts off) and 0042 (where the job stands on it).

# A page for each job

A job link opens the person's own wall of tiles (0050), picked, ordered and sized for one advert. It says what in the advert each project answers, in the advert's own words.

## What the employer sees

The person, "For Skerrow Energy, demand forecaster", then one sentence: "From your advert, next-day forecasts and machine learning." Each phrase is a link to the tile that answers it. The tile prints the phrase again and marks the person's own step that shows it.

## Two halves, both checked

The AI picks a phrase from the advert and a step from the project. Code checks both (`lib/jobs/phrase.ts`):

- A phrase is printed only as a slice of the stored advert, and a step only as the project holds it now. A step that has been rewritten since takes its match off the page.
- A phrase about a degree, years of experience, pay, where the job is, the right to work or the closing date is refused. So is anything the advert turns down, calls optional, promises to teach, or says somebody else does.
- Code can't tell whether the work really shows the thing. So without the person's tick a match is printed only for the first two projects, and only when its two halves share a word.

The AI's sentence about why a project fits is never on the page. It stays stored for the older pages.

## What only the student sees

Over "Copy link": how many matches there are to check, and one thing in the advert that no project shows. Opened, it is a list with a box for each match. Their answer wins over the code's, and a match they clear stays cleared. None of it is sent to a visitor's page, in its data or its link picture. `e2e/job-tiles.spec.ts` reads the whole of what is sent.

## A new link starts off

A new link is saved `off`, and "Copy link" turns it on. So nobody sends a page they haven't looked at. Before, a link was live as soon as it was made. Links made before this keep their state and their page.

## Where it is kept

In `curated_links.ranking`, beside each pick: `asks` (the phrase), `by` (the step), `yes` (their tick), `size` and `shows`. One last entry holds which picks were matched and what is missing (`lib/jobs/pick.ts`). Sizes on a job's page are its own and never change the person's main page.

## The switch

`EXHBT_TILES`, with the tiles (0050). A page already made with matches is drawn whatever the switch says.

## For Rory and Alex to settle

1. The line "Matched to your advert automatically by Exhbt." stays under the bio while a match is printed.
2. Two matches may print before the student has ticked any.
3. A new link starts off.
4. "Build your own roadmap" stays at the foot of the page.
5. On paper a page for a job is one sheet in Exhbt, Drawing, Night and Ledger. In the other four the closing sections go on a second sheet.

Not tried yet: whether the real AI copies a phrase letter for letter, Safari itself, Firefox, a real phone, a printer, a screen reader and a real database.
