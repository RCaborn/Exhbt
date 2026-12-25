Status: accepted
Date: 26 Dec 2026
Amends: 0021 (what a page view keeps, and what `/admin` opens on) and 0045 (its steps are counted now, by name, before the account)

# Where people go, and where they leave

Rory, 25 Dec 2026: "I want to see what pages people are going to... where they are leaving etc."

A page view said which page and which site sent somebody. It couldn't say what came before a page or what followed it, and every screen of the start was one page. Numbers like these can't be made up afterwards, so the counting comes first and the board that draws them comes on top of it.

## What is counted

A `page_view` keeps its path, its site and `is_portfolio` as before, and in the same `props`:

- **`from`**: the page of ours somebody was on just before, by the same rules as the page itself. A person's own page is the one word `portfolio`, whichever page of whoever's it was. Empty for the first page of a visit.
- **`from: "?"`**: it was one of our pages, and we can't tell which. www and app are two hosts, and a browser tells one only that somebody came from the other. The same goes for the browser's Back to a page it has to load again, and for somebody coming back from Google, Supabase or Stripe, where we had sent them. It is never counted as a person from outside.
- **`via`**: the name in a link we hand out, `?via=poster-leeds`. Small letters, digits and hyphens, 24 at most, on the first page of a visit only. Our own pages never write one. **Never put a person's name in one.**
- **`missing`**: the page was our "not found" page.

**The start's steps are pages of their own**: `/build/name`, `/build/heading`, `/build/studying`, `/build/work`, `/build/link`, `/build/account`, `/build/build` and `/build/done`, from the list in `lib/start/steps.ts`. One is counted each time its screen comes up. A screen over it ("Welcome back", "Stop for now?") isn't a step, and closing one doesn't count the step again. `/build` itself is still counted when the page loads, before the first step, so its numbers carry on from before.

**A press that leads to our other host** is a row of its own, `page_next`, with `from` and `to`. Without it "Pricing, then the start" would be lost between the hosts. One is counted for each time a page is shown, so a double press is one.

The words come from a fixed list (`lib/our-pages.ts`), and every path is checked against it. An address that isn't on it is kept as `/:other`. Before this, somebody who typed a student's name after ours by mistake left that name in a row. A test reads `app/` and fails when a page is added and the list isn't.

## Nobody is followed

There is no number for a visit, a person, an account or a browser. No address, no time on a page, no scrolling. No cookie, and nothing stored in the browser: the page before is a word in the page's own memory, and goes with it.

So two views can't be joined into one visit, and nobody may say they can. What can be added up is single steps: how many views of Pricing came from Home, and how many views went on to the start. `left = views - (views that came from it + presses to the other host)`, never below nought (`lib/page-flow.ts`).

On the app's own host the log-in cookie comes along by itself. It is read, unchecked, to leave an admin's own views out, the way 0059 leaves out a link's owner. That can only stop a count. It is not written down.

Do Not Track, Global Privacy Control, robots and 60 a minute for each connection are as they were, and cover the presses and the steps. A job link's page whose openings are kept says nothing of where its visitor came from, as before (0059).

## What it can't know

- **A visitor without script.** Not counted, as before.
- **The team on www.** The log-in cookie belongs to the app, so there we can't tell a founder from a visitor.
- **Two tabs.** A link opened in a new tab counts as going on, and the first tab may still be open. A page can then have led to more views than it had itself, which is why nought is the floor.
- **A page left open.** It counts as left, until they press something.
- **The browser's Back to a page it had kept.** No view is sent, as before.
- **A new tab across the hosts, and the job field on the ads page** (a form the browser sends by itself). The page they open says "?", and no press is counted.
- **Somebody who goes to their email, to Google or to pay.** They look like they left. At `/build/account` that is everybody who asks for the link, so its share means nothing: count the accounts instead. Somebody who opens the emailed link starts a new visit.
- **A page loaded again.** Two views, the second from itself, so it is one leaving and not two.
- **What came before 26 December 2026.** Those rows have no `from`. The sums leave them out, or everybody in them would look like a person who left (`countingBegan`).
- **A forged count.** Anybody can post one from a page that claims to be ours, as before. It can only ever name our own pages.

## The board

`/admin` opens on a board, for admins only. Its first sentence says where the largest share of those who start stop ("Of 121 who started, 35 stopped at “Add your work”"). With fewer than 20 starts it says that is too few. Under it are the way from the first page to paying, the pages with what came before and after each, what needs a look, which page gets people started, the rest (sources, money, what people make) and the twelve newest people. The overview that was there is at `/admin/numbers`, unchanged but for its title.

**How the way through is counted.** Views can't be joined, but every move inside the start says where it came from. The views of a step, less the moves from it to another part of the start, are the visits that ended there, and those who reached a step are the ones who stopped there or later. A visit that comes back from the email or from Google is taken off, since it began before. After the email a dot is a person, read from `build_done` and the accounts.

**What each number leaves out.**

- "Came" is a visit's first page, on a public page or the start. Somebody who opens the app because they have an account isn't one.
- Free can't publish, so paying comes before publishing. Somebody on a plan we gave is said apart, and is never in the income.
- Income is the plans at today's prices in `lib/entitlements.ts`, before Stripe's fee.
- A page is named as the one people leave most from only with 30 views or more, and never when people are meant to leave from it (`LEAVING_IS_FINE` in `lib/board/leaving.ts`).
- A page is named as the one that gets the most people started only when its 95% range lies clear of every other's. The slider under it assumes 80% power at 5%.
- Whether a graph was kept, or a new look undone, isn't recorded, so neither is on the board.

**It asks Stripe and Storage** what `/api/health` asks, for four seconds at most, and says so when they don't answer. It shows no key and emails nobody.

**A split test** will be read here: a new first page goes in `lib/our-pages.ts`, `lib/board/names.ts` and `WAYS_IN` in `lib/board/starts.ts`, and is then a line in "Which page gets people started?". Nothing sends visitors to one page or another yet.

## Where it lives

The board's sums and sentences are `lib/board/`, with no page and no reads in them but `load.ts`. Its page is `app/(app)/admin/page.tsx` and its parts `components/admin/board/`. Its tests are `e2e/board-rules.spec.ts` and `e2e/board-stores.spec.ts` with no page, and `e2e/board.spec.ts` in a browser. In development `POST /dev/board?visits=900&people=46` makes up a week.


`components/site/count.ts` is all a browser sends. `lib/page-counts.ts` cleans it and says what a row is. `app/api/pv/route.ts` keeps it. `lib/page-flow.ts` reads the rows: what came before a page, where it led, what is unknown, who left, the start's steps, sites, link names and missing pages. There is no migration. Tests: `e2e/page-counts-rules.spec.ts` with no page, `e2e/page-counts.spec.ts` in a browser.

A new page: add it to `lib/our-pages.ts`. A script that sends somebody to our other host with `location.assign`: call `countLeaving(href)` first. A link needs nothing, since `SiteLink` does it.
