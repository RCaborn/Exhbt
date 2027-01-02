Status: on for everyone since 24 Dec 2026. Rory, that day: "Push those 7 live for all". New graphs weren't on then, so the pages show today's charts and the steps; Alex hadn't read the made-up lines in Alex's name.
Date: 23 Dec 2026
Amended by: 0060 (Home opens on 12,000 planets, three projects from other subjects stand under it, and the strip of glass comes next with one file in it, moved by hand, behind a switch that is off), 0064 (Next keeps none of these pages, and strangers get finished copies of them).
Amends: 0054 (a second part with a pass of its own), 0036 (the picture put together by scrolling, on the new Home).

# The new Home and public pages, behind a switch

Seven public addresses have a new page: Home, Pricing, What is an exhbt, How to read an exhbt, For universities, the demo and `/start`. Log in and Sign up get a new frame round the same forms. The runtime variable `EXHBT_HOME` turns them on: `on`, or off. On live it is `on`, from `vars` in `wrangler.jsonc`. It needs `EXHBT_PHASE2` too.

**Off, nothing changes.** Today's pages are left as they are. The new ones are in a route group of their own, `app/(front)/new`, with their own layout and one stylesheet, `components/front/front.css`. The middleware answers a public address with its new page when the switch, or a founder's pass, says so. `NEW_PAGES` in `lib/home-switch.ts` is the list.

**`/new` is nobody's address.** Typed, it is the 404 of any address that isn't there, with the switch on or off. The public address is every new page's canonical, and the only one in the sitemap.

**The new Home gets a pass**, for the reason the start did (0054): these pages are for people with no account, so an admin has to see them logged out. The cookie is `exhbt-try-home`, good for a day and for this part alone. The public pages are on www and Log in is on the app's host, so the link at `/admin/try` carries the pass across, and the middleware moves it into a cookie and takes it out of the address. A page opened by a pass is sent `private, no-store`. `/api/health` says what everyone gets.

**A page tells its header where it is** (`Frame at="/pricing"`). The browser and the server can disagree about the address of a page the middleware swapped, so nothing on these pages asks for it.

**The example's graphs** are drawn on the server from the made-up rows in `lib/front/example-data.ts` while graphs are on (0046), and are today's bars while they are off. No drawing code is sent to the browser, but for one place: a project of the example while graphs are on (below).

**What a founder sees is the finished page.** On the live site, until `EXHBT_HOME` is on, only a pass opens these pages, and they have the engine's graphs, a project told as its story and the eight new themes whatever `EXHBT_GRAPHS`, `EXHBT_STORY` and `EXHBT_THEMES` say (`lib/front/preview.ts`). Once it is on they follow those switches, so no visitor is shown a graph, a story or a look that students can't have yet. The name field and the button follow the start's own switch throughout, because they lead there.

**Home's first screen feeds two files through a strip of glass** (`components/front/feed/`). Above the glass is Alex's page, below it the spreadsheet the page was made from. This changes 0036:

- The one picture a page that is put together by scrolling is, on the new Home, this first screen and its planets project. The picture on What is an exhbt stays there. `scripts/check-motion.mjs` holds a list of the pictures (`PICTURES`): the stylesheet each lives in, the one file that may draw its frame and the pages it may be on. `feed.css` is the second stylesheet that may tie anything to the scroll.
- **The scroll needs no script.** The page lies whole over its file. A window on it moves with the glass, and the page inside moves the other way by as much, so it stays still and nothing is painted twice. The stylesheet ties both to the scroll, and the glass itself is `position: sticky`. The heading, the page and the button are in what the server sends, so the largest paint waits for no script.
- **A hand can pull the glass**: a mouse from anywhere on it, a finger on its short bar, the arrow keys, or a press on the file. A finger on the rest of the glass scrolls the page. The script (`hand.ts`) acts only while the glass is away from where the scroll would have it, and the next scroll puts it back. In a browser that can't tie a picture to the scroll, the same script follows the scroll.
- **With less motion asked for** both pages are whole and the glass only carries the button. A hand can still pull it, with no glide. **With scripts off** the scroll still feeds the page, and the short bar isn't shown. **On paper** the pages are whole and there is no file and no glass.
- **"Essays too."** is the same strip with an essay in it, and only a hand moves that one. Without a script its page is whole. While graphs are off it isn't there, because today's bars have no graph for dates.
- **The button on that strip is solid mint**, and `glass-mint` (0043) isn't used for it. The strip lies half over a white sheet, where see-through mint came out pale, and it is the first screen's one action. It is Astryx's own primary button.
- A hand can't take that glass out of the window or under the header, because the button is on it.
- The files are pictures of files. Their words are drawn by the stylesheet, so a search engine, a screen reader and find-on-page pass over them.

`/dev/front/top` draws both strips with the graphs on, or off at `?graphs=off`, for the tests.

**Home under its first screen** is `components/front/home/`: a line of a CV that runs into the project it stands for, Alex's page in eight looks, and a name typed and seen as an address. `/dev/front/home` draws these parts with the graphs on, for the tests, and with `?story=off` or `?graphs=off` it draws what stands there until then. Three things there differ from the rest of the site, each on purpose:

