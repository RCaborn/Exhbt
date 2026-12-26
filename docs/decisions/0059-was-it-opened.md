Status: accepted, and on for everyone since 26 Dec 2026 (`EXHBT_OPENED` in `wrangler.jsonc`)
Date: 25 Dec 2026
Amends: 0008 and 0021 (a job link's opening was only ever added to a number) and 0054 (one more part an admin can try first).

# A job link shows when it was opened

Rory, 25 Dec 2026: "We should add that function in then!"

A student who sends a job link wants to know whether anybody opened it. Until now they had a number of views, which counted their own look at the page and said nothing about when.

## What it does

- **The student sees the day and the time.** One sentence for each link ("Opened on Thursday at 14:12, and again yesterday at 09:30"), and fourteen days on a line: a ring for a day they copied the link, a filled dot for a day it was opened. `/job-links/opened` has all their links. The rail, its sheet, the Job links menu and the link's own page say it in place of "3 views".
- **The employer is told.** One line at the foot of the page: "Maya Clarke can see when this page is opened, but not who opened it." It is the whole name, because the first word of one can be "Dr", "J." or a surname. The student is told that the page says so, and sees the line for themselves: the editor and the preview show the page as the employer gets it, without the script that counts. A page whose openings aren't kept has no line and no beacon, and its markup is what it was.
- **We say "copied", never "sent".** We know that Copy link was pressed. We don't know what they did next.

## What we keep, and why so little

Two events, `job_link_opened` and `job_link_copied`, each under the link's owner with the link's id and the time. Nothing about the visitor is stored: no name, address, browser, place or cookie. The events table had room for them, so there is no migration.

Two other records could have said who it was, and don't. The page view kept a moment earlier leaves out the site the visitor came from (0021). Cloudflare's own log writes no line for each request (`observability` in `wrangler.jsonc`), because that line can hold the visitor's IP address.

They go after a year, with the link, and with the account. Each opening that is kept clears old ones, and so does the regular clearing of the address hashes (`lib/ip-hashes.ts`), so a link nobody opens again keeps none for ever. An opening that arrives while its link or the account is being deleted is taken back.

## What counts as an opening

The browser says so, once a person seems to have the page in front of them (`public/opened.js`, a plain file that only a counted page asks for, so the others are sent exactly as they were). The page has to be on the screen for two seconds with a mouse, a finger or a key at work, or for ten without. A mouse that is lying still isn't one at work, though browsers say it moved when a page comes up under it. Time in a tab nobody is looking at doesn't count. Robots, link previews and email scanners mostly fetch a page and never look at it, so a request alone is not enough.

Two openings within half an hour are one visit. A browser that asks not to be tracked (Do Not Track or Global Privacy Control) sends nothing, and one that asks only in its request's headers isn't counted.

**The owner's own look is left out while they are logged in.** A portfolio's host is sent no log-in cookie, so the page posts to the app's host, where the cookie comes along. The route reads whose log-in it is without checking it with Supabase (`lib/opened/visitor.ts`). That is safe because the answer can only stop a count: it never lets anybody see or do anything.

`POST /api/opened` always answers 204 and never says why something wasn't kept.

## What it can't know

- **Who.** The student may have looked at it logged out, or shown it to a friend. The likeliest is their own press on the link in the message they have just sent: many apps open it in a browser of their own, where nobody is logged in. The page of links says so.
- **That nobody has.** A blocked script, a visit of a few seconds or a browser that asks not to be tracked leaves nothing. So the words are "Not opened yet", and the page says what we miss.
- **That somebody came back to it.** A page tells us once. Somebody who leaves it open in a tab on Tuesday and reads it again on Thursday shows as Tuesday alone.
- **What happened before it began.** A link made earlier says "Not opened since 25 December, the first day we can be sure of" if a browser had ever asked for its page. That is the first day its owner looked at this part. Times may have been kept before it, so the words don't call it the day we started.
- **Which links they sent.** An address can be taken by hand, and nobody kept copies before this. So the heading counts all their links ("Two of your four links were opened") and never "the links you copied".
- **A machine that behaves like a person.** Some companies' mail scanners open a link in a real browser and move the mouse. One that hides what it is would count.

## The switch

`EXHBT_OPENED=on` counts everybody's links and shows everybody the part. While it is off, an admin's links are counted all the time, and their pages say so, so the founders can try it with real openings. The two are apart on purpose: `isCounted` (`lib/opened/counted.ts`) is about the link's owner, and `openedHere` (`lib/pages-here-server.ts`) is about the person looking.

**Turning it off leaves a gap.** Nobody's openings are kept while it is off but an admin's, and the words don't know that. Before turning it on again, delete the rows that say from when each person can be sure, so that each starts again from the day they next look:

```sql
delete from events where name = 'job_link_times_began';
```

The privacy and cookie pages say what is kept whether the switch is on or not, because an admin's links are counted already.

## What the founders said, and what waits

- Rory read the privacy page's words on 25 Dec 2026: "I approve the opened links... make live!" And later that evening, about every finished part: "You have approval to put all things live to all when they are done!" Max's list on the Pricing page says "See when each link was opened" while the switch is on (`planFeatures` in `lib/entitlements.ts`).
- A solicitor hasn't read the words yet.
- Whether a student should be able to turn it off for one link. They can't now.
