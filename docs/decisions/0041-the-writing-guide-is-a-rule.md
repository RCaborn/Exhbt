Status: accepted
Date: 22 Dec 2026
Amends: `AGENTS.md` (its line on words, which pointed at the older writing skill). The older skill, `.claude/skills/anti-ai-slop-writing`, stays, and the new guide wins where they differ.

# The writing guide is a rule for every word

On 22 Dec 2026 Rory chose a writing guide, Peter Yang's "No AI slop" (MIT), and said: "Let's use this throughout all wording!" and "Make it a rule throughout". It is in `.claude/skills/no-ai-slop/`, unchanged: `SKILL.md` has the rules and `eval.md` the checks.

## What it covers

Everything written for Exhbt: the site, the app, emails, what the AI writes, docs, commit messages and pull requests. Legal wording and decision 0038's approved wording about Alex McNeil keep their meaning.

## The check

`npm run check:words` runs in `npm run check` and in CI. It reads the text in `app/`, `components/` and `lib/` and fails on:

- a banned word or phrase from `lib/ai/house-words.json`, the only list of them the check uses;
- an em dash, or an exclamation mark (the guide doesn't mention exclamation marks; the house style does);
- a short question answered in the same string;
- a prompt that writes sentences without the house style, or a file in `lib/ai/` that calls the AI and isn't on the check's lists.

It can't judge contrasts, colon reveals, empty adverbs, puffery or rhythm. It doesn't read docs, commit messages, CSS or pictures, and it misses a question whose answer is in a separate string or a link. Whoever writes and reviews has to look for those. The script's header has the full list.

## The AI's prompts

`HOUSE_STYLE` in `lib/ai/house-style.ts` is the guide's short form. Prompts that write sentences carry it: the draft, the rewrite, the project ideas and the roadmap. The portfolio's intro and the job match get it in the bio rule's branch, and the check allows for those two until then.

Two prompts don't carry it. Transcription copies a file word for word. The figure pick writes a caption and one or two sentences of alt text, which people using a screen reader hear, and it was left out on purpose. The caption may use only words and figures printed on the page, and the alt text only describes the picture. The prompt already asks for plain British English and no hype. The house style also tells the AI to cut a sentence that would fit another person, and a pick with no alt text is dropped, so the exhbt could lose its figure.

## Lines kept

Rory agreed these by name, so they stay as they are until Rory decides on each:

- "A CV says it. An exhbt shows it."
- "Free to start. Pay to put it online."
- "Level up next"
- "In the bag"
- "Can you trust it?"
- "Already finished a project?"

## Not tried

- No model has read the new prompt words yet. A run against the real AI costs money and needs Rory's yes, so nothing shows yet how they change a draft.
- The draft eval still marks tone against the older skill's list.
- The check was proved on planted faults and near-misses, and on the words as they were before this change, where it found seven lines in the product and the prompts without the house style. Nobody has used it day to day yet.
