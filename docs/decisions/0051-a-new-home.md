Status: being built, switched off.
Date: 23 Dec 2026
Amends: 0054 (a second part with a pass of its own).

# The new Home and public pages, behind a switch

Seven public addresses have a new page: Home, Pricing, What is an exhbt, How to read an exhbt, For universities, the demo and `/start`. Log in and Sign up get a new frame round the same forms. The runtime variable `EXHBT_HOME` turns them on: `on`, or off. It needs `EXHBT_PHASE2` too.

**Off, nothing changes.** Today's pages are left as they are. The new ones are in a route group of their own, `app/(front)/new`, with their own layout and one stylesheet, `components/front/front.css`. The middleware answers a public address with its new page when the switch, or a founder's pass, says so. `NEW_PAGES` in `lib/home-switch.ts` is the list.

**`/new` is nobody's address.** Typed, it is the 404 of any address that isn't there, with the switch on or off. The public address is every new page's canonical, and the only one in the sitemap.

**The new Home gets a pass**, for the reason the start did (0054): these pages are for people with no account, so an admin has to see them logged out. The cookie is `exhbt-try-home`, good for a day and for this part alone. The public pages are on www and Log in is on the app's host, so the link at `/admin/try` carries the pass across, and the middleware moves it into a cookie and takes it out of the address. A page opened by a pass is sent `private, no-store`. `/api/health` says what everyone gets.

**A page tells its header where it is** (`Frame at="/pricing"`). The browser and the server can disagree about the address of a page the middleware swapped, so nothing on these pages asks for it.

**The example's graphs** are drawn on the server from the made-up rows in `lib/front/example-data.ts` while graphs are on (0046), and are today's bars while they are off. No drawing code is sent to the browser.

When everyone has them, move the new pages to the public addresses and take out the old ones, the switch and the pass.
