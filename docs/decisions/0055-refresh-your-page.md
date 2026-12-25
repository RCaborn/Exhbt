Status: built, behind a switch that is off (`EXHBT_REFRESH`). An admin can try it at `/admin/try` (0054).
Date: 24 Dec 2026
Amends: 0047 (someone whose page is in an earlier look is offered a new one) and 0054 (one more part an admin can try first).

# A page is offered a new look, and changes only when its owner says so

Rory, 23 Dec 2026: "when we have an update, existing projects and portfolios don't have the new features... maybe a button option comes up somewhere when there is a new update... do they want to give their page a refresh... with the ability to undo it???" On 24 Dec Rory saw a film of it and a mock-up to press, and said "I like a lot" and "Brilliant!".

A page keeps its look when new ones come out (0047), because that is what people were promised. Someone who made theirs before may never find out that there are new looks. So the editor offers them one. They try it on their own page, where only they can see it, and the page changes when they press "Use Plate".

## The rules

- **Nothing a visitor sees changes until the owner presses Use.**
- **Undo puts back exactly what was there.** Words typed since stay typed.
- **A refresh never changes a word or a number they wrote.**
- **Fixes and speed reach every page by themselves.** Only something that changes how a page looks is offered.
- **One offer a release,** however many parts it has.
- **Nobody is offered a look their plan doesn't have.**

## The updates

`UPDATES` in `lib/updates.ts` lists them, the newest first. Each has a name, the day it came out for everyone, and its parts. The first is the new looks, with the tile sizes that come with one (0050).

New graphs (0046) and stories (0053) join later. The list has a word for each, and nothing offers them yet. Once one joins, a page already in a new look will be offered something too, and its note will need room for a second answer.

## Who is offered it

Someone whose page is in an earlier look, with a project on it, a new look in their plan, an account older than the update and no answer given yet. The server works it out as it reads the page (`updateFor`, asked by `app/(app)/portfolio/load.ts`), so the loading view can draw the offer and nothing moves when the editor arrives.

The offer waits while the first steps, the note about the new names (0044) or "Your last changes were not saved" is showing, and while they try a look on (`offerNow`). It never shows in the visitor's view, on a job link's page or in the step builder.

"New looks" in the Look menu is for everyone who has the switch on, whatever look they are in.

## What it looks like

**The offer** is one card under the bar, on the page's own ground, with small pictures of three looks from their plan. Its buttons are "Show me" and "Not now". The server draws it, so it is there before the editor is, and nothing moves when the editor arrives.

**"Show me" opens their own page twice, with a line between the two copies.** What they have is on the left of the line and the new look is on the right. Both are drawn as a visitor would get them, and they scroll as one. The line starts in the middle. A finger, a mouse or the arrow keys move it, and a press on either name sends it to that side. The bar at the top says "Only you can see this yet", and the looks from their plan are along the foot with "Keep mine" and "Use Plate".

- The copy on the right is the page as Use would save it, tiles and all (`wear` in `components/portfolio-editor/tiles/first.ts`).
- Nothing in either copy can be pressed or reached with Tab. A screen reader reads the left one and never meets the other.
- "Keep mine", the cross, Escape and the browser's Back all close it. The page stays as it is, and the offer counts as answered.
- An upright drag on the line still scrolls the pages.
- With less motion asked for, the line goes to where it is sent at once.

**A message says what happened,** with Undo on it.

**The Look menu has two lines.** "New looks" opens the same two copies. "Your page before 24 December" is there once a page has been refreshed, with "Go back to it". On a phone they are in the Look sheet, behind the three dots.

All of it is in `components/portfolio-editor/refresh/`. A browser fetches it only for someone who has the switch on, and the two copies only when they are opened. If it can't be fetched, the editor is as it is with the switch off.

## What a page keeps

One note, `refresh` in `profiles.portfolio_layout`, beside `hang`. The database doesn't change.

| Their answer | The note |
|---|---|
| Not now | `{ "on": "2026-12-24", "said": "later" }` |
| Use | `{ "on": "2026-12-24", "said": "used", "from": "classic", "to": "plate" }` |

After Use it also keeps how the projects were hung (`hang`). If they weren't, it keeps the sizes the refresh gave them (`hung`) and the project that was starred (`star`), because hanging the projects takes the star off.

- `lib/refresh-note.ts` reads it strictly, and a damaged note counts as none.
- It travels with the page's own save, so the server checks it like the rest and the editor's Undo holds it.
- No visitor's page is sent it, and no job link's page.
- A tab opened before there was a note sends none, and the stored one stays.
- The database holds 16 KB of arrangement. A page with no room for a note is stored without one, so a note never costs anyone a word. That page can't be taken back from the Look menu later.

## Undo, and going back later

- **Use is one change of the page:** the look, the tiles, the star and the note. The bar's Undo takes them all back in one step, and so does "Undo" on the message.
- **"Go back to it" in the Look menu works on any later day.** The tiles come down only while they are the ones the refresh hung. Sizes the owner has pulled since stay stored, and an earlier look doesn't show them.
- **What comes back is what was stored.** That holds for a look their plan no longer has and for a page that never chose one, and both are then drawn by the rules of 0047.
- **A second new look keeps the first way back,** so "Your page before 24 December" is the page from before any of it.

## Who can be told it is live

`reachOf` in `lib/updates.ts` says who can see the page, and the words (`components/portfolio-editor/refresh/words.ts`) follow it.

- Over the buttons, before they press, a page that is online says "Anyone with your link will see it." Someone with a job link that is on reads "Your job pages change too."
- Afterwards, "Your new look is live." needs a plan with a public page, an address and a published project. It is said once the server has the change. Everyone else reads "Your page has its new look." Somebody whose save is slow reads that first, and the message changes when the save is in.
- A page on Free is never live, so nothing there says "live", "visitors" or "your link".
- On a plan with one new look the offer is "A new look is in. See it on your page."

## "Not now"

The note tells their other browsers. A cookie, `exhbt_refresh_told`, keeps the answer in this one for a year, and holds the update's name and the account's id. The page writes it and the server sends it again (`POST /api/portfolio/put-away`), because Safari drops a cookie a page wrote after seven days. Use writes it as well, so Undo doesn't bring the offer straight back. The cookie page names it while the switch is on for everyone.

## The switch

`EXHBT_REFRESH` is a runtime variable. `on` is on, and anything else is off (`lib/refresh-switch.ts`). It isn't set on live. An admin can turn it on for themselves at `/admin/try` (0054), and in development `/dev/pages?set=story.tiles.refresh` turns it on for one browser.

It decides what is offered and never what is shown. Off, every page and every answer of the server is as it was. A page that has been refreshed stays as its owner left it, and so does its note, so the way back is in the Look menu again when the switch is on.

**The code goes live at least a day before the switch does.** `normaliseLayout` drops every key it doesn't know, so a copy of the site from before this decision takes the note off a page the next time that page saves.

To switch it on for everyone, add its line to `vars` in `wrangler.jsonc`, say it is on in both lists in `e2e/live-switches.spec.ts`, and move the cookie page's date in `lib/legal.ts`, because that page then names the cookie.

Not tried yet: a real database, Safari itself, a real phone and a screen reader.
