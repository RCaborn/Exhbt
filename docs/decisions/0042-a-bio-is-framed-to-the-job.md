Status: accepted
Date: 22 Dec 2026
Amends: 0016 ("Suggest an intro" drafted one intro of up to 60 words; it now offers three short lines) and `docs/phase-2.md` section 8 (a job link's suggested intro was up to 40 words). A person's own intro keeps its limit.

# A bio is framed to the job

Rory, 22 Dec 2026, on the suggested bios: "could they be shorter and snappier!" And: "for specific job roles on max, we should be framing bio towards each job desc and how the projects relate! that should be a rule... for others on the normal, it should be tailored to the job role desired or industry given in road map or asked in the onboard!"

## The rule

- **Suggest an intro** offers up to three lines to pick from. Each is one sentence of at most 14 words, and leads with the work that matters most to the job or industry they want.
- **A job link's intro** is at most 24 words, in one or two sentences: the finding that matters most to that job description, then what the next picked project found. The projects relate to the job by which findings are chosen and their order; the intro never says that they do. Each reason is at most 14 words: what that project found or did that bears on one thing the description asks for.
- Both use only the person's facts, in the project's own terms: work is never reworded to sound closer to the job, a rise that fell back is told with the fall, and an unclear result is called unclear. Neither claims a fit or an interest, calls them by the title they want, or hints at a gap.

## The job or industry

It is what they told us in the portfolio builder, else their newest roadmap's job, else their page's "Looking for" line, else we ask (`lib/aim.ts`). It is kept in `profiles.portfolio_layout`, with no migration. A save from an older tab that sends none keeps the stored one.

It is private: the store takes it off the profile public pages read; only `getOwnPortfolioProfile`, for the owner's builder, has it.

## Where it is asked and shown

- **Suggest an intro** opens a popover in the editor (a sheet on a phone) and a panel under the field in the step builder. When something says what they want, it writes at once and shows "For: …" with Change; else it asks first. A line goes in only when it is pressed, and Undo takes it back. Opened again, it shows the last lines and spends none of the day's ten.
- **The first-run strip** asks first in step 2, only when nothing said as the page loaded. Once given, it is ticked and named. Next offers it once, so nobody is held there, and it never brings the strip back to someone who has finished.
- A job read from their roadmap or their page is not saved as one they told us, so a newer roadmap still counts.

## The checks

`lib/ai/line-checks.ts` drops a suggested line with a figure the facts don't have, an exclamation mark, a word our writing guide bans (unless it is in their facts), more than one sentence, too many words, a claim that they fit the job, want it or are interested in it, or the title they want. "Halved", "a third" and "twice" are figures too: the facts must give the same ratio, in words or as a percentage. No sentence is cut to fit.

A job link's words are held to the figures, the exclamation mark, the length and the claims, and its intro to the role's title. An intro may say how many projects there are ("two of these projects"). What fails gives way to the skills the exhbt shares with the description. A skill of one or two letters counts only where the description writes it on its own, so "R" isn't found in "R&D". Banned words aren't checked there: the description's own word may be one.

Since 25 December 2026 each project also goes with its steps (what the person did, with each step's note) and, where others worked on it too, with the person's own part. The page prints a project's result large just below the line, and twelve made-up readers called a line that gave the result again a waste of the best place on the page. So the line now says what the results don't: what the person did and how. In a group's work only their own part is "I". Nine made-up students later, every first line does: "I checked every hole in eight oak bee hotels each Sunday."

An unpublished exhbt with no summary isn't sent: it may be a roadmap idea, not work done. A published one always is, with the line under its title when it has no summary.

## Tried on Haiku

On 22 Dec 2026 Haiku was given these instructions for made-up students and adverts: 13 cases, nine at a time, in five rounds, through a helper and not the site's own paid call. Of 75 short lines, 72 passed the checks. The other three were too long, and one of those also claimed "two years" nobody had given, which the check on figures catches at any length. The first wording for job links bent one finding: a test of whether shoppers found the tills came back as "measured how people move through a space". The rules on a project's own terms, half findings, what a figure counts and joining two projects were added after that, and nothing was bent in the four rounds since. One slip is left: "at 40% it failed" can come back as "40% failed".

## Not tried

"Write more" doesn't tell the AI which lines were shown, so some can come back; when all of them do, the panel says so. The site's own call hasn't been run with these instructions. The room for its answer was measured on the old prompt. Claims and titles are matched by lists of words, so one put in an unusual way can pass, and the person still chooses. On a job link nobody does before the page is live, though the intro can be edited.
