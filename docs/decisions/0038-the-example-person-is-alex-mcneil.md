Status: accepted
Date: 17 Dec 2026

# The example person is Alex McNeil

The site's example portfolio, shown whole at `/demo` and pictured on Home, What is an exhbt, the universities page, the employer guide and Add an exhbt, belonged to a made-up person. It now belongs to Alex McNeil, who is real. Alex approved the draft, and its words go in as they are.

## What is real and what is made up

Three things about Alex are stated as facts, and they came from the founder: the name, a first-class degree in physics, and the University of St Andrews. Everything else is made up to show what an employer sees: the four projects, their numbers and dates, the checks and their ticks, the target job and the levels on Home's skill radar, and the address. No real lab, facility, telescope, mission, survey or company is named.

The portfolio has no intro, no location, no "Looking for" line and no about tile, so the page draws none of them. Two lines were offered only with Alex's yes, the "Looking for" line and the intro. They are not part of this change.

The site never says, in its own voice or in Alex's, that the made-up work is real or checked. No page uses a pronoun for Alex, and neither do the comments about the example.

## The notes

Each place the example shows says what is real and what is made up, in the words Alex approved. The ones passed as props are `demoNotes` in `lib/exhbt.ts`; the rest sit where they show. Only the demo's own places pass them. Never make one a component's default: the same components draw real people's pages.

- **Beside every set of ticks.** The exhbt page's "Can you trust it?" ticks and the tick line under the best piece of work on the portfolio home each take a note (`checksNote` on `ProjectView` and `PortfolioHome`, off unless passed), drawn just above the ticks in the same part. The demo passes it wherever they show: `/demo` and each `/demo/<slug>`, Home in every look, the guide, What is an exhbt, the universities page and Add an exhbt. In the picture put together as it is scrolled into view (decision 0036) the note belongs to the ticks' part, so it arrives with them. With the note above them, Home's ticks stand nearer the picture's end, so from 64rem they draw lower on the screen than the other marks: in Safari's engine, drawing from 144px up left two of them part-drawn with the picture's end on the screen (decision 0036). On a phone, Home's picture is a cropped window no one can scroll, so after each press, and again when the window or its page changes size after one, the window is moved so that it shows no ticks with their note cut off above (`ExampleMark`).
- **Beside each picture, and in its label.** A picture is inert and hidden from screen readers, so its label ends with a note too.
- **On the skill radar.** Its note says the target job and the levels are made up.
- **In search results and link previews.** The descriptions of `/demo` and `/demo/<slug>`, and the preview card's line, say what is made up.

`e2e/example-notes.spec.ts` checks the notes word for word and that each set of ticks has one beside it. In Home's cropped window it checks every move between the parts at 412 wide, and a press followed by a phone turned or a window narrowed, at the two sizes where that once cut the note off.

## Only approved words name Alex

The exhbt page's sidebar makes two phrases from the first name that were not in the draft: its label, which screen readers read ("About Alex and this work"), and its button back to the portfolio ("All of Alex's work"). So every place that draws the example's exhbt page passes `sidebarLabels="plain"` to `ProjectView`, which says "About this work" and "All the work", the words a page with no name uses. The name, the headline and "Confirmed by Alex" stay: they are in the draft. A person's own page never passes it. `e2e/example-notes.spec.ts` checks the plain words on each of those pages. If Alex approves the two named labels, the example can stop passing it.

## The address

The example address is alex-mcneil.exhbt.co.uk. "alex-mcneil" is in `CLAIM_RESERVED_USERNAMES` (`lib/hosts.ts`), so no new claim can take it. On 20 Dec 2026 a read-only query of the live database found no account holding it and no renamed account still redirecting from it. "amara" stays reserved. "alex" is not reserved and can still be claimed. The job-links example address uses "yourname", and Home's sketch of how an exhbt is made uses the sample values "name" and "Dissertation.pdf".

## Search

`/demo` and `/demo/<slug>` are kept out of search whether or not the site is public. Their metadata says `noindex` (`noindex` on the demo's entry in `lib/seo.ts`), and the sitemap leaves them out.

Home, What is an exhbt, the universities page and the employer guide stay in search, and each shows the example. A search result's snippet from one of them could quote the name beside a made-up project without the note. So on those four pages the example's own words carry Google's `data-nosnippet`, which Google honours on a `div`, a `span` or a `section` and nothing else. It is on:

- each picture of the example: the root of `BrowserFrame`, which `Preview` asks for (`nosnippet`, off unless asked), and a span round the picture's label;
- the root of `ExamplePicture`, the example exhbt on Home and What is an exhbt, and the card round it on the guide;
- the CV sheet and its graph (`CvBeside`), the skill radar's card (`SkillsGapExample`), and the address and its three copies in the ink band (`AddressBand`);
- the sketches in Home's steps (`HowItWorks`), two of which draw the example's question and its path.

Nothing in `ProjectView` or `PortfolioHome` carries it, since they draw real people's pages too, and no golden changed. The notes beside the pictures stay quotable. The radar's own note and the notes above the ticks sit inside the pictures, so snippets leave them out too. The attribute is in the HTML the server sends, not added by a script.

What it does not do: it keeps words out of snippets and nothing more. The four pages stay indexed, and a search for the name can still find them. Google honours `data-nosnippet`; other search engines were not checked. `e2e/example-snippets.spec.ts` checks the four pages as drawn and in the server's HTML: the name is only inside it or in a note, the made-up exhbts' own words (their titles, summaries, opening lines, flowchart steps, findings, chart titles and reflections), the CV line and the radar's title only inside it, the notes outside it, and none of it inside the goldens' roots.

The new pages (0051) keep the same rule. It is on the sheet that is Alex's page, the example's address, the project told in steps or as its story, the look beside its eight choices, the CV, the report, the glass strip's pictures, and each tick's row on the guide. The line under each picture, "Example. Only the name and degree are real.", may be quoted. The same test checks Home, What is an exhbt, the guide and Pricing as they are, and again with new graphs on.

Neither Alex nor the founder asked for this. It was added on 20 Dec 2026, after the founder was told of it on 17 Dec 2026, in one commit of its own that changes nothing else, so reverting that commit takes it out and leaves the rest of the example as it is.

## What stays made up

The design lab and `/dev/finish` draw a made-up person from their own fixture (`lib/exhbt/fictional.ts`), so lab work never carries Alex's name. The Phase 1 card's `exampleExhbt`, which no page draws, keeps its made-up author. Earlier decisions that name the old example person are records and stay as they are.

## The goldens

The goldens that draw the example changed with it, and were recorded again with the founder's OK: the founder asked on 16 Dec 2026 for the site's examples to be Alex's, and on 17 Dec 2026 said "Alex approved it". They are the four exhbt goldens under the new slugs, `demo-small-planets`, `demo-power-demand`, `demo-volunteer-rota` and `demo-galaxy-distances` (`e2e/layout-parity.spec.ts`), with the old slugs' goldens deleted, and the portfolio goldens `demo` and the eight `home-look-*` (`e2e/portfolio-parity.spec.ts`). What is an exhbt no longer draws a portfolio (decision 0037), so its golden is not a target and stays as main has it. No other golden changed. `ALLOWED` in `scripts/check-protected.mjs` records the sign-off and holds each of these files to the copy recorded.

The four exhbt goldens were recorded once more, with the same OK, when the example's sidebar took the plain words (above): each `.html` changed in the sidebar's label and the two copies of its button alone, and each `.boxes.json` stayed as it was. `ALLOWED` holds them to that later copy.

## Undoing it

Nothing outside the repository changes: no migration and no data. Reverting the merge takes it all back.
