Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". What was still open then is at the end.
Date: 23 Dec 2026
Amends, while the switch isn't off: 0016 (its "An address is a paid feature": Free reserves one address) and 0031 (where a new account with nowhere to go lands). Uses the names in 0044.

# The start: build your exhbt, then make an account

Today a new person makes an account, lands on an empty exhbt and has to work out what to do. The start asks a few questions one at a time, takes a file, and ends on their exhbt with a first project written up on it. They make the account near the end, once there is something to keep.

It is one page, `/build`, for anyone, signed in or not.

## The switch has three places

`EXHBT_START` is a runtime variable on the Worker. On live it is `on`, from `vars` in `wrangler.jsonc`. The rule is `lib/start-switch.ts`.

- **Not set, or anything but the two words below.** `/build` and `/api/build/*` answer 404. No page, rule or legal line changes. An admin can still open it in their own browser for a day (0054).
- **`quiet`.** `/build` works for anyone who has the address, and nothing links to it. The privacy and cookie pages say what it keeps, within a minute of the switch being turned. Free reserves one address. Home and Pricing stay as they were.
- **`on`.** The same, and the ways in lead there: Home's button, the roadmap's two buttons for someone with no project, and a new account with nowhere else to go. Home and Pricing say that Free reserves an address. They also need the one-page editor to be everyone's (0031), because that is where the start ends.

`/api/health` reports it as `start`; `?only=start` answers at once.

## On Free an address is reserved

On Free an address is reserved for that person. Nobody else can take it, and nothing opens at it for anybody, its owner included, until they are on Premium or Max and have a project published. (On live. Locally and in previews the owner still sees a preview at `/p/<name>`, decision 0016.)

Rory, 24 Dec 2026: "free has link reservation... not live link! Thats definite!"

Added 24 Dec 2026, after every door and every screen was read against that:

- A stranger was already shut out everywhere. The screens were wrong. Somebody on Free no longer meets "Share", "Copy link", "Live" or "View my exhbt" for an address that doesn't open. They read "reserved for you".
- "Reserved" is said only of a person's own address. A name nobody can have "isn't available".
- The sentence and the rule live in `lib/link-rules.ts`. `e2e/reserved-links.spec.ts` holds the screens and what a stranger gets, and `e2e/reserved-rules.spec.ts` the rest.
- A subscription that Stripe has cancelled is never changed by a message that arrives late, so an address can't open again by accident. Buying again makes a new subscription.
- The database rule "published exhbts are public" has gone from the live database (`supabase/migrations/20261215000000_drop_public_exhbts_policy.sql`). Two things wait for a founder: the look of the "not found" page at a reserved address with the old address's redirect, and a sentence each in the terms and the privacy page.

Why Free can have one at all:

Decision 0016 made an address a paid feature. In the start a person chooses their link before they know what a plan is, so refusing it there would end the start on a bill. While the switch is `quiet` or `on`, someone on Free with no link can claim one. They can't change it until they are on a paid plan, and no page shows at it until they are on Premium or Max and have a project published, which is still paid. The rule is `canClaimLink` in `lib/link-rules.ts`, a file of its own, so `lib/plan-rules.ts` (which visitors' pages are built from) doesn't change.

The check and the write are one step in the database (`claimFirstUsername`), so two tabs that ask for two names end with one.

Links on Free run out: every one claimed is one nobody else can have. Accounts are cheap to make, so claims are also counted by connection. Giving back a link nobody has used for a year is worth doing, and needs a database change, so it isn't in this.

## Limits by connection

They live in one table, `lib/connection-limit.ts`, and count a hash of the network address, cleared after about 48 hours. The counts carry no user, so a new account doesn't start them again. The draft and claim limits hold Free only. The draft limit counts an account once a day, whether its draft is from the start or a folder (decision 0048). `/exhbts/new` with files chosen one by one has the plan's own limit, as before.

A draft that never came gives its place back when the AI didn't answer at all. When it answered and the answer was no use, the place stays taken, and that person's next tries that day don't take another.

