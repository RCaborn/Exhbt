Status: accepted by Rory on 22 Dec 2026. Approved for the live site on 23 Dec 2026 ("Full approval"), from a page that lists every changed line on the legal page and on visitors' pages.
Date: 22 Dec 2026
Amends: 0035 (its capital, in "Your Exhbt" and "the Exhbt builder") and `AGENTS.md` (its line on words). 0031, 0035 and 0038 are not edited.

# The whole page is your exhbt, and each piece of work is a project

Rory, 22 Dec 2026: "We're going to call the portfolio an exhibit. The whole thing is an exhibit. Each one, a singular thing, is a project." It is spelled exhbt.

Alex's decision 0035 already said this for the on-page builder. The rest of the site still called the page a portfolio and one piece of work an exhbt, so a person met both sets of names in one visit. Now everything a person reads uses the new names.

## The words

- **your exhbt**: a person's whole page, the one that shows their projects. On Free its address is reserved. On a paid plan it opens there. Lower case, in labels as well as sentences.
- **a project**: one piece of work on it. "Add a project", "Team projects". A plan's limit is a number of projects.
- **Exhbt**, with a capital: the company and its site, and nothing else. "Checked by exhbt" and "Made with exhbt" are the wordmark and stay lower case.
- **the write-up**: a project's text, the part the AI drafts. "Draft my write-up".
- **portfolio**: a describing word, used about once on a public page or in a search description to say what an exhbt is.
- **project ideas** on the roadmap keep their name, "ideas" for short. A project is now work someone has done, so the roadmap's Projects view became "Ideas", with the heading "Ideas to close your gaps" and the button "Show my ideas".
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
- **Legal.** The terms gained one sentence that says what "your exhbt" and "a project" mean in them. The privacy notice names the hide-from-search switch by its label in the exhbt editor, and account deletion lists "your exhbt, your projects and every file you uploaded". Nothing a person agrees to has changed.
- **The wording about Alex McNeil** (0038). What is real and what is made up is said as before. One name in each line changed, so "Example portfolio." is "Example exhbt."
- **"A CV says it. An exhbt shows it."** is unchanged, and still true.

## How it is held

`npm run check:labels` fails on "Add an exhbt" and "your portfolio" in the product. `npm run check:docs` still looks for a plan count written as "N exhbts", so it would miss one written as "N projects": a first try at that pattern flagged three honest lines.

## Going live

Rory's approval on 23 Dec covers the legal page, the visitors' pages ("Made with exhbt", "Page not found" in the tab, the menu's spoken name, "On this page", and the share picture's spoken description, as in "Maya Clarke's exhbt"), the note an owner sees at their address before anything is live, and the four refusals in `lib/plan-rules.ts`. The three dates in `lib/legal.ts` are that day's.

**Telling people who knew the old names.** Someone with a project made before 14:28 on 23 Dec, when the names went live, sees a note in the exhbt editor until they close it: "Your whole page is now called your exhbt. What we called an exhbt is now a project. Your links still work." It sits where the first-minute strip sits, and the loading view draws it too, so it covers nothing and nothing moves. Closed, it is kept in a cookie the server sends as well as the page (`POST /api/portfolio/put-away`), because Safari drops a cookie a page wrote after seven days. `lib/new-names.ts` says who and until when: 1 March 2027. Take the note out then, with its cookie's line in the cookie policy.

Still open. None of it changes what anyone has agreed to:

- One line in the terms. The licence says "show published projects to anyone with the link", and an exhbt shows a name, a photo and a quote as well. "Show your public pages to anyone with the link" would cover them. It stays as it was until Rory chooses.
- Alex sees the lines about them.
- The draft, the rewrite, the job match and the intro have new words in their prompts. The paid evals haven't been run with them.
