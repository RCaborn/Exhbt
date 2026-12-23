Status: proposed. Built behind a switch that is off. Turning it on is Rory and Alex's decision.
Date: 23 Dec 2026
Amends, while the switch isn't off: 0016 (its "An address is a paid feature": Free keeps one link) and 0031 (where a new account with nowhere to go lands). Uses the names in 0044.

# The start: build your exhbt, then make an account

Today a new person makes an account, lands on an empty exhbt and has to work out what to do. The start asks a few questions one at a time, takes a file, and ends on their exhbt with a first project written up on it. They make the account near the end, once there is something to keep.

It is one page, `/build`, for anyone, signed in or not.

## The switch has three places

`EXHBT_START` is a runtime variable on the Worker, never in `wrangler.jsonc`, whose variables every deploy resets. The rule is `lib/start-switch.ts`.

- **Not set, or anything but the two words below.** `/build` and `/api/build/*` answer 404. No page, rule or legal line changes.
- **`quiet`.** `/build` works for anyone who has the address, and nothing links to it. The privacy and cookie pages say what it keeps. Free keeps one link.
- **`on`.** The same, and the ways in lead there: Home's button, the roadmap's two buttons for someone with no project, and a new account with nowhere else to go. They also need the one-page editor to be everyone's (0031), because that is where the start ends.

`/api/health` doesn't report it yet.

## Free keeps one link

Decision 0016 made an address a paid feature. In the start a person chooses their link before they know what a plan is, so refusing it there would end the start on a bill. While the switch is `quiet` or `on`, someone on Free with no link can claim one. They can't change it until they are on a paid plan, and no page shows at it until they put their exhbt online, which is still paid.

The check and the write are one step in the database (`claimFirstUsername`), so two tabs that ask for two names end with one.

Links on Free run out: every one claimed is one nobody else can have. Accounts are cheap to make, so claims are also counted by connection. Giving back a link nobody has used for a year is worth doing, and needs a database change, so it isn't in this.

## Limits by connection

They live in one table, `lib/connection-limit.ts`, and count a hash of the network address, cleared after about 48 hours. The counts carry no user, so a new account doesn't start them again. The draft and claim limits hold Free only.

A room of students on one Wi-Fi is one connection. The fourth person in a seminar who asks for a draft on the same day is told to come back tomorrow. For an event, raise the numbers first. We chose the tight ones because each draft costs money and each link is gone once taken.

## The link check says as little as it can

`POST /api/build/link` answers "not-free" for a name somebody has, one we keep back and one that can't be a link. The names go in the body, so they are in no address and no log. What we keep is a count.

## One draft, however often it is asked for

The page makes a `buildId` once and sends it with every try. The first try that finishes makes the project. The same id after that gives the same project back, so an answer lost on a train never costs Free's draft for the month. While one request is writing, another with the same id is told so. The AI gets two minutes and one try, because someone is watching.

A request with no `buildId` is answered as before, and none of the limits above reach it.

## What we didn't do

- **A typed code by email.** The link works today. A code needs a trial on the preview site.
- **The write-up appearing as it is written.** It needs a trial of a streamed answer on Cloudflare.
- **Counting signed-out steps.** Nothing leaves the browser before the account but the link names a person checks, the page view, and an email address when they ask for a link to log in. We count what people do only once they are signed in, in fixed words (`lib/start-events.ts`).
- **A redirect for someone signed in.** The server can't see the answers in the browser, so the page is handed what we know and decides.

## An exception to the glass

Decision 0043 keeps glass off anything a person types into. The start's questions sit on glass over the page being built, so its fields do too. Text on them has to pass the same contrast check as text on paper.

## How it is held

- `e2e/start-switch.spec.ts`: the three places, and that off changes nothing.
- `e2e/start-server.spec.ts`: a script asking for every name, one person with many accounts, two tabs, two people racing for one link, somebody else's `buildId`, and a state answer with no email in it.
- `e2e/start-save.spec.ts`: a brand-new account reads its studies back, and nothing already on an account is written over.

These run on the in-memory store. The Supabase half of `claimFirstUsername`, `latestEventWith` and `recentEventTimes` has not been run against a database.

## Before it is on

- Rory and Alex say yes to Free keeping one link.
- Rory reads the new privacy and cookie lines. The two dates beside them in `lib/legal.ts` change to the day the switch first moves.
- Someone runs the whole start on the preview site, with Google and with the emailed link.
