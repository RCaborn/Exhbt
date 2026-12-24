Status: proposed. Built behind a switch that is off. Turning it on is Rory and Alex's decision.
Date: 23 Dec 2026
Amends: 0026 (its "The numbers to check") and 0028 (a flowchart's step can be marked as the person's own). Uses the names in 0044.

# A folder of projects becomes drafts you check

Rory asked for a way to add "a folder or multiple files", and said "G is good" to the picture this follows: a folder on the left, one pile for each project, one button, and drafts in outline on the person's exhbt. Neither founder has read the details below.

Most students keep a folder for each module, with six versions of the same report in it. Adding a project one file at a time asks them to remember which one was final. Here they pick the folder, their browser sorts it into one pile for each project, and one press writes a draft of every pile they left ticked. They check each draft and publish the ones they want.

## What we decided

**The browser sorts the folder.** No AI sorts it, and nothing is sent until the person presses Draft. The page names the files each project will send. From a data file only its column headings and number of rows go, never the rows.

**One press makes drafts and never publishes.** They are written one at a time. A file is stored only once its project exists, so a draft that fails leaves nothing behind.

**Every number the AI wrote waits for the person.** Before this, only a number we couldn't find in their files did. Now each one is on the list beside the line it came from, and a graph's numbers are ticked together. A draft with no numbers waits to be read. This holds for every new AI draft once the switch is `on`, not just a folder's. `EVERY_NUMBER_WAITS` in `lib/exhbt/numbers.ts` goes back to the old rule.

**"Mine" is the person's own mark.** On group work they tap the steps they did. The flowchart draws those on the look's highlight with the word Mine, and its heading says "we" where it said "I". Employers see it. The AI is never asked who did what. All steps marked is drawn as none, because someone who did everything did it alone. The first time only some are marked, a draft also asks the person to check its words, since the AI wrote "I" throughout.

**An unfinished draft looks unfinished.** On the person's exhbt it has a dashed line round it and a count of the numbers left, then a tick. Where a look lists projects in rows, and on Free, the same thing is said in words. `thingsLeft` in `lib/exhbt/numbers.ts` is the one answer to what is left, and the tiles, both editors and the publish step all read it. Visitors get published copies only, so none of this reaches them.

## The switch has three places

`EXHBT_FOLDER` is a runtime variable on the Worker, never in `wrangler.jsonc`, whose variables every deploy resets. The rule is `lib/folder/switch.ts`.

- **Not set, or anything but the two words below.** Nothing anyone sees changes. Three mends to the draft route are live for everyone: one draft at a time for each person, a limit of two minutes for the AI, and a reason on every refusal. A repeated request finds its first draft only where the start or the folder is open. A number written without its nought (.62) is now read as 0.62 in every draft, where it was read as 62.
- **`quiet`.** `/exhbts/new?start=folder` works for anyone who has the address, and nothing links to it. Its drafts follow the new rules, and the privacy page says what the page reads, sends and keeps.
- **`on`.** The chooser and an empty exhbt lead there, every AI draft follows the new rules, and a project's flowchart offers "Mark your steps".

`/api/health` reports it as `folder`. In development `/dev/folder?set=on` stands in for the variable in one browser.

## What we turned down

- **Sending the folder to be sorted.** "Nothing leaves this device until you press Draft" would be false.
- **The browser's newer folder picker** (`showDirectoryPicker`). Firefox and Safari don't have it, and it refuses Downloads and Desktop.
- **Several drafts at once.** Each could be paid for and then refused by the plan.
- **Counting a draft before the AI has answered.** A phone that locks half-way would cost someone a draft they never got.
- **A second list for the numbers we did find.** Some twenty files would need both lists.
- **A "group work" tick on each pile.** Tapping a step already says it.
- **A mark on each box in the editor.** On a phone the two buttons on a box crowd it already.
- **Taking people's names out of what is sent.** It means guessing, and a wrong guess spoils the report. The privacy page says names stay in.

## Limits

The folder's own are in `lib/folder/limits.ts`. How many drafts and projects someone may have is their plan's, in `lib/entitlements.ts`, and none of those figures moved. How long a draft may take is in `lib/draft-wire.ts`. The cap on drafts from one connection (`lib/drafting.ts`) now counts accounts, so a folder of several projects is one.

## How it is held

- Sorting and reading: `folder-sort`, `folder-read`, `folder-shared`.
- The page, and what the browser sends: `folder-drafts`, `folder-words`.
- The draft route: `folder-server`, `draft-one-at-a-time`.
- What is left to check: `numbers-to-check`, `numbers-to-check-rules`.
- What people see: `draft-tiles`, which also reads the page a stranger's browser is sent, and `mark-steps`.
- The legal lines: `folder-privacy`. Off, the page is today's word for word.

Each is `e2e/<name>.spec.ts`.

## What was tried

The sort is often wrong, and the page has to sound that way.

| Folders | Result |
|---|---|
| The one in the picture | exact |
| Nine made-up ones, final rules | 33 of 40 projects exact. 128 of the person's 135 files placed. 1 of 150 other people's files let in, 20 asked about |
| Seven real ones, an earlier version | 30 of 146 projects exact. 144 of 169 files placed. 11 of 114 let in |

The first two rows flatter it, because the rules were written with those folders in view. The final rules have met no real folder. It does worst on folders of many small exercises, and on a dissertation spread over several folders. So the person can move, join, split and leave out files before anything is sent.

Not tried: a real phone, Windows, Safari, a folder kept in OneDrive or iCloud, a real AI draft from a folder, and the database's side of holding one draft at a time. Nobody has timed a batch.

## What waits

Before it is on:
- **What a folder gives someone on Free.** With payments closed nearly everyone is on Free. As its figures stand, this would show people several projects and draft few of them or none. A founder's to decide.
- A founder agrees that every number has to be ticked before publishing, and that employers see "Mine".
- A founder and a solicitor read the privacy page's new lines. `LEGAL_UPDATED.privacy` in `lib/legal.ts` moves to the day the switch first moves.
- A short data protection assessment, and a line in a record of processing. A folder of group work holds other people's names.
- Someone runs it on the preview site with a real folder and a real phone.

When the themes are merged, the draft route has to call `startPageOnNew(userId)` just before `createExhbt`, as every other place that makes a person's first project does. It isn't in this tree yet.

Later: an unfinished project's graph drawn hollow and its numbers boxed on the tile, as the picture has them, once the new graphs are in. Dates from inside Word and PowerPoint files, zip files, pictures and scans, and carrying on after the page is closed.
