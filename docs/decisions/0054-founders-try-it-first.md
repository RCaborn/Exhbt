Status: built. It goes live with the next release, once Rory has read its line in the cookie policy.
Date: 23 Dec 2026
Amends: 0021 (the admin panel is read-only, apart from this page, and an admin's own Account page now links to it) and 0047 (a second way the eight new themes can be on).

# An admin tries a new part first, in their own browser

A new part goes live switched off for everyone. Before it is switched on, Rory and Alex need to use it on the live site, on their own phones, with nobody else seeing it.

## How it works

An admin opens `/admin/try` ("Try what's next": Account, then Admin) and turns a part on. That is kept in a cookie in that browser, `exhbt-try-own`, for 30 days. It counts only while the person signed in is an admin, which is checked on every request, so logging out or losing the role ends it at once. The same cookie in anyone else's browser counts for nothing. This is how the admin's choice of editor already works (0026 and 0031).

- **What is saved is drawn for everyone.** A theme an admin saves is on their page for their visitors too, and stays after they turn the themes off (0047).
- **Public pages never ask.** Home, Pricing, the universities page and people's own pages show what everyone gets. `e2e/try-first-rules.spec.ts` follows the imports and fails if any file under `app/` can reach the one that reads the cookie, apart from the signed-in pages, the draft route and the development pages.
- **`/api/health` says what everyone gets,** whoever asks. `themes` is `on` or `off`.

## Adding a part

1. Its word in `TRY_PARTS` (`lib/try-first.ts`).
2. A reader of its own beside its switch, which says yes when the switch does or `tryingOut` does. For the themes that is `themesHere` in `lib/themes-here-server.ts`. Keep it in a separate file from the switch's own reader when a public page asks that one.
3. Its row in `app/(app)/admin/try/page.tsx`.

Take all three out once everyone has the part.