A room of students on one Wi-Fi is one connection. Each draft costs money and each link is gone once taken, so both numbers began at three a day, and the fourth person in a seminar would have been told to come back tomorrow. Since 27 Dec 2026 they are forty, because an affiliate may ask a whole lecture to try it (decision 0063). The two limits by the hour rose the same day, because a lecture starts all at once: 120 requests to check a link, from 20, and 60 emails from one connection (`LIMITS` in `lib/login-limits.ts`), from 30. A roadmap has a limit of its own (`lib/roadmap-create.ts`), which went from ten a day to forty, because the affiliates' link for a job advert leads straight there. One inbox still gets three an hour, and the limits on passwords are as they were. `e2e/start-room.spec.ts` takes forty people from one address all the way. For a bigger event, raise all five first.

## The link check says as little as it can

`POST /api/build/link` answers "not-free" for a name somebody has, one we keep back and one that can't be a link. The names go in the body, so they are in no address and no log. What we keep is a count.

The claim itself and `/api/username/check` say the same sentence to someone on Free about a name somebody has and a name we keep back ("That name isn't available. Try another."), while the start is open. Refused names are counted by person, ten an hour, with no name in the count. Someone on a paid plan is still told which it is, and so is everyone while the switch is off.

A name somebody claimed on Free can still be told from one nobody has, because it isn't available. That can't be hidden from a person choosing one.

## One draft, however often it is asked for

The page makes a `buildId` once and sends it with every try. The first try that finishes makes the project. The same id after that gives the same project back, so an answer lost on a train never costs Free's draft for the month. While one request is writing, another with the same id is told so. The AI gets two minutes and one try, because someone is watching.

A request with no `buildId` is answered as before, and none of the limits above reach it.

"Save it", for someone whose free draft is used, goes by the same id: pressed twice, or again after an answer that was lost, it makes one project.

Every request the build makes has a time limit. When one runs out, the build says it couldn't reach us and offers Try again and a way to the page. A connection that drops is no failure: it says so, waits, and carries on by itself. A file has longer the bigger it is.

## What we didn't do

- **A typed code by email.** The link works today. A code needs a trial on the preview site.
- **The write-up appearing as it is written.** It needs a trial of a streamed answer on Cloudflare.
- **Counting signed-out steps.** Not at first. Since 26 Dec 2026 each step shown is a page view of its own, by its name and nothing else (0061). Nothing else leaves the browser before the account but the link names a person checks and an email address when they ask for a link to log in. We count what people do on a step only once they are signed in, in fixed words (`lib/start-events.ts`).
- **A redirect for someone signed in.** The server can't see the answers in the browser, so the page is handed what we know and decides.

## An exception to the glass

Decision 0043 keeps glass off anything a person types into. The start's questions sit on glass over the page being built, so its fields do too. Text on them has to pass the same contrast check as text on paper.

## The page behind the questions is the real page

It is `PortfolioHome`, the component that draws every exhbt, in the Exhbt look. It takes three optional slots for the start: the address, the line under the name, and what hangs in place of the projects. No other page passes one, and a page without them has the markup it had. Everything else the start needs (its smaller sizes, the pale bars where an answer is missing) is in `components/start/start.css`, scoped to the start.

The dots are drawn on two canvases, one under the page's words and one over. They come from the answers alone, so the same answers give the same dots, and none lies on a word. Nothing about them is saved or sent.

## Which answers win

The browser's copy lasts 7 days from the last change. An old one goes the next time that browser opens any page of the app, whichever page it is. In two tabs the newest answers win, and the other tab says so and waits.

## Whose answers they are

Somebody can start on a shared computer, leave at the account screen, and the next person signs in on it. So answers written before anybody signed in belong to nobody. They go on an account by themselves in one case: the person comes back from the emailed link or from Google with `for=` and the build's own id in the address, which only the page that asked could have put there. In every other case the start asks "Are these your answers?" before it reads a file, makes a link or writes a word. We keep no email address or hash of one in the browser for this.

Once an account has written the copy, the copy says so. Another account signing in takes it out. Logging out clears it and every open tab of the start begins again, by a mark in local storage (`exhbt-build-in`) that says only that somebody is signed in. Those tabs wait until the server knows too, or they would open again on the account that is leaving. The build also checks the account it is told about against the one the page was opened for.

## A browser that keeps nothing

Safari can refuse to keep a file as a file, so its bytes are kept with its name. When a browser keeps neither, the start keeps no part of the answers either: a copy that has lost its file is worse than none. The screens say to leave the tab open, Google isn't offered because it leaves the page, and the first tab carries on by itself once the emailed link has been opened in another.

