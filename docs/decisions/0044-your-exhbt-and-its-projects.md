Status: accepted by Rory on 22 Dec 2026. The legal page and visitors' pages wait for Rory to read the new words.
Date: 22 Dec 2026
Amends: 0035 (its capital, in "Your Exhbt" and "the Exhbt builder") and `AGENTS.md` (its line on words). 0031, 0035 and 0038 are not edited.

# The whole page is your exhbt, and each piece of work is a project

Rory, 22 Dec 2026: "We're going to call the portfolio an exhibit. The whole thing is an exhibit. Each one, a singular thing, is a project." It is spelled exhbt.

Alex's decision 0035 already said this for the on-page builder. The rest of the site still called the page a portfolio and one piece of work an exhbt, so a person met both sets of names in one visit. Now everything a person reads uses the new names.

## The words

- **your exhbt**: a person's whole page, the site at their address. Lower case, in labels as well as sentences.
- **a project**: one piece of work on it. "Add a project", "Team projects". A plan's limit is a number of projects.
- **Exhbt**, with a capital: the company and its site, and nothing else. "Checked by exhbt" and "Made with exhbt" are the wordmark and stay lower case.
- **the write-up**: a project's text, the part the AI drafts. "Draft my write-up".
- **portfolio**: a describing word, used about once on a public page or in a search description to say what an exhbt is.
- **project ideas** on the roadmap keep their name.
- **the project editor** edits one project, and **the exhbt editor** edits the page.

0035 wrote "Your Exhbt" with a capital. With both in use, a person saw "Your Exhbt" and "Your exhbt" on one screen. Lower case won, because the brand writes itself that way and a capital means the company.

## What kept its old name

Nothing a person can't see has changed, so no link, bookmark, saved row or test id breaks.

- Addresses: `/portfolio`, `/exhbts`, `/p/[username]`, `/what-is-an-exhbt`, `/how-to-read-an-exhbt`.
- The `exhbts` table and every column, the settings, the cookies and the AI's feature names.
- Code: `components/portfolio-editor/` edits the exhbt and `components/exhbt-editor/` edits a project. `exhbtCount` counts projects.
- Test titles and code comments.
- "Name · Portfolio" in a public page's tab, and "Portfolio of checked project work" on the share picture. Both are for search.

In code, then, `portfolio` means an exhbt and `exhbt` means a project. `docs/MAP.md` and `HANDOFF.md` say so at the top. It is the main trap for a new developer, and a later change could rename the code.

## What kept its meaning

- **Plans.** The numbers and prices are untouched.
- **Legal.** The terms gained one sentence that says what "your exhbt" and "a project" mean in them. The privacy notice no longer quotes the hide-from-search tick's label, and account deletion lists "your exhbt and its projects". Nothing a person agrees to has changed.
- **The wording about Alex McNeil** (0038). What is real and what is made up is said as before. One name in each line changed, so "Example portfolio." is "Example exhbt."
- **"A CV says it. An exhbt shows it."** is unchanged, and still true.

## How it is held

`npm run check:labels` fails on "Add an exhbt" and "your portfolio" in the product. `npm run check:docs` still looks for a plan count written as "N exhbts", so it would miss one written as "N projects": a first try at that pattern flagged three honest lines.

## Before it is live

- Rory reads the legal page. The three dates in `lib/legal.ts` change on the day it goes live.
- Rory signs off the visitors' pages: "Made with exhbt", "Alex's exhbt", a count of projects, and "Page not found" in the tab.
- Alex sees the lines about them.
- The draft, the rewrite, the job match and the intro have new words in their prompts. No model has read them yet, and the evals cost money, so they need Rory's yes.
