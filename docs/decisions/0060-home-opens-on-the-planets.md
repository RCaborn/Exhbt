Status: built, behind a switch that is off (`EXHBT_PLANETS`). An admin can try it at `/admin/try` (0054).
Date: 25 Dec 2026
Amends: 0051 (Home's first screen, and what goes through the strip of glass) and 0054 (a third part with a pass of its own).

# Home opens on 12,000 test planets

Rory, 25 Dec 2026: "I like the planets!"

A visitor should see what a project on an exhbt is before they read about it. So Home's first screen is one project on Alex's page: the finding, and a graph with a dot for every one of its 12,000 test planets. The opening line and the one button stand beside it, and on a phone the button floats at the foot of the window while that screen is in it.

**Three things answer a hand.**

- **A dot can be read**, by mouse, finger or arrow keys: its size, its star's noise and which filter found it.
- **"How it was done"** draws the graph again in the project's own steps, which are the ones in `lib/exhbt.ts`. A second press stops it.
- **"Could it be luck?"** tosses a coin for each of the 1,500 stars, counts the extra planets, and does that a thousand times. A test planet's chances go by its star, so a star's planets are tossed together.

Nothing moves until somebody presses. No word or number moves at all: each is there or it isn't. Under reduced motion the steps change at once.

**The server draws the picture.** The dots are three paths in the page itself, so the picture is whole before any script, with scripts off and on paper. A canvas stands over it only while dots move or stand at an earlier step, with each dot at the same place and size.

**The rows are the page's facts.** `lib/front/planet-rows.ts` has a size and a verdict for each planet and a noise for each star, made up like the rest of the example (0038). Every count on the screen comes from them, and `e2e/front-planets-rules.spec.ts` holds them to the project's own words. The coins are tossed in the visitor's browser from the same rows, with a fixed seed, so the sentence about them is true of what is drawn.

**Off, Home is what it was.** The planets have a page file of their own, `app/(front)/new/planets`, which the middleware answers `/` with. The script that answers a hand, and the rows, are a file of their own (`components/front/planets/live.ts`), asked for at the first sign of a hand. A press made before it comes is kept and answered.

**The strip of glass is one screen lower**, with one file in it, the charity's rota (`RotaFeed`). The planets' own spreadsheet has gone from it, because the graph above is that project. The button isn't on the glass there. Everything under it on Home is the same.

**On for everyone waits.** `EXHBT_PLANETS=on` does nothing until `EXHBT_HOME` and `EXHBT_GRAPHS` are on for everyone too (`planetsOn`, `lib/planets-switch.ts`): it is a graph a hand can read, and no visitor is shown one that students can't make yet. The pass opens it whatever they say, for Home alone.

**What waits:** the made-up rows and the lines in Alex's name wait for Alex's yes, as the rest of the example did.