- **The week of the winter** is the one graph on these pages that can be dragged. The page is drawn with its first week. The other weeks' hours (`lib/front/winter-hours.ts`, made up) are asked for as the graph comes near, and the browser draws three lines from them.
- **The looks are radio buttons and a stylesheet**, so they change with no script. Their two graphs are one set of points for every width and every look (`lib/front/cloud.ts`), which the graph engine can't do: it draws a graph for one width and one look.
- **The ads page is two files**: `new/start` asks for a job, and `new/start/own` takes over while the start's ways in are open (`adsPageAt` in `lib/home-switch.ts`, asked by the middleware). In one file, the page that asks for a job would send the name's script too. Somebody who comes from a person's page always gets the one that asks for a job: the link there says "Build your own roadmap".
- **A name typed there goes to the start after the `#` of its address** (`lib/start/given.ts`). A browser never sends that part to a server, so the name isn't in a log, and it lasts when www sends the visitor on to the app's host. Until the button is pressed it is sent nowhere and kept nowhere. The field is plain HTML and not Astryx's, because Astryx's would lose what somebody typed before the script came. The looks on Home, and the jobs and the cover on Pricing, are plain controls too, under pictures that are their labels, so they answer with no script. `npm run check:astryx` allows these four. The start reads it once, takes it off its address and passes over the question. Answers somebody already had in that browser, or on their account, stay as they were.

**The forecasting project is told as its story (0053)** on Home, on What is an exhbt and on How to read an exhbt (`components/front/StoryPlace.tsx`). The parts are the ones that draw a student's own page.

- On Home the line starts under the CV's line about the same project, so the CV runs into the work. On How to read an exhbt a note stands beside each part of the page.
- It waits for both `EXHBT_STORY` and `EXHBT_GRAPHS` (`frontStory()`), because the line runs into the graph. Until then the steps and the bars of before are there.
- **Its turn, "A clock-change bug", is made up** and is kept in `lib/front/example-story.ts`, not in the example project. Today's pages show that project too, and they stay as they are.
- **The graph is one drawing for all three pages** (`WinterPlot.tsx`), sized by the story it stands in. The line ends in one of its two averages. The engine's own graph of these days has no average to end in.
- On the two reading pages a mouse, a finger or the arrow keys name a day (`WinterDay.tsx`). Home has its week to drag.
- The two reading pages go by nothing of the visitor's, not even a cookie, because strangers get finished copies of them (0064). So `/dev/front/how` and `/dev/front/what` draw them told, for the tests.

**Log in and Create an account have the new header**, over the same forms. The app's layout draws its own header round every page of the app and can't tell which page it is round, so the new frame's stylesheet hides that one while the new frame is there. The new header is inside the page's main part, so "Skip to content" leads to it and not past it. That goes when the old header does.

**Large text.** The pages measure themselves in the reader's own type (`container: front` on `.front-main`), because a media query counts in the browser's 16 pixels whatever the reader set. Under 19rem, a phone with large text, the headings stop growing where their longest word fills the line, the file's name stands over the button, and the names in the winter graph stand over it. Under 62rem on a laptop the essay's dates go down the page as on a phone. The buttons and the pills give up some of their size there, so that their words stay in them. `e2e/front-home.spec.ts` looks at seven pages at twice the size, on two phones and a laptop.

**The cloud has two sizes.** Home's first screen has 6,360 of the 12,000 made-up test planets on a laptop, and 2,976 on a phone and everywhere else. The graph engine has two shades for a cloud's groups, so the planets both filters missed came out as if both had found them. On the demo and in the small pages they are left out. In Home's own cloud they are grey.

**The small pages have faces of their own** (`components/front/miniFaces.ts`): seven files of 3 to 5 KB that hold the letters of Alex's name and titles. For universities would otherwise fetch the whole faces of eight looks.

Measured on the development server on 24 Dec, zipped as gzip does: Home's document is 90 KB, Pricing's 78, For universities' 79, the demo's 150, and Log in's 29. For universities fetches 27 KB of small faces and Pricing 10. On a finished build, 521 tests pass with nothing on and 299 of the new pages' own in Safari's engine. With `EXHBT_HOME=on` set for the whole server, four tests in `front-pass.spec.ts` fail, because they check strangers and passes while the switch is off.

**The example's four projects have a new page too (25 Dec 2026).** A visitor picks a look at `/demo`, and it now goes with them onto each project and back, as a person's look does (0018). Each is at `/demo/<slug>` while the switch is on, drawn by the parts of a person's own project page and told as its story (0053), with the row of looks at the same place. The page before it still answers while the switch is off, and reads nothing of the request. There are two route files for a project (`newPageAt`, `lib/home-switch.ts`), so the script that lets a hand read an engine's graph is sent only while graphs are on.

When everyone has them, move the new pages to the public addresses and take out the old ones, the switch and the pass.
