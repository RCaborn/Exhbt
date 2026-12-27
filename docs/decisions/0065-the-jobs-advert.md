# The roadmap takes the job's advert

Status: accepted
Date: 27 Dec 2026
Amends: 0003 (the builder's first step), 0062 (how a sender travels).

Affiliates' adverts tell students to paste a job advert and see which skills they're missing. The builder's first box took 300 characters and dropped the rest without a word, so the requirements, which adverts put near the end, never reached the AI. Whoever made a roadmap first also lost the affiliate's name on the way to an account.

## The first step

The job stays the one thing asked for. Under it is a second box, "Its advert, if you have one", for up to 8,000 characters.

- Several lines pasted into the job's box, or more than it takes, go whole into the advert's box, and a sentence between the two says so. A screen reader reads it out.
- The advert's first line becomes the job when it is short enough for a title and nobody has typed one. A web page's "Skip to main content" and a heading such as "Requirements" don't. A job somebody typed is never changed.
- Nothing is cut. Past a limit the box keeps everything and says by how much it is over, an advert's also what to leave out, and Continue stops there. The builder's other answers and a CV, pasted or uploaded, do the same, so none has the browser's own stop (`maxlength`).
- Only a link, in either box, stops Continue too. Nothing here opens it, so the AI would be guessing from the address.
- A roadmap for a different job starts with no advert.

`lib/roadmap/advert.ts` says which box a paste goes to, and `ROADMAP_INPUT_MAX` in `lib/ai/schemas.ts` has the limits. The advert is kept with the roadmap's other answers, so the database didn't change.

## What the AI is told

The advert goes after the job, between `<advert>` tags, with one more rule: what it asks for comes before the jobs data's list. Without one the request is the same to the letter as before, and so is the hash that finds a roadmap made earlier. Project ideas are written from the roadmap's skills, which already come from the advert, so they aren't sent it again.

How much better a roadmap is with an advert hasn't been measured, because that costs money.

## Whoever sent them

The name goes on in the address through the builder, the roadmap, the form before the ideas and the link in the roadmap's email, to the new account. Choosing a plan logged out takes it along too. It is still kept nowhere in the browser.

Somebody who came by an affiliate's link has one line more on Home, under the button: "Or paste a job advert and see which skills you're missing". It lies on the glass with the button and moves nothing. Nobody else sees it. `/with/<name>/advert` counts as the affiliate's link does and goes straight to the builder, which says over its first step who sent them and what that person gets, as Home does.

`e2e/roadmap-advert-rules.spec.ts` holds the rules, and `e2e/roadmap-advert.spec.ts` pastes an advert and follows a sender's name to Billing.
