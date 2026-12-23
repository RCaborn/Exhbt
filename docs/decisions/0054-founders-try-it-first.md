Status: built, for the start (0045).
Date: 23 Dec 2026
Amends: 0021 (the admin panel only reads, apart from this page, and an admin's own Account page now links to it) and 0045 (a second way `/build` can be open).

# An admin tries a new part first, in their own browser

A new part goes live switched off for everyone. Before it is switched on, Rory and Alex need to use it on the live site, on their own phones, with nobody else seeing it.

An admin opens `/admin/try` ("Try what's next": Account, then Admin) and turns a part on. Nobody else sees any difference: public pages never ask, and `/api/health` says what everyone gets, whoever asks.

## The start gets a pass

The start is for somebody with no account, so an admin has to be able to use it logged out. A choice that counts only while an admin is signed in, as with the editors (0026 and 0031), would close it at the moment it matters.

So turning it on puts a pass in the browser: the cookie `exhbt-try-start`, holding a time a day ahead, signed with `EXHBT_COOKIE_SECRET`. Only an admin's request makes one. It doesn't say whose it is, and logging out doesn't end it. Turning the part off deletes it, and so does the day. While it is good, `/build` and its routes act as they do on `quiet`. It never does more than that.

**The emailed link carries it.** On a phone the link often opens in another browser, which has no pass. While the start is open only by a pass, "Email me a link" puts the pass in the link's address. The middleware moves it into that browser's cookie and takes it out of the address.

A pass that got out would open the start to someone for at most a day. The start holds nothing secret, and its limits by connection still apply.

## What is made there is real

An admin who goes all the way through has made an account, a link and a project on the live site, and used one AI draft.

## Adding a part

1. Its word in `TRY_PARTS` (`lib/try-first.ts`).
2. Its row in `app/(app)/admin/try/page.tsx`.
3. A question beside its own switch, in a file no public page imports. For the start that is `startOpen` in `lib/start-switch-server.ts`; public pages ask `lib/start-everyone-server.ts`. `e2e/try-first-rules.spec.ts` follows the imports and fails if a public page can reach the first.

Take all three out once everyone has the part.
