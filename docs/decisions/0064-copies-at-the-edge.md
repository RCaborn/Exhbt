Status: accepted
Date: 27 Dec 2026
Amends: 0051 (What is an exhbt and How to read an exhbt are drawn for each request, and no longer kept by Next).

# Strangers get finished copies of the public pages

> **Put right on 28 December 2026: it was most likely never the memory.** Cloudflare's error 1102 stands for two limits, memory and processor time, and what we see fits the second. Its free plan gives a request 10 ms of processor time. It lets a Worker run over for a while, and then cuts it off.
>
> Measured on the built Worker, on a developer's machine: a page drawn for one visitor takes 14 to 31 ms, handing out a copy 9, and a small answer such as `/api/health?only=seller` 7. On the live site the copies and the small answers kept coming while drawn pages failed beside them. A Worker over its memory would have failed them alike. One thing fits less well: in the fault described below, a plain robots.txt failed too.
>
> So copies help because they are cheap to hand out, and they help strangers only. A page drawn for somebody who is logged in needs the Workers Paid plan, and a deploy after the move to it (`LAUNCH.md`, part 4). Nobody has looked yet at the one place that says for certain which limit it was: the Worker's Metrics in Cloudflare's dashboard, "Errors by outcome".
>
> The measurements of memory below are right, and what keeps it low stays.

On 27 December 2026 pages on the live site failed with Cloudflare's "Error 1102: Worker exceeded resource limits". Asked one after another without a pause, Home failed 11 times in 30. A plain file such as robots.txt failed with it once the Worker was in that state, so everybody who was asking at that moment was hit.

Measured on the built Worker, on a developer's machine:

| What | Memory |
|---|---|
| The program at rest, once its text is held at one byte a letter (RCaborn/Exhbt#116) | 49 MB |
| Cloudflare's limit | 128 MB |
| After 200 drawings of Home in a row, before the engine tidies up | 175 MB |
| After handing out 600 copies of Home, six at a time | 71 MB |
| What each drawing of a page Next kept left for good (legal pages, the two guides, "not found") | 0.08 to 0.21 MB |
| What each drawing of any page leaves now | 0.01 MB or less, once the program is warm |

Nothing in our code holds on to that memory. For a page Next keeps, Next opens streams it never closes ([opennextjs-cloudflare issue 1455](https://github.com/opennextjs/opennextjs-cloudflare/issues/1455)). For the rest the engine only tidies up late, and a Worker can't ask it to. Others see the same on the live network ([issue 1381](https://github.com/opennextjs/opennextjs-cloudflare/issues/1381)).

**No page is made by the build and kept by Next.** `dynamic = "force-dynamic"` in `app/layout.tsx` covers every page, "not found" too. (The sitemap, `robots.txt` and the icons are files, and Next still keeps those.) The live site has nowhere to keep Next's pages, so it made them again for every visitor anyway. One thing is given up: a browser fetched the guides and the legal pages whole as their links came into view, and now asks for them at the press, as it always did for Home and Pricing.

**A stranger gets a copy.** `worker.mjs` is what Cloudflare runs. It hands out a finished page from Cloudflare's cache, which costs no drawing, and sends everything else to the site. The rule is `lib/edge-copies.ts`:

- The public pages on www, with the example's looks and an affiliate's name in the address, the three pages about affiliates (once those are on), and the first screens of Log in and the start on app.
- Only without a cookie of ours. Somebody signed in, a founder with a pass and an admin trying a part get their own page, drawn for them.
- Never a person's own address. What they change or take down has to show at once.
- Search engines and link previews have copies of their own, because Next puts a page's title and picture somewhere else for them.
- A copy is drawn from a request of our own with nothing of the visitor's in it, so nobody can put words into the next visitor's page.
- A page that failed in part isn't kept. Nor is one that had to leave something out because nobody answered in time: Google's button while Supabase is slow, or who sent somebody while the database is. Such a place puts `<NoCopy />` on the page.
- The ads page `/start` is one of two pages, by where the visitor comes from, so it has two copies (added later the same day). What an ad put in the address is read in the browser, by the page's own form.

**A minute old, or older when nobody asked.** A copy older than a minute is still handed out while a new one is drawn, one drawing a second at most. On a quiet day a visitor may see a page from hours ago. That is fine for the pages on www, because they change with a deploy or a variable in the dashboard, and either starts with no copies: the Worker's own number is in each copy's address. Log in and the start also go by a setting in Supabase, a page from somebody's link by the database, and the affiliates' kit by the month, so those are kept for ten minutes at most.

**A crowd at a page with no copy yet**, as in the first second after a deploy, waits for the first one's page instead of having it drawn two hundred times. Each looks at the cache every so often, for three seconds at most, because at Cloudflare one visitor's request can't wait on what another's started. A cache that hangs holds nobody up for more than half a second.

**Robots that look for a way in** ask for a few hundred addresses such as `/wp-login.php` or `/.env` in a row. They get two words, not our "not found" page.

`EXHBT_COPIES` set to `off` in the Worker's dashboard draws every page again, until it is taken out.

`npm run check:built` stands before each deploy. It reads the memory after asking for every page, and what forty drawings of one page leave behind, for six pages. Every public page has to come as a whole copy the second time. Robots and a press on a link have to get their own, and somebody with a cookie none. `e2e/edge-copies.spec.ts` holds the rule and the door.

**A new public page** needs its address in `PAGES` in `lib/edge-copies.ts`, or it is drawn for everybody, and both checks say so. It may go by nothing of the visitor's but what `copyOf` lets through.
