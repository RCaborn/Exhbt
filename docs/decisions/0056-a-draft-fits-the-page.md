# 0056: A draft fits the page as it comes

**Status:** decided 24 December 2026, on Rory's rule for the test projects: "if the answer is no... we must make it worth the investment!"

## What was wrong

Nine made-up students each gave the site one piece of real-looking work. Claude Haiku answered the app's own request for each. All nine drafts ran past the page's 200 words (201 to 239), so the first thing a student saw after our AI had written the page was a red count and "Trim something before you publish". One also had a skill of four words, which can't be published either.

The prompt asks for about 150 words and never more than 200. A model can't count its own words, and the parts' own targets add up to more than the page.

## What we do

`lib/ai/draft-fit.ts` leaves things out of a new draft until it can be published. It is code, with no AI and no cost.

- It leaves out whole things only: a sentence, a finding, a note. No sentence is cut or joined.
- It stops as soon as the page fits. A draft that fits is not touched.
- What the page says twice goes first: a finding with the same numbers as the last box, and an aim under a title that already asks the question. A hypothesis stays.
- Then, in order: the steps' own sentences, longest first; the line for cards, on a page told as a story, which doesn't print it; what comes next, past its second sentence; the findings past the second; the steps' notes; the line under the title, but never the sentence the gap is marked in; what comes next, past its first; the conclusion; the turn's sentence.
- Where a finding has to go, it is the one that adds least: one that repeats the last box goes first, and one that says how sure the result is (a p value, a margin, "could be chance") stays longest.
- A finding that only says the last box again is left out, even when there is room: it has no figure of its own, at most one new word, and no word that limits the claim, such as "about" or "self-reported" (`saysAgain` in `lib/ai/draft-answer.ts`).
- A skill over three words is left off.

## The order, turned round (25 December 2026)

The first version cut from the end of the page, so the first things to go were the limits, the p value and the conclusion, while the line for cards kept up to 21 words on pages that never print it. Twelve made-up readers, three of them employers, then compared our pages with a free chatbot's page of the same work. All twelve looked for exactly those things, and all of them preferred the page that had them. With the new order eight of the nine drafts keep a sentence on what limits the work (the ninth is a costume, and says what its maker would do differently), and the four whose reports test their result keep the outcome of that test.

A card or a link's preview still needs one line. Where a story has no line for cards, it uses the last box, which says what was found.

The page's limit is as it was (decision 0030), for people and for the AI.

## What it may claim (25 December 2026)

Some of those drafts said a little more than their reports did, and a reader who knows the subject sees it at once. The request (`lib/ai/exhbt-draft.ts`) now asks for these too:

- A result the report says could be chance is printed with those words, and a comparison the report calls misleading isn't printed at all.
- Who did what, as the report has it. Records somebody else made were read and never "collected", and where two things were changed together the result names both.
- A test is named with its result or left out. "A paired t test was run" reads as if it had passed.
- A step's note can say what made the work safe, fair or allowed.
- Skills are ones the person used themselves, with the tools, tests and methods first.

Code checks none of these, so the student's own look before publishing still matters.

## When a picture joins it

The picture picked from the student's file arrives after the draft, with a caption. If that takes the page past its words, the same cut runs once more (`app/api/exhbts/[id]/figure/route.ts`), and only while every part is still as the AI wrote it. Once somebody has typed in the project, nothing takes words out of it.

## When a graph joins it (26 December 2026)

A graph drawn from the person's files arrives after the draft too. Nine made-up students were put through the whole of it, and three of them then couldn't publish: the plain table a drawn graph keeps of itself counted as words, every reading in it included.

- A drawn graph's readings ("£1,965", "1:03", "44 of 396 (11%)") aren't counted, as the values of every other kind of graph never were. Its title and its names are. In a table somebody typed, every cell still counts (decision 0011).
- If the graph's words still take the page past its limit, the same cut runs once more, and only while every part is as the AI wrote it. The line under the page says how many words went, and Undo brings them back with the old chart (`lib/exhbt/graph-in.ts`). Once somebody has typed in the project, nothing takes words out of it.

## Not done here

The graph's own labels count towards the 200 words, as every word on the page does (decision 0009). On one of the nine they take 44. Whether they should is a question for both founders.
