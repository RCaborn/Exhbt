Status: accepted
Date: 17 Dec 2026
Amends: 0031 (the names only)

# The site is the Exhbt, and the work on it is a project

Alex, 12 Dec 2026: the personal website someone builds here is their Exhbt. A project is written up and shown on that page. A project does not itself become an exhbt.

0031 still decides the structure. People land on the page, type on it, and add work from it. You publish one project at a time, from the project editor. You do not publish the Exhbt as a separate act: it saves as you type, and an employer sees it once there is an address and at least one live project. A job link stays a menu on the builder. What 0031 no longer decides is the names. Its sentence that an exhbt is one piece of work and the portfolio is the whole site is amended by this file.

## The words a person reads

- The site, at `yourname.exhbt.co.uk`, is their Exhbt. The builder of that page is the Exhbt builder.
- A piece of work on it is a project.
- Say Your Exhbt, a project, Add a project, Your first project. Do not call the site a portfolio, or one piece of work an exhbt, in anything new a person reads.

Routes, database tables, plan rules and code identifiers keep the names they have (`/exhbts`, the `exhbts` table, `addExhbt`, and the rest). This decision is the words on the screen. A later pass can rename what is stored. Do not rename those in the same change as the labels, and do not "correct" a new label back to portfolio or exhbt because the code or an older sentence in `docs/MAP.md` still says that. For these names, this file wins over both.

## Where the words already follow this

The first-run strip on the on-page builder (`components/portfolio-editor/bar/strip.tsx`). Its three steps are Account, Your Exhbt, and Your first project. Under Your Exhbt, two presses point at controls and are not ticks: "See it as an employer would" (on a wide window it turns on See as a visitor; under 48rem it opens More, where that control sits) and "It saves as you type". Hide is remembered in `exhbt_strip_hidden`. Show the guide, in the bar's More menu, clears that cookie and draws the strip again. On a plan where no employer can see the page, the strip does not offer the employer view, and it says the project sits there as a draft only that person can see.

The signed-in nav while the switch is at `steps` already says Your Exhbt, Projects, Roadmaps.

## Where the words do not, yet

The on-page builder is what the live site serves (`EXHBT_PORTFOLIO=page` since 15 Dec 2026). Its bar still says "Your portfolio", its nav item is still "Your portfolio", and the control that adds work still says "Add an exhbt". Those are the next labels to change. The list, and what to leave alone, is `docs/briefs/exhbt-is-the-site/for-rory.md`.
