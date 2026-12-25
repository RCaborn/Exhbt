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
- A skill over three words is left off.

## The order, turned round (25 December 2026)

The first version cut from the end of the page, so the first things to go were the limits, the p value and the conclusion, while the line for cards kept up to 21 words on pages that never print it. Twelve made-up readers, three of them employers, then compared our pages with a free chatbot's page of the same work. All twelve looked for exactly those things, and all of them preferred the page that had them. With the new order eight of the nine drafts keep a sentence on what limits the work (the ninth is a costume, and says what its maker would do differently), and the four whose reports test their result keep the outcome of that test.

A card or a link's preview still needs one line. Where a story has no line for cards, it uses the last box, which says what was found.

The page's limit is as it was (decision 0030), for people and for the AI.

## When a picture joins it

The picture picked from the student's file arrives after the draft, with a caption. If that takes the page past its words, the same cut runs once more (`app/api/exhbts/[id]/figure/route.ts`), and only while every part is still as the AI wrote it. Once somebody has typed in the project, nothing takes words out of it.

## Not done here

The graph's own labels count towards the 200 words, as every word on the page does (decision 0009). On one of the nine they take 44. Whether they should is a question for both founders.
