Status: built, and off for everyone (`EXHBT_LINES`). An admin can turn it on for themselves at `/admin/try`.
Date: 27 Dec 2026
Amends: 0049 (what the student sees on a job's page) and 0054 (one more part an admin can try first).

# Lines for a job

A student who applies for a job needs words for the CV and the form as much as a page to link to. They are kept short, as lines on a CV are.

## What it does

On the page they make for one job, under the link's own row, a student sees "Lines for this job": short CV lines written from their own live projects over what the advert asks for. They check them, change them where they stand and copy one card or all of them. Where no project shows something the advert asks for, the card says so, and a line of their own can go there.

- **Only the student sees them.** They are never in the page an employer gets, in the data sent with it, or in "See as a visitor".
- **A new link's lines are written by themselves** when its page is opened. If they don't come, or the tab is closed before they do, the next visit asks again. A link that is already on waits for "Write my lines".
- **What a student has changed is theirs.** "Write them again" replaces the rest and leaves those cards alone, and Undo brings the old ones back.
- **Each project may answer, on the page or not.** A line from a project that isn't on the page says so, since an employer who opens the link won't find it there. So does one from a project that has been taken down since.

## How a line is written

Small calls to the site's one model (`lib/ai/job-asks.ts` for the first, `lib/ai/job-lines.ts` for the others):

1. **The advert,** beside the projects' pages. What does it ask for, which of that must somebody have already, and which projects show it? Code drops what isn't in the advert and puts the rest in the advert's own words. It also picks the projects to write for: those on the page, then those that show most, six at most.
2. **Each project's lines,** one call a project, side by side. If the advert says somebody must have a thing and no page seems to show it, this call looks for it in the project's own files, so the student isn't told of a gap that isn't one.
3. **A last look at them,** one call a project, with that project in front of it and what the writer noted that a reader has to be told. It mends a line, doubts it or takes it out.

Code then checks each line (`lib/jobs/lines.ts`): every figure and name in it is in the project, it is short enough, it opens with what was done, and what it says the advert asks for is in the advert's own words. A line that fails is left out. A doubt the project has about its own result, such as that it could be chance, stays in: where the last look takes it out, the line as it was first written stands. And no line may call a result chance where the project says nothing of the kind. A project that isn't on the job's page has a card only when it answers something the advert asks for. If a last look fails, its project's lines are still held to those checks. If a project's lines don't come, that project alone goes without.

**Why not one large question.** It was two at first, one that wrote for every project and one that read it all again. Every test passed, because the stand-in for the AI answers at once. The first paid check of the real one (27 December) cut off 4 of 12 answers: it thought for 7,000 to 12,000 tokens before it wrote a word, and the room was 12,000. Small questions stay far from that, and the wait is shorter, because the projects no longer wait for each other. The calls about one project think at "low", since the lines were as true and as clear so as at "medium". Measured as they go out, the same evening: 18 of 18 answers whole. The largest took 2,650 tokens of 12,000 for the advert, 7,105 of 21,000 for the last look and 4,341 for one project, whose room went up from 12,000 to 14,000 for it.

## What was measured

Twice, each time on 22 made-up adverts nobody had read, with a stronger model as the judge and each project's report beside it. The projects were ones we knew, so only the adverts were unseen.

| | Lines | True | Misleading | False | Clear on their card | Gaps that were right |
|---|---|---|---|---|---|---|
| Before it was built | 80 | 77 | 3 | 0 | 70 | 12 of 13 |
| As built, in small calls | 105 | 98 | 6 | 1 | 91 | 16 of 16 |

The second count showed that a doubt could get lost and that projects off the page got weak lines. With both mended, the same 22 adverts gave 108 lines: 100 true, 7 misleading, 1 false, and none lost its doubt. That isn't a fair measure, because those adverts had been read by then.

So about one line in fifteen still misleads a little or is wrong, and only the student can tell. That is why the panel says "Check them before you send them."

Three things were tried and left out:

- **Shorter first lines.** With 24 words at most they were untrue more often, so up to 28 are allowed when the truth needs them.
- **Asking the last look to write a missing doubt in.** It then called results chance in projects that say nothing about chance, and 93 of 106 lines were true. So it only keeps a doubt that is there.
- **Mended lines under a project's first.** Of 51 the second call had called wrong and then mended, 7 were still wrong or misleading. Of 71 it left alone, 2 were. So the mended ones go.

## Where they are kept

With the link, in the `ranking` column of `curated_links`, beside the reasons and the matches (`lib/store.ts`). They are read and written with the link and go with it, and that column is already the owner's alone: the public page's loader takes out what a visitor must not have (`lib/job-links.ts`). A table of their own would have needed a migration and a second read, and nobody asks for the lines without the link.

Whatever is read or saved goes through `readCards` (`lib/jobs/cards.ts`), which keeps only what a card may hold.

**The route stores nothing.** `POST /api/job-links/<id>/lines` answers with the lines, and the editor puts them in as a change of the link's page. So the student's words and the AI's are saved by one writer, in order, with the same Undo and the same "Saved". If the route stored them too, an answer that came while somebody was typing could write over their words. It is a route and not a server action because Next runs a page's actions one at a time: a save would wait behind a minute of writing.

A tab closed while the lines are being written loses that answer, and the next visit asks again. Cloudflare gives the first one 30 seconds more. If it takes longer it is cut off there, its go stays used, and nobody writes down what it cost.

## Limits

A person may ask ten times in 24 hours (`GOES_A_DAY`, `lib/jobs/lines-wire.ts`), the asks a new link's page makes by itself among them. A go is counted before the call and the count is looked at again, so that several at once can't pass the limit. It is given back if the calls failed, and kept if they answered with no line that could be used. The day's limit on failed calls holds too, with a count of its own: a new link asks by itself, so lines that fail never stop somebody making a job link.

## What is sent

The company, the role, the advert, and for every live project its published words and the words of the files and notes it was drafted from. Email addresses, UK phone numbers, student numbers and lines that look like passwords or keys are taken out of those first (`sendable`, `lib/jobs/line-project.ts`). A student number is known by the words beside it, by the heading over it or next to it in a sheet, or by standing in a file's name. One alone on a cover page stays, and so can one in a table of a Word file, because code can't tell it from a result. A project with a graph that keeps its numbers back, on the live copy or the one being changed, sends only its page. The privacy page says all this while the switch is on for everyone, and the terms say when it is sent.

## What waits

- A founder's own try, on real job links.
- The privacy page's words need a founder's yes before the switch goes on for everyone (LAUNCH.md).
- The note over the link can still say "No project shows Tableau" above a line that says the student used it. The note is made with the link, from the projects' pages, and the lines read their files too.
- A release from before the lines doesn't know them. If the site ever goes back to one, the first change to a job link drops that link's lines for good, so copy `curated_links.ranking` first.
- Nobody has measured the lines with real students' projects.
