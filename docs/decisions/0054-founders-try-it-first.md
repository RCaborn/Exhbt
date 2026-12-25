Status: built, for the start (0045), the themes (0047), the folder import (0048), the stories (0053), the tiles with the pages for a job (0050 and 0049), the new Home (0051), new graphs (0046) and "Refresh your page" (0055). All but the last two have been on for everyone since 24 Dec 2026, and `/admin/try` says so beside each.
Date: 23 Dec 2026
Amends: 0021 (the admin panel only reads, apart from this page, and an admin's own Account page now links to it), 0045 (a second way `/build` can be open), 0047 (a second way the eight new themes can be on), 0048 (a second way the folder import can be on), 0046, 0049, 0050 and 0053 (a second way each can be on).

# An admin tries a new part first, in their own browser

A new part goes live switched off for everyone. Before it is switched on, Rory and Alex need to use it on the live site, on their own phones, with nobody else seeing it.

An admin opens `/admin/try` ("Try what's next": Account, then Admin) and turns a part on. Nobody else sees any difference:

- **Public pages never ask.** Home, Pricing, the universities page and people's own pages show what everyone gets. `e2e/try-first-rules.spec.ts` follows the imports and fails if one can reach a file that reads an admin's choice.
- **`/api/health` says what everyone gets,** whoever asks. `start` and `folder` are `off`, `quiet` or `on`, and `themes`, `story`, `tiles`, `graphs`, `refresh` and `home` are `on` or `off`. The privacy page does the same.

## A part tried while logged in

The choice is kept in a cookie in that browser, `exhbt-try-own`, for 30 days. It counts only while the person signed in is an admin, which is checked on every request, so logging out or losing the role ends it at once. The same cookie in anyone else's browser counts for nothing. This is how the admin's choice of editor already works (0026 and 0031).

**What is saved is drawn for everyone.** A theme an admin saves is on their page for their visitors too, and stays after they turn the themes off (0047). A project drafted while the folder import is on keeps every number it has to check (0048). A project saved as a story stays one (0053), and tiles somebody has shaped stay shaped (0050). A graph they have said is right stays on its project (0046). A page they have refreshed keeps its new look, and the way back (0055).

## The start gets a pass

The start is for somebody with no account, so an admin has to be able to use it logged out. A choice that counts only while an admin is signed in would close it at the moment it matters.

So turning it on puts a pass in the browser: the cookie `exhbt-try-start`, holding a time a day ahead, signed with `EXHBT_COOKIE_SECRET`. Only an admin's request makes one. It doesn't say whose it is, and logging out doesn't end it. Turning the part off deletes it, and so does the day. While it is good, `/build` and its routes act as they do on `quiet`. It never does more than that.

**The emailed link carries it.** On a phone the link often opens in another browser, which has no pass. While the start is open only by a pass, "Email me a link" puts the pass in the link's address. The middleware moves it into that browser's cookie and takes it out of the address.

A pass that got out would open the start to someone for at most a day. The start holds nothing secret, and its limits by connection still apply.

**What is made there is real.** An admin who goes all the way through has made an account, a link and a project on the live site, and used one AI draft.

## Adding a part

1. Its word in `OWN_PARTS` (`lib/try-first.ts`).
2. A reader of its own beside its switch, which says yes when the switch does or `tryingOut` does. For the themes that is `themesHere` in `lib/themes-here-server.ts`, for the folder import `folderHere` in `lib/folder-here-server.ts`, and for the stories, the tiles, new graphs and the refresh `storyHere`, `tilesHere`, `graphsHere` and `refreshHere` in `lib/pages-here-server.ts`. Keep it in a separate file from the switch's own reader when a public page asks that one.
3. Its row in `app/(app)/admin/try/page.tsx`.

Take all three out once everyone has the part.