A browser is asked twice, two seconds apart, before that is believed, and nothing is taken out as the page is left. Safari stops reading a file the moment its page begins to leave, and that was once taken for a browser that keeps nothing: 6 of 540 visits left at that moment lost every answer, and none of 540 since. A file that wasn't kept in time is named on the page, to be added again.

## The link and the account

The server is asked about the likeliest links as the screen opens, and again as a person types. When it can't answer, they carry on and the claim decides. "Make it mine" pressed while it is still asking goes on as soon as it knows.

The email address is held in the page's memory and never in the browser's copy, so a refresh asks for it again. Google is offered only while the answers and files are safely in that browser, because it leaves the page.

A link that went to somebody else between the check and the claim comes off their page, and the link question is asked again. An account that already has a link keeps it.

## Their work, and the build

A file is read in a worker, so typing never waits for it. It is read, drawn and kept in the browser before anyone signs up, and nothing of it is sent. While the draft is written, the numbers in the file are found by code and marked on its own page. Years, dates, single digits and the numbers of figures and sections are passed over.

A file of a kind we can't store is refused as it is added, before anybody has signed up for it. A file that makes the reader hang is given up on after 45 seconds of silence and says so on its own row.

The build runs apart from its screen. It takes the next thing to do from the state, so a refresh or a lost connection carries on at the first thing that isn't done. Every line in its list is worked out from what has happened, and one is never shown before.

The dots go to places read off the graph as it is drawn (`components/start/landings.ts`), whatever kind it is. A new graph engine needs no change here. With no numbers, the picture picked from their file hangs instead, and with no picture, the steps of how they did it.

The sample file is ours. It hangs on the page to show what a file does, and it never goes into the answers, so nobody's free draft is spent on it.

A suggested intro goes on their page only when they press it (decision 0042), and never over one they wrote.

Once there is a project, their files leave this browser. The answers go when they open their page, or after 7 days.

When themes for new accounts arrive, the draft route calls `startPageOnNew(userId)` before `createExhbt`, so a first project lands on the page they chose.

## The first question loads alone

`/build` sends the name question and nothing of the later screens. They come a second after it is ready, or at once when the page opens on another question. Someone who types faster than that waits on Continue.

## How it is held

- `e2e/start-page.spec.ts`: the page with no slots, in every look, and the dots.
- `e2e/start-walk.spec.ts`: the whole start, from an empty page, on a phone and a laptop, with less motion, and cut off in the middle. One line in the console fails it.
- `e2e/start-state.spec.ts` and `e2e/start-keep.spec.ts`: the rules and the browser's copy, with no page.
- `e2e/start-screens.spec.ts`: the questions on a phone and a laptop, by touch, mouse and keyboard, with axe on each.
- `e2e/start-link.spec.ts` and `e2e/start-account.spec.ts`: the link, the account, the emailed link in the same browser and another, Google (played by the development log-in), no network, and signing out half way.
- `e2e/start-quiet-wire.spec.ts`: the whole start signed out, with a real file. Any request but the link check and the page view fails it.
- `e2e/start-speed.spec.ts`: from a key to the picture, with the processor slowed four times.
- `e2e/start-numbers.spec.ts`: which numbers in a file count, and every line the build can say.
- `e2e/start-work.spec.ts`: files, folders, scans and files that are no use, signed out, and how long the page is held up while a long file is read.
- `e2e/start-build.spec.ts`: the build with the stand-in for the AI, its failures, a refresh, a second tab, no network, and the finished page.
- `e2e/start-switch.spec.ts`: the three places, and that off changes nothing.
- `e2e/start-server.spec.ts`: a script asking for every name, one person with many accounts, two tabs, two people racing for one link, somebody else's `buildId`, and a state answer with no email in it.
- `e2e/start-save.spec.ts`: a brand-new account reads its studies back, and nothing already on an account is written over.

These run on the in-memory store. On 23 Dec 2026 the whole start was also walked twice on an empty database of its own, by the emailed link, and nothing went wrong.

## Still open when it went on

- Free reserving one address has Rory's yes (23 and 24 Dec; the words are above). Alex hasn't been asked yet.
- Nobody but the people who wrote them has read the new privacy and cookie lines. Their date in `lib/legal.ts` is the day the switch moved.
- Rory and Alex say whether a link is held for a while when its account is deleted. Today anyone can take it at once, and somebody may have sent it to an employer. Holding it needs a database change.
- Nobody has been through the start with a real Google account.
