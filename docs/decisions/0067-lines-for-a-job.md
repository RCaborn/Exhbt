Status: built, and off for everyone (`EXHBT_LINES`). An admin can turn it on for themselves at `/admin/try`.
Date: 27 Dec 2026
Amends: 0049 (what the student sees on a job's page) and 0054 (one more part an admin can try first).

# Lines for a job

A student who applies for a job needs words for the CV and the form as much as a page to link to. They are kept short, as lines on a CV are.

## What it does

On the page they make for one job, under the link's own row, a student sees "Lines for this job": short CV lines written from their own live projects over what the advert asks for. They check them, change them where they stand and copy one card or all of them. Where no project shows something the advert asks for, the card says so, and a line of their own can go there.

- **Only the student sees them.** They are never in the page an employer gets, in the data sent with it, or in "See as a visitor".
- **A new link's lines are written by themselves,** once, when its page is first opened. A link that is already on waits for "Write my lines".
- **What a student has changed is theirs.** "Write them again" replaces the rest and leaves those cards alone, and Undo brings the old ones back.
- **Each project may answer, on the page or not.** A line from a project that isn't on the page says so, since an employer who opens the link won't find it there.

## How a line is written

Two calls to the site's one model (`lib/ai/job-lines.ts`). The first reads the advert and the projects and writes. The second reads every line against its project and mends or drops what it can't find there. Code then checks each line (`lib/jobs/lines.ts`): every figure and name in it is in the project, it is short enough, it opens with what was done, and what it says the advert asks for is in the advert's own words. A line that fails is left out. If the second call fails, the first one's lines are still held to those checks.

## What was measured

Before it was built, on 22 made-up adverts nobody had read, with a stronger model as the judge and each project's report beside it: 80 lines, of which 77 were true, 3 misleading and none false. 70 were clear on their card. 12 of 13 gaps were right. The projects were ones we knew, so only the adverts were unseen.

On 44 adverts that had been used while writing the requests, the version in the code gave 139 lines: 133 true, 5 misleading, 1 false. All 31 gaps were right. That isn't a fair measure, because the requests were improved on them.

So about one line in twenty still misleads a little, and only the student can tell. That is why the panel says "Check them before you send them."

Two things were tried and left out:

- **Shorter first lines.** With 24 words at most they were untrue more often, so up to 28 are allowed when the truth needs them.
- **Mended lines under a project's first.** Of 51 the second call had called wrong and then mended, 7 were still wrong or misleading. Of 71 it left alone, 2 were. So the mended ones go.

## Where they are kept

With the link, in the `ranking` column of `curated_links`, beside the reasons and the matches (`lib/store.ts`). They are read and written with the link and go with it, and that column is already the owner's alone: the public page's loader takes out what a visitor must not have (`lib/job-links.ts`). A table of their own would have needed a migration and a second read, and nobody asks for the lines without the link.

Whatever is read or saved goes through `readCards` (`lib/jobs/cards.ts`), which keeps only what a card may hold.

**The route stores nothing.** `POST /api/job-links/<id>/lines` answers with the lines, and the editor puts them in as a change of the link's page. So the student's words and the AI's are saved by one writer, in order, with the same Undo and the same "Saved". If the route stored them too, an answer that came while somebody was typing could write over their words. It is a route and not a server action because Next runs a page's actions one at a time: a save would wait behind a minute of writing.

A tab closed while the lines are being written loses that answer, and the next visit asks again.

## Limits

A person may ask ten times a day (`GOES_A_DAY`, `lib/jobs/lines-wire.ts`). A go is counted before the call, so that several at once can't pass the limit, and given back if nothing came. The day's limit on failed calls counts too.

## What is sent

The company, the role, the advert, and for every live project its published words and the text it was drafted from. Email addresses, UK phone numbers, student numbers and lines that look like passwords or keys are taken out of that text first (`lib/job-lines.ts`). A project with a graph that keeps its numbers back sends only its page. The privacy page says all this while the switch is on for everyone.

## What waits

- A founder's own try, on real job links.
- The privacy page's words need a founder's yes before the switch goes on for everyone (LAUNCH.md).
- Nobody has measured the lines with real students' projects.
