# Landing pages, each with an angle of its own

Status: accepted
Date: 2 Jan 2027
Amends: 0061 (where a split test sends people, and new accounts on the board), 0062 (who may have a name in `with`), 0064 (which pages have a finished copy).

Until now every link we sent out led to `/start`. There are seven more pages now, so that a link can suit the group it goes to, and so that we can see which page works best.

| Page | What it tests |
| --- | --- |
| `/go/roadmap` | Whether a free roadmap for a job gets more people going than a page about their project does. It asks for the job in its first screen, beside the example's radar. |
| `/go/cv` | Whether the CV is the way in: a CV says you can do it, an exhbt shows the work. |
| `/go/video` | Whether seeing it done is enough. The demo is in the first screen, and what it shows is written out under it. |
| `/go/final` | Whether a joke they know gets them in: their best work is called final_FINAL_v3.docx. A heap of badly named files, and any one of them becomes a page. |
| `/go/zoom` | Whether the work behind one line of a CV is worth a scroll. It falls into the line's full stop and comes out at the project. |
| `/go/gallery` | Whether their own name does it. It goes over the door of a small gallery as they type, and the last frame is empty. |
| `/go/trial` | Whether a week online with no card does it. They choose a day of the free trial and see what an employer sees on it, and that the day after the page no longer opens. |
| `/start` | Nothing. It is the ads page as it was, to hold the others against. |

They follow the new Home's switch (`EXHBT_HOME`), stay out of search and the sitemap, and nothing on the site links to them. The demo never plays by itself, and a phone fetches only the tall cut.

Each page with "Build your exhbt" on it, but for `/go/trial`, says beside the button that a paid plan puts an exhbt online and, while payments are closed, that nobody can buy one yet.

## The free trial's page

`/go/trial` is about the trial of decision 0069, and its sentences are in `lib/trial-words.ts`. The green button is still "Build your exhbt", because the days start at a press in Billing and a stranger has nothing to put online yet. The quiet link under it goes to Billing, for somebody who has. Beside both green buttons it says when the days start and what staying online costs, or that nobody can buy a plan yet.

The days are counted, "Day 1", and not dated, since strangers share a finished copy of the page. Day 1 is the day after the button is pressed. What an employer sees on the day after the trial is in the words of the site's own "Page not found" (`lib/not-found-words.ts`).

It is there only while `EXHBT_TRIAL` is on. While that is off, a link sent out before leads to `/start`, with the words of its address kept and `with=go-trial` or the affiliate's name on it (`adsPageFor`). `lib/edge-copies.ts` asks the same switch, so a copy from when the trial was on is handed to nobody, and the way to `/start` is never kept.

## Sending links

- To one group, one page: `exhbt.co.uk/go/cv`.
- To split people: `exhbt.co.uk/go`. Each visit gets `/start`, `/go/roadmap`, `/go/video` or `/go/final` by chance, each as likely as the next. The other four are left out because fewer pages reach an answer sooner. Nothing is stored in the browser, so somebody who presses the link twice may see two pages.
- `utm_source`, `utm_campaign` and `with` stay on the address. An affiliate's own name keeps its place, and that visitor counts for the affiliate and for no landing page.

Compare pages through `/go`. If one group gets `/go/cv` and another gets `/go/video`, the groups differ as well as the pages.

## The three that move

`/go/final`, `/go/zoom` and `/go/gallery` are a deliberate exception to DESIGN.md's Motion and Banned (Rory, 2 Jan 2027: landing pages "with like videos, animations", and "be hella imaginative"). They are the only three.

- **`/go/final`**: the files fall, lie on each other and can be dragged and thrown. One put in the viewfinder becomes a page: the shutter, its corners, the title rewritten from the file's name, then the graph. About two seconds after the heap is in view, if nobody has touched it, the first file goes in by itself, once.
- **`/go/zoom`**: the scroll drives one camera move, from a CV's full stop through 12,000 made-up planets to the project's graph and the page it is on. The full stop breathes until somebody scrolls.
- **`/go/gallery`**: the scroll walks through five rooms. The rooms are drawn on a canvas and the words in them are the page's own.

What holds on all three:

- With less motion asked for, without script and on paper, the page is whole and still. `/go/zoom` is also still without WebGL, when a phone takes the graphics card back, and in a window with no room for it. `/go/gallery` is a list where its labels would be too small to read.
- The page's own scroll is never held or changed. On `/go/final` a finger that starts on a file carries the file; anywhere else it scrolls.
- A name or a file's name typed there stays in the page. Nothing is sent or stored before they press the button, and then only a person's name goes, after the `#` of the address, which no server is sent. A file's name never goes.
- A script that draws stops when its picture is out of view or the tab is hidden.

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

| Share that starts now | Visits for each page | For the four in `/go` |
| --- | --- | --- |
| 5% | 1,471 | 5,900 |
| 10% | 686 | 2,700 |
| 20% | 294 | 1,200 |

Each page more in the split adds its own visits to that: all eight at 10% would need 5,500. To see only that one does twice as well takes under a third of that: 199 visits for each page at 10%. New accounts are rarer than starts, so they take longer. With a few dozen visits the board says "Too early to say", and it is.

## Adding one, and taking one away

Add a line to `LANDINGS` in `lib/landings.ts` and a page in `app/(front)/new/go/<name>`. The switch, the counts, the edge's copies and the board go by that list. `split: false` takes a page out of `/go` and leaves its own address working. To take one away for good, take out its line and its page: its old views stay in the table, and its address is a 404.

Tests: `e2e/landings-rules.spec.ts` with no page, `e2e/landings.spec.ts` in a browser.
