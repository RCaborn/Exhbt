# Landing pages, each with an angle of its own

Status: accepted
Date: 2 Jan 2027
Amends: 0061 (where a split test sends people, and new accounts on the board), 0062 (who may have a name in `with`), 0064 (which pages have a finished copy).

Until now every link we sent out led to `/start`. There are three more pages now, so that a link can suit the group it goes to, and so that we can see which page works best.

| Page | What it tests |
| --- | --- |
| `/go/roadmap` | Whether a free roadmap for a job gets more people going than a page about their project does. It asks for the job in its first screen, beside the example's radar. |
| `/go/cv` | Whether the CV is the way in: a CV says you can do it, an exhbt shows the work. |
| `/go/video` | Whether seeing it done is enough. The demo is in the first screen, and what it shows is written out under it. |
| `/start` | Nothing. It is the ads page as it was, to hold the others against. |

They follow the new Home's switch (`EXHBT_HOME`), stay out of search and the sitemap, and nothing on the site links to them. The demo never plays by itself, and a phone fetches only the tall cut.

Each page with "Build your exhbt" on it says beside the button that a paid plan puts an exhbt online and, while payments are closed, that nobody can buy one yet.

## Sending links

- To one group, one page: `exhbt.co.uk/go/cv`.
- To split people between all four: `exhbt.co.uk/go`. Each visit gets one of them by chance, each as likely as the next. Nothing is stored in the browser, so somebody who presses the link twice may see two pages.
- `utm_source`, `utm_campaign` and `with` stay on the address. An affiliate's own name keeps its place, and that visitor counts for the affiliate and for no landing page.

Compare pages through `/go`. If one group gets `/go/cv` and another gets `/go/video`, the groups differ as well as the pages.

## What is counted

**Starts.** "Which page gets people started?" on `/admin` has a line for each page (decision 0061). On `/go/roadmap` a start is a job handed to the builder. On the others it is a press that opens `/build`. They are different things to ask of somebody, so read the roadmap's starts beside its new accounts.

**New accounts.** A landing page's links carry its name (`with=go-cv`) as an affiliate's do, and no affiliate can have a name that begins with `go-`. When an account logs in for the first time with such a name, one `landing_signup` event is kept: the page and the hour, no user id. It works with affiliates off, leaves out a browser that asks not to be tracked, and can't stop a log-in. The privacy page says so.

## What the counts can't know

- Views and presses are sent by a script, so a browser without scripts is in neither. Its new account still counts.
- Somebody who comes back another day by another address has lost the page's name, and so has somebody who opens our email's link more than two minutes before they finish logging in.
- A second log-in with the same link within two minutes of the first counts twice. We keep nothing that would tell them apart.
- `/start` carries a name only when `/go` sent the visitor, while its views are everybody's. So the board gives its new accounts as a count "by `/go`" and leaves it out of the sentence about shares.
- No account id is kept, but the row sits beside that hour's `signup_completed` in the same table. In a quiet hour somebody with access to the database could guess whose it was, as with 0061's.

## How many visits a split needs

To see that one page gets half as many people again started as another (80% power at 5%, `visitsNeeded` in `lib/board/weeks.ts`), each page needs:

| Share that starts now | Visits for each page | For all four through `/go` |
| --- | --- | --- |
| 5% | 1,471 | 5,900 |
| 10% | 686 | 2,700 |
| 20% | 294 | 1,200 |

To see only that one does twice as well takes under a third of that: 199 visits for each page at 10%. New accounts are rarer than starts, so they take longer. With a few dozen visits the board says "Too early to say", and it is.

## Adding one, and taking one away

Add a line to `LANDINGS` in `lib/landings.ts` and a page in `app/(front)/new/go/<name>`. The switch, the counts, the edge's copies and the board go by that list. `split: false` takes a page out of `/go` and leaves its own address working. To take one away for good, take out its line and its page: its old views stay in the table, and its address is a 404.

Tests: `e2e/landings-rules.spec.ts` with no page, `e2e/landings.spec.ts` in a browser.
