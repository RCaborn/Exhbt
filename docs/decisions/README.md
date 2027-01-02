# Decisions

One file per decision. The newest accepted file wins. When a decision changes, add a new file and set the old one's status to `superseded`. Do not edit the figures into a second doc.

Plan figures live in `lib/entitlements.ts`. Hosts live in `lib/hosts.ts`. The one-page picture is `docs/MAP.md`. `docs/PLAN.md` is the old Terna-era plan and is not current.

Each file starts with:

```
Status: accepted
Date: 8 Nov 2026
```

`npm run check:docs` fails if living prose restates a plan count, brings back the retired name for an exhbt, or describes a portfolio as a path under the apex.

## Index

Newest last. Add a line here when you add a decision.

- [0001](0001-portfolio-subdomains.md): Portfolios are subdomains
- [0002](0002-plan-tiers.md): Free hosts a small portfolio. Pro is the whole product. (superseded by 0006)
- [0003](0003-cv-step-and-skill-radar.md): The CV gets its own step, and the roadmap charts the skills gap
- [0004](0004-email-gate-and-plan.md): The radar is free; the email opens the project ideas, and three ideas become the plan
- [0005](0005-brand-astryx-and-haiku.md): Mint brand, Astryx for buttons, and Haiku as the only model
- [0006](0006-plan-names-premium-max.md): Free, Premium, Max
- [0007](0007-exhbt-block-editor.md): An exhbt is a fixed set of blocks, edited in place
- [0008](0008-job-link-addresses.md): The person chooses how a per-job link reads
- [0009](0009-word-cap-counts-everything.md): The word cap counts everything on the page
- [0010](0010-password-login.md): Log in with a password
- [0010](0010-roadmaps-list-and-saved-ideas.md): A list of roadmaps, and saved ideas on paid plans
- [0011](0011-flexible-graphs.md): Graphs come in a fixed set of kinds
- [0012](0012-portfolio-themes.md): Portfolio looks (superseded by 0018)
- [0013](0013-teammates-and-duplicate-files.md): Teammates, and private matching of identical files
- [0014](0014-portfolio-customiser.md): The portfolio customiser
- [0015](0015-exhbt-sections.md): The flowchart stays; what goes below it is up to the person
- [0016](0016-portfolio-builder.md): One guided portfolio builder, and a page that reads as the person's own
- [0017](0017-auto-figure.md): The figure from the report, picked when the exhbt is drafted
- [0018](0018-portfolio-looks.md): Portfolio looks: eight looks, one token set, both pages
- [0019](0019-project-ideas-loading.md): Project ideas are written in the background, and the page never looks empty
- [0020](0020-referrals.md): Referrals: £5 credit when someone you refer first pays (replaced by 0062)
- [0021](0021-admin-panel.md): Admin panel and anonymous page views
- [0022](0022-exhbt-page-layout.md): The exhbt page: a sidebar, the title as the question, findings beside the chart
- [0023](0023-skill-radar.md): One skill radar, with anchored levels
- [0024](0024-exhbt-formats.md): Exhbt layouts: case study, gallery and research
- [0025](0025-key-visual-from-the-work.md): The key visual comes from the work
- [0026](0026-edit-on-page-editor.md): The exhbt editor is the page itself
- [0027](0027-layout-engine.md): A layout engine: every layout is drawn in the doc's own order
- [0028](0028-four-more-layouts.md): Four more layouts: Build, Essay, Before and after, Event or performance
- [0029](0029-ai-answer-shape-limit.md): The AI draft's answer must fit the API's grammar limit
- [0030](0030-one-word-limit-for-the-page.md): One word limit for the page, not one per part
- [0031](0031-portfolio-first.md): Portfolio first: one page to build, and exhbts added from it
- [0032](0032-write-it-your-way.md): Write it your way: formatting, your own titles, and nothing compulsory
- [0033](0033-astryx-is-the-design-guide.md): Astryx is the design guide, and six things make the site Exhbt on top of it
- [0034](0034-a-light-satin-finish.md): A light satin finish
- [0035](0035-movement-that-answers.md): Movement that answers, and the work's own shadow
- [0036](0036-the-example-exhbt.md): The example exhbt: point to a part, and one picture put together as it is scrolled into view
- [0037](0037-marketing-header-and-anatomy.md): The marketing header is the pages, and What is an exhbt is the anatomy
- [0038](0038-the-example-person-is-alex-mcneil.md): The example person is Alex McNeil
- [0039](0039-the-ideas-wait-and-the-hand.md): The ideas' wait ticks nothing, and the app answers the hand
- [0040](0040-the-opening-line-and-the-radar.md): A larger opening line on a laptop, and the roadmap's radar beside its lists
- [0041](0041-the-writing-guide-is-a-rule.md): The writing guide is a rule for every word
- [0042](0042-a-bio-is-framed-to-the-job.md): A bio is framed to the job
- [0043](0043-glass-on-what-floats-and-buttons-that-answer.md): Glass on what floats, and buttons that answer
- [0044](0044-your-exhbt-and-its-projects.md): The page is your exhbt, and each piece on it is a project
- [0045](0045-build-your-exhbt-first.md): The start: build your exhbt, then make an account. On Free an address is reserved, and nothing opens at it
- [0046](0046-graphs-from-the-persons-own-data.md): A graph is drawn from the person's own rows
- [0047](0047-eight-themes.md): Eight new themes, behind a switch
- [0048](0048-folder-in-exhbt-out.md): A folder of projects becomes drafts you check
- [0049](0049-a-page-for-each-job.md): A job link opens a page made for one advert
- [0050](0050-tiles-you-shape.md): Projects stand on a page as tiles their owner sizes
- [0051](0051-a-new-home.md): The new Home and public pages, behind a switch
- [0053](0053-projects-that-tell-a-story.md): A project's steps run on one line into its graph
- [0054](0054-founders-try-it-first.md): An admin tries a new part first, in their own browser
- [0055](0055-refresh-your-page.md): A page is offered a new look, and changes only when its owner says so
- [0056](0056-a-draft-fits-the-page.md): A draft fits the page as it comes
- [0057](0057-one-graph-four-depths.md): A graph shows how it was done, and whether it could be luck, when a reader asks
- [0058](0058-is-this-your-graph.md): A graph in the student's report is drawn again in our style, and takes the picture's place on their yes
- [0059](0059-was-it-opened.md): A job link shows when it was opened
- [0060](0060-home-opens-on-the-planets.md): Home opens on one project's graph of 12,000 dots, behind a switch
- [0061](0061-where-people-go.md): Where people go and where they leave, counted without following anybody
- [0062](0062-affiliates.md): Affiliates: cash for whoever sends a student who pays
- [0063](0063-affiliate-kit.md): The affiliate kit: everything an affiliate posts, prints or says, with their link on it
- [0064](0064-copies-at-the-edge.md): Strangers get finished copies of the public pages
- [0065](0065-the-jobs-advert.md): The roadmap takes the job's advert, and keeps whoever sent the student
- [0066](0066-plans-that-renew.md): Paid plans keep the subscription law of 1 January 2027
- [0067](0067-lines-for-a-job.md): Short lines for a CV or a form, from their own projects, over what a job's advert asks for
- [0068](0068-moving-to-max.md): Moving from Premium to Max is an order of its own, with what is left of Premium off the price
- [0069](0069-free-trial.md): A free trial of Premium, started with a button and with no card
- [0070](0070-landing-pages.md): Landing pages at `/go`, each with an angle of its own, and `/go` sends each visitor to one of them
