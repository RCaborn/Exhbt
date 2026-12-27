Status: accepted
Date: 27 Dec 2026
Amends: 0051 (What is an exhbt and How to read an exhbt are drawn for each request, and no longer kept by Next).

# Strangers get finished copies of the public pages

On 27 December 2026 pages on the live site failed with Cloudflare's "Error 1102: Worker exceeded resource limits". Asked one after another without a pause, Home failed 11 times in 30. A plain file such as robots.txt failed with it once the Worker was in that state, so everybody who was asking at that moment was hit.

Measured on the built Worker, on a developer's machine:

| What | Memory |
|---|---|
| The program at rest, once its text is held at one byte a letter (RCaborn/Exhbt#116) | 49 MB |
| After 80 drawings of Home in a row, before the engine tidies up | 142 MB |
| What each drawing of a page Next keeps leaves for good (legal pages, the two guides, "not found") | 0.08 to 0.21 MB |
| What each drawing of any other page leaves for good | 0.006 MB |
| Cloudflare's limit | 128 MB |

Nothing in our code holds on to that memory. For a page Next keeps, Next opens streams it never closes ([opennextjs-cloudflare issue 1455](https://github.com/opennextjs/opennextjs-cloudflare/issues/1455)). For the rest the engine only tidies up late, and a Worker can't ask it to. Others see the same on the live network ([issue 1381](https://github.com/opennextjs/opennextjs-cloudflare/issues/1381)).

**No page is made by the build and kept by Next.** `dynamic = "force-dynamic"` in `app/layout.tsx` covers every page, "not found" too. Nothing is lost by it: the live site has nowhere to keep Next's pages, so it made them again for every visitor anyway.

**A stranger gets a copy.** `worker.mjs` is what Cloudflare runs. It hands out a finished page from Cloudflare's cache, which costs no drawing, and sends everything else to the site. The rule is `lib/edge-copies.ts`:

- The public pages on www, with the example's looks and an affiliate's name in the address, and the first screens of Log in and the start on app.
- Only without a cookie of ours. Somebody signed in, a founder with a pass and an admin trying a part get their own page, drawn for them.
- Never a person's own address. What they change or take down has to show at once.
- Search engines and link previews are drawn for, because Next puts a page's title and picture somewhere else for them.
- A copy is drawn from a request of our own with nothing of the visitor's in it, so nobody can put words into the next visitor's page.
- A page that failed in part isn't kept.

**A minute old, or older for one person.** A copy older than a minute is still handed out while a new one is drawn. On a quiet day that one visitor may see a page from hours ago. That is fine, because these pages change with a deploy, and a deploy starts with no copies: its own number is in each copy's address.

**Robots that look for a way in** ask for a few hundred addresses such as `/wp-login.php` in a row. They get two words, not our "not found" page.

`EXHBT_COPIES` set to `off` in the Worker's dashboard draws every page again, until it is taken out.

`npm run check:built` holds all of it before each deploy: the memory after asking for every page, what forty drawings leave behind, and that a second visitor gets a copy and somebody with a cookie doesn't.
