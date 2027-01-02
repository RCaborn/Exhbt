// Fails when something new moves (DESIGN.md, Motion; decision 0035).
//
// BASELINE below lists everything the site's own code moves, file by file: for each file, how many of each kind of
// movement it holds. The list says exactly what the code moves: a count that rises fails the check, so does a count
// that falls, and so does a file that is not on the list and moves anything. So the change that takes a movement out
// lowers its count here too, and the list keeps no room for a new movement to take a gone one's place unseen. What
// is counted, outside comments:
//  - in a stylesheet: each transition and animation declaration (`transition`, `animation` and their longhands, but
//    not `none`), each @keyframes, an entrance's start style (`@starting-style`), a view transition
//    (`view-transition-name`, `::view-transition-*`, `@view-transition`) and smooth scrolling;
//  - in a class: Tailwind's `transition-*`, `animate-*` and `scroll-smooth` utilities (`-[...]` and `-(--x)` values
//    too) and the bracketed properties that move (`[transition:...]`, `[animation:...]`, `[view-transition-name:...]`,
//    `[scroll-behavior:smooth]`) or tie a movement to the scroll (`[view-timeline-name:...]`,
//    `[scroll-timeline-name:...]`, `[timeline-scope:...]`), whatever their variants (`motion-safe:`,
//    `group-hover/item:`, `data-[state=open]:`, `has-[:checked]:`, `[&>svg]:`, `*:`) and wherever they are written. A
//    plain `transition` is also an English word, so it counts where it can only be a class: as the value of a `class`
//    or `className` attribute or key or of any `...ClassName` prop (`panelClassName`), in an argument of a class helper
//    (`cx`, `clsx`, `cn`, `classNames`, `twMerge`, `twJoin`), in `@apply`, or in a string that holds another utility
//    with a variant, a number or a bracket;
//  - in script: a transition or animation set as a style or handed to a sortable list (`transition:`,
//    `.style.transition =`, `.style["transition"] =`, or in style text set as `cssText` or a `style` attribute), the Web
//    Animations API (`.animate(`), a view transition (`startViewTransition`, `viewTransitionName`), SVG's own
//    animation (`<animate>`, `beginElement`), smooth scrolling (`behavior: "smooth"`, `scrollBehavior = "smooth"`), a
//    video or a sound that plays by itself or that a script starts (`autoPlay`, an embed's `?autoplay=1`, `.play()`,
//    Web Audio's `AudioContext`, `speechSynthesis`), and `<marquee>`.
// It also fails, whatever the list says, on a library that moves things for you (animation, things that appear as the
// page scrolls, smooth scrolling and parallax, carousels and marquees, cards that tilt, typing and counting effects,
// and transitions between pages: LIBRARIES, below) in package.json or imported anywhere it reads.
//
// What it cannot see: movement a script draws a frame at a time (a requestAnimationFrame loop, a timer), an animated
// picture, a plain `transition` class kept in a variable away from any className or helper, a start style written
// with Tailwind's starting variant (a class is judged by its utility, not its variants), a style or a class name
// pieced together while the page runs (from parts, or across lines of a template), and a movement put in place of
// another of the same kind in the same file in one change (the count stays the same). The code uses
// requestAnimationFrame today to measure, to place the editors' bars and tools where they belong as the page scrolls
// or a keyboard opens, to wait for something to be drawn before it moves the focus or scrolls to it, and, in the exhbt
// editor's drag, to scroll the page while the part being dragged is held near the window's top or bottom (a person
// dragged, so that movement answers them). What Astryx's own components draw (a button's press, a menu, a dialog, a
// sheet, a toast) moves on the theme's motion tokens and is Astryx's, so it is not counted; the theme's own lines are.
// The design lab (app/lab, components/lab) is left out, and so are the theme's built files (exhbt.css, exhbt.js).
//
// Something new that moves needs a reason the Motion rule accepts (a person pointed at, pressed, chose, typed, dragged
// or opened something, or is waiting), its own reduced-motion guard, and a line here saying what it is.
//
// Tied to the scroll (decision 0036): one picture a page is put together as it is scrolled. There are two such
// pictures (PICTURES, below): the example exhbt on today's Home and What is an exhbt, and, on the new Home, the two
// files that go in under a strip of glass and come out as a page (decision 0051). Each one's rules live in a stylesheet
// of its own. There, each selector of a rule that moves something must start at the picture's frame
// ([data-example-parts], .front-feed[data-feed="scroll"]) and step into it (a space or >, never ~ or +), so the rule
// can reach nothing outside the picture. A :where() or :is() round a whole selector is looked inside, and a rule nested
// in another is read by its own selector. Only one file may draw each frame: other script may name it only in a
// selector, so no other element can be the frame. Anything tied to the scroll anywhere else fails, whatever the list
// says (a timeline, a range or a timeline's scope in a stylesheet, a class or a script), and so does drawing a picture
// anywhere but once on each of its pages.
//
// Run it with `npm run check:motion`. `--print` prints what every file moves now, in the list's own shape. To count
// somewhere else: node scripts/check-motion.mjs <folder>... (the list is then not used).
import { existsSync } from "node:fs";
import { isLab, read, walk } from "./lib-walk.mjs";

/** A kind of movement that is tied to the scroll. */
const SCROLL_TIED = /animation-(?:timeline|range)|(?:view|scroll)-timeline|timeline-scope|animation(?:Timeline|Range)|(?:[Vv]iew|[Ss]croll)Timeline|timelineScope/;
/**
 * The pictures that are put together by scrolling. `css` is the one stylesheet that may do it, and `frame` is where each
 * selector of a moving rule in it starts. `file` is the one file that draws the frame, `named` finds the frame's attribute
 * in script anywhere but in a selector, which only reads it, and `says` is its name. `tag` draws the picture, once each on
 * `pages` and nowhere else, so no page can have two.
 */
const PICTURES = [
  {
    css: "components/home/example-parts.css",
    frame: /^\[data-example-parts(?:="[^"]*")?\]/,
    file: "components/home/ExampleParts.tsx",
    named: /(?<![\w-]|\[\s*)data-example-parts\b|\bdataset\s*(?:\.\s*exampleParts\b|\[\s*["'`]exampleParts\b)/g,
    says: "[data-example-parts]",
    tag: /<ExamplePicture\b/g,
    pages: ["app/(marketing)/page.tsx", "app/(marketing)/what-is-an-exhbt/page.tsx"],
  },
  {
    css: "components/front/feed/feed.css",
    // A string's inside is blank in the code this reads, so the value is held to "scroll" by the rule that finds its text (unscoped).
    frame: /^\.front-feed\[data-feed="[^"]*"\]/,
    text: /^\.front-feed\[data-feed="scroll"\]/,
    file: "components/front/feed/HomeTop.tsx",
    named: /<Feed\b[^>]*?\bby=(?!["']hand["'])|(?<![\w-]|\[\s*)data-feed=["']scroll/g,
    says: '.front-feed[data-feed="scroll"]',
    tag: /<HomeTop\b/g,
    // The second is the tests' own page, which the live site answers with a 404.
    pages: ["app/(front)/new/page.tsx", "app/dev/front/top/page.tsx"],
  },
];

/** What each file moves (16 Dec 2026), exactly: a change that adds or takes out a movement changes its count here. */
const BASELINE = {
  // Answers to a hover, a press or a choice.
  // Link underlines, a field's border, the outline button's border, a linked card's 2px lift (.card-link) and a
  // question's plus turning to a cross (five transitions); the trust ticks' fill (.tick-in, which nothing turns on
  // yet) and its keyframes; the waiting bar's keyframes (used by the roadmap's waiting screens below). Then Home's
  // looks melting (decision 0035): the melt's parts, the old look's fade and its keyframes, and its reduced-motion guard.
  // Then decision 0043. Opening a menu or a pop-up: its layer grows (animation-name, glass-grow) while the glass in it
  // fades in (glass-fade). Pointing at a button: the light under the pointer comes and goes (a transition, its delay and
  // its quicker press), and an icon moves the way it points (a transition). Doing what a button says: its tick is drawn
  // (tick-drawn). The lights and icons are only written for no-preference; the rest stops with the page's own guard.
  // Choosing a look: the marketing bar and the dock of looks have names of their own, so the browser draws them, still,
  // over the melt (their group, new and old parts below; the names are in shell.css and here, while the melt runs).
  "app/globals.css": {
    "@keyframes indeterminate": 1,
    "@keyframes tick-in": 1,
    "@keyframes glass-grow": 1,
    "@keyframes glass-fade": 1,
    "@keyframes tick-drawn": 1,
    animation: 4,
    "animation-name": 1,
    transition: 7,
    "transition-delay": 1,
    "transition-duration": 1,
    "view-transition-name": 1,
    "::view-transition": 1,
    "::view-transition-group": 5,
    "::view-transition-image-pair": 1,
    "::view-transition-old": 4,
    "::view-transition-new": 4,
    "@keyframes home-look-off": 1,
  },
  // Home's looks melt (decision 0035): the page in the frame is named while it melts, if the browser can and
  // reduced motion is not asked for.
  "components/home/LookPreview.tsx": { startViewTransition: 2, viewTransitionName: 1 },
  // The dock of themes (decision 0047): a swatch lifts under the pointer and gives when it is pressed. Its two rules are
  // inside prefers-reduced-motion: no-preference.
  "components/portfolio/theme-dock.css": { transition: 1, "transition-duration": 1 },
  // A home page in a new theme (decision 0047): the button to the work gives when it is pressed, and a card in Exhbt and
  // in Field lifts under the pointer. All three are inside prefers-reduced-motion: no-preference (`still`).
  "components/portfolio/themes/home-css.ts": { "transition:": 2, transition: 1 },
  "components/site/shell.css": { "view-transition-name": 1 },
  // Your shape on the skill radar travels when Now or After is pressed (decision 0035): a copy over the real shape,
  // with SVG's own animation, never drawn under reduced motion.
  "components/charts/SkillRadar.tsx": { "<animate>": 1, "beginElement()": 1 },
  // The Button's hover and press move only what --exhbt-button-moves names. A press goes down in 90ms and springs back
  // (decision 0043): a list of times and curves at rest, and another while it is pressed.
  "themes/exhbt/exhbtTheme.ts": { "transitionProperty:": 1, "transitionDuration:": 2, "transitionTimingFunction:": 2 },
  // Add an exhbt: a way or a layout lifts on a longer shadow under the pointer and goes down onto the button's shadow
  // where it is when pressed, by mouse or by finger (one transition); a part of the drafting picture fills as it is
  // drafted.
  "app/(app)/exhbts/new/add-exhbt.css": { transition: 2 },
  // The folder page (decision 0048). A pile of paper opens under the pointer or the focus, and so do the sheets over the
  // box where a folder is dropped (the transition). The piles settle into their fan once when the folder a person chose is
  // sorted, and a sheet settles on the pile they put it on (pile-settle). While they wait for a draft, its sheet fills in
  // as the draft is really made (the same transition, two of its lines a beat later), and its row has the app's spinner.
  "app/(app)/exhbts/new/folder/folder.css": { "@keyframes pile-settle": 1, animation: 1, transition: 1, "transition-delay": 2 },
  "app/(app)/exhbts/new/folder/Drafting.tsx": { "motion-safe:animate-spin": 1 },
  // A person's page: a project's tile lifts under the pointer; the previous and next cards change colour.
  "components/portfolio/PortfolioHome.tsx": { "transition-[transform,border-color]": 1 },
  "components/portfolio/ProjectNav.tsx": { "transition-colors": 1 },
  // The portfolio editor: a look's swatch ring as it is chosen, the intro's tools as they show, a part's tools as
  // they show, and the outline that marks the part a person was sent to.
  "components/portfolio-editor/css/bar.css": { transition: 2 },
  "components/portfolio-editor/css/arrange.css": { transition: 1 },
  "components/portfolio-editor/css/core.css": { "@keyframes pe-mark": 1, animation: 1 },
  // The exhbt editor: a sheet slides in from its edge as it opens (it closes at once). The slide's start style
  // (@starting-style, one width out past the edge) and its transition are both counted.
  // A story's step opened by a press: its arrow turns over. Still with less motion.
  "components/exhbt-editor/css/story.css": { transition: 1 },
  "components/exhbt-editor/css/core.css": { transition: 1, "@starting-style": 1 },
  // "Is this your graph?" (decision 0058), only once a person has pressed "Draw it in our style": the sheet comes up a
  // little way from where it stands, and our graph's marks come up as the readings land on them. The readings' own way
  // across is drawn on a canvas by components/exhbt-editor/figures/redraw/pair.ts. None of it under reduced motion.
  "components/exhbt-editor/css/redraw-sheet.css": { "@starting-style": 1 },
  "components/exhbt-editor/css/redraw.css": { transition: 1 },
  // The finish (decision 0033, the fourth): when a first publish goes live in the new exhbt editor with the portfolio
  // switch at `steps`, its ticks fill and the address settles. At `page` a first publish goes back to the portfolio
  // instead, and the classic editor has no finish.
  "components/finish/finish.css": { "@keyframes finish-fill": 1, "@keyframes finish-settle": 1, animation: 2, "animation-delay": 3 },
  // A graph's zoom handle gives a little under the finger, never under reduced motion (decision 0046). One transition,
  // and the guard that takes it off.
  "components/graphs/draw/css.ts": { transition: 1 },
  // "How it was done" under a graph (decision 0057), only once a reader has pressed it: the marks a stage adds come in over
  // half a second, and the pale ones they take the place of stay until they have. Words and numbers change at once, and with
  // less motion so do the marks. The dots of "Could it be luck?" come in a frame at a time, in script, for a second and a half.
  "components/graphs/css.ts": { animation: 1, transition: 1, "@keyframes graph-in": 1 },
  // Pressed at the foot of a window the pile opens past its edge, so the page goes as far as shows it. At once with less motion.
  "components/graphs/depths-press.ts": { "smooth scrolling": 1 },
  // The new Home and public pages (decision 0051): a row's arrow gives under a press, and a question's plus turns to a
  // minus when it is opened. Both stop under reduced motion.
  "components/front/front.css": { transition: 2 },
  // Pricing: the glass over the Free page slides down when it is pressed, and Max's three pages change places. Both are
  // instant under reduced motion.
  "components/front/pricing.css": { transition: 2 },
  // Home's eight looks: a swatch gives a little under a press, and only with no preference for less motion.
  "components/front/home/looks.css": { transition: 1 },
  // A project's story: a step, the turn or the findings slide open when a person presses them, and their arrow turns over. Still with less motion.
  "components/exhbt/story-css.ts": { transition: 2 },
  // Home's 12,000 planets (decision 0060): the graph, a dot that was pressed, or the coins that were asked for, are brought above the foot
  // of the window. At once under reduced motion. The dots move on a canvas, only after a press on "How it was done".
  "components/front/planets/live.ts": { "smooth scrolling": 1 },
  // /go/final (decision 0069, an exception to the Motion rule): the viewfinder's corners close on a file held over it, and the
  // page a file becomes develops: its shutter, its corners, the page, what was found and the graph's bars. It follows a
  // press, a drop or a name typed, and plays once by itself. All of it only with no preference for less motion. The files
  // themselves are moved by a script, a frame at a time, as are /go/zoom's planets and /go/gallery's rooms.
  "components/front/go/final/final.css": {
    "@keyframes final-shutter": 1,
    "@keyframes final-focus": 1,
    "@keyframes final-page": 1,
    "@keyframes final-in": 1,
    "@keyframes final-grow": 1,
    transition: 1,
    animation: 8,
    "animation-delay": 7,
  },
  // The trust ticks' delays, with .tick-in above.
  "components/exhbt/TrustBadge.tsx": { "animationDelay:": 1 },
  // The example exhbt on Home and on What is an exhbt (decision 0036): its parts arrive whole and its marks draw as it
  // is scrolled into view. One of the two files that may tie an animation to the scroll (PICTURES, above). Its fifth
  // animation-range is Home's ticks, which draw lower on the screen than the other marks (decision 0038).
  "components/home/example-parts.css": {
    "@keyframes example-held": 1,
    "@keyframes example-draw-down": 1,
    "@keyframes example-draw-right": 1,
    "@keyframes example-draw-left": 1,
    animation: 4,
    "animation-name": 1,
    "animation-range": 5,
    "animation-timeline": 9,
    "timeline-scope": 1,
    "view-timeline": 5,
  },
  // Home's two files that go in under a strip of glass and come out as Alex's page (decision 0051): the page's window, the
  // page held still inside it, the file's top row, and the file's name on the glass, which turns at the second file. All
  // tied to the scroll and nothing else, and only with no preference for less motion. Dragging the glass is a script's.
  "components/front/feed/feed.css": {
    "@keyframes front-feed-face": 1,
    "@keyframes front-feed-page": 1,
    "@keyframes front-feed-heads": 1,
    "@keyframes front-feed-first": 1,
    "@keyframes front-feed-second": 1,
    animation: 3,
    "animation-name": 2,
    "animation-range": 3,
    "animation-timeline": 3,
    "timeline-scope": 1,
    "view-timeline": 1,
    "view-timeline-name": 1,
    "view-timeline-inset": 1,
  },

  // Dragging: each sortable list's items make room (the sortable's transition, then the style that applies it).
  "app/(app)/portfolio/Preview.tsx": { "transition:": 2 },
  "app/(app)/portfolio/StepProjects.tsx": { "transition:": 2 },
  "components/editor/PreviewArrange.tsx": { "transition:": 2 },
  "components/editor/Sections.tsx": { "transition:": 2 },
  "components/exhbt-editor/flow/FlowBox.tsx": { "transition:": 2 },
  "components/exhbt-editor/phone/ReorderSheet.tsx": { "transition:": 2 },
  "components/portfolio-editor/jobs/PickBoard.tsx": { "transition:": 2 },
  "components/portfolio-editor/phone/ReorderSheet.tsx": { "transition:": 2 },
  "components/portfolio-editor/sections/SectionFrame.tsx": { "transition:": 2 },
  "components/portfolio-editor/tiles/TileFrame.tsx": { "transition:": 2 },
  // The exhbt editor's own drag: the parts slide aside, settle where they land, and the page scrolls to follow.
  "components/exhbt-editor/drag/engine.ts": { ".animate()": 1, ".style.transition =": 1, "smooth scrolling": 2 },
  "components/exhbt-editor/flow/FlowList.tsx": { ".animate()": 2, "smooth scrolling": 1 },

  // The portfolio editor scrolls to the part a person chose or was sent to.
  "components/portfolio-editor/Address.tsx": { "smooth scrolling": 2 },
  "components/portfolio-editor/VisitorView.tsx": { "smooth scrolling": 1 },
  "components/portfolio-editor/bar/strip.tsx": { "smooth scrolling": 1 },
  "components/portfolio-editor/runtime-core.ts": { "smooth scrolling": 1 },
  // Trying a new look on (decision 0055): the row of looks brings the one a person chose to the middle. The line between the two
  // pages goes to where a press sends it, drawn a frame at a time. Both are there at once with less motion.
  "components/portfolio-editor/refresh/Compare.tsx": { "smooth scrolling": 1 },
  // A wall of tiles shaped by hand (decision 0050), all only as a person drags or presses, and none of it under reduced motion (`calm`
  // in glide.ts): a tile goes to its new place and opens out to its new size, a carried one lands in the place it was let go over, and the
  // page brings a tile that was chosen, moved or sized to where it can be seen.
  "components/portfolio-editor/tiles/glide.ts": { ".animate()": 3 },
  "components/portfolio-editor/tiles/hand.ts": { ".animate()": 1, "smooth scrolling": 2 },
  // The same wall on a person's page: a tile gives a little when it is pressed, and lifts under a mouse in the looks whose tiles stand off
  // the page. Both are written only where motion is welcome.
  "components/portfolio/tiles/wall-css.ts": { transition: 2 },
  // A page for a job (decision 0049): a phrase of the advert that a person presses brings the page to the tile that shows it. It jumps there with less motion.
  "components/portfolio/jobs/GoToTile.tsx": { "smooth scrolling": 1 },

  // Waiting, and only while the wait lasts: the waiting bar, a spinner on a busy button, the placeholder blocks.
  "app/(app)/exhbts/new/DraftForm.tsx": { "motion-safe:animate-spin": 1 },
  // The start at /build (decision 0045). Every move answers a press or a key, ends within 600ms, and is asked of
  // `moves` or `still` first, which say no to someone who wants less motion; the stylesheet stops with the page's guard.
  // The sheet takes its new height, or travels to its new place, when the screen on it changes (Sheet.tsx). The page
  // moves down for the address, the file folds up beside the lock and opens again, and the page scrolls to the frame a
  // question is about (Page.tsx). The dots fade in where they gather in a frame, and out as they fly into the graph
  // (field.ts); their flights are drawn a frame at a time. In start.css: Back and Close give under a press and Back's
  // arrow leans, the bar fills, a chip gives under a press and its light follows the pointer, and a chosen chip's tick is drawn.
  "components/start/Sheet.tsx": { ".animate()": 2 },
  "components/start/Page.tsx": { ".animate()": 2, "smooth scrolling": 1 },
  "components/start/field.ts": { ".animate()": 2 },
  // The address flies from the sheet to the page as "Make it mine" is pressed (Address.tsx), and its tick and the one
  // beside "Nobody has it yet" are drawn (link.css).
  "components/start/Address.tsx": { ".animate()": 1 },
  "components/start/link.css": { animation: 1 },
  // Their work (work.css, Pieces.tsx). A piece falls onto its wire when a file has been read, a line runs under a file
  // while it is read, and the file gives up its place to the sheet as the build begins. While they wait for the draft: the
  // spinner turns, the bar fills, each finished line's tick pops, the numbers in their file are marked on its own page as
  // the view goes to each, the page folds into the corner of the graph, and the graph comes in and swings once.
  "components/start/Pieces.tsx": { ".animate()": 1 },
  "components/start/work.css": {
    animation: 6, "animation-timing-function": 3, transition: 4,
    "@keyframes start-read": 1, "@keyframes start-hang": 1, "@keyframes start-settle": 1, "@keyframes start-found": 1, "@keyframes start-spin": 1, "@keyframes start-pop": 1,
  },
  "components/start/start.css": { transition: 7, "transition-duration": 2, "transition-timing-function": 2, animation: 1, "@keyframes start-tick": 1 },
  "components/roadmap/Generating.tsx": { "motion-safe:animate-[indeterminate_1.6s_ease-in-out_infinite]": 1 },
  "components/roadmap/IdeasPending.tsx": { "motion-safe:animate-[indeterminate_1.6s_ease-in-out_infinite]": 1, "motion-safe:animate-pulse": 6 },
  "components/roadmap/PlanEditor.tsx": { "motion-safe:animate-spin": 1 },
};

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const printing = process.argv.includes("--print");
const custom = args.length > 0;
const roots = custom ? args : ["app", "components", "lib", "themes"];

/** The theme's built files (npm run theme writes them from the theme's source; check:theme keeps them in step). */
const BUILT = /^themes\/[^/]+\/[^/]+\.(?:css|js)$|\.d\.ts$/;
const skip = (path) => isLab(path) || BUILT.test(path);

/** Spaces for everything but line breaks, so what is left keeps its offsets and line numbers. */
const blank = (s) => s.replace(/[^\n]/g, " ");

/** Comments and strings, whichever starts first: a "/*" in a string stays in the string, a quote in a comment goes. */
const SCRIPT_TOKENS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
const STYLE_TOKENS = /\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g;

/** The file three ways, with the same offsets: `text` without comments, `code` without strings' insides too, and the strings. */
function parse(src, css) {
  let text = "";
  let code = "";
  let last = 0;
  const strings = [];
  for (const m of src.matchAll(css ? STYLE_TOKENS : SCRIPT_TOKENS)) {
    const t = m[0];
    const gap = src.slice(last, m.index);
    text += gap;
    code += gap;
    if (t[0] === "/") {
      text += blank(t);
      code += blank(t);
    } else {
      text += t;
      code += t[0] + blank(t.slice(1, -1)) + t.at(-1);
      strings.push({ at: m.index + 1, body: t.slice(1, -1) });
    }
    last = m.index + t.length;
  }
  text += src.slice(last);
  code += src.slice(last);
  return { text, code, strings };
}

/** A value that moves nothing: none, an empty string, null or undefined. */
const STILL = /^\s*(?:(["'`])\s*\1|(?:["'`]\s*)?none\b|null\b|undefined\b)/;

/** In a stylesheet, and in stylesheet text a script carries in a string. CSS reads its own names in any case, so these do too. */
const STYLE = [
  { re: /(?<=[\s{;]|^)((?:transition|animation|scroll-timeline|view-timeline|timeline-scope)(?:-[a-z]+)*)\s*:/gi, kind: (m) => m[1].toLowerCase(), still: true },
  { re: /@keyframes\s+([\w-]+)/gi, kind: (m) => `@keyframes ${m[1]}` },
  { re: /(?<=[\s{;]|^)(view-transition-(?:name|class))\s*:/gi, kind: (m) => m[1].toLowerCase(), still: true },
  { re: /::view-transition(?:-[a-z-]+)?/gi, kind: (m) => m[0].toLowerCase() },
  // A view transition between pages (`@view-transition { navigation: auto }`).
  { re: /@view-transition\b/gi, kind: () => "@view-transition" },
  // An entrance's start style: where a transition starts from as an element appears.
  { re: /@starting-style\b/gi, kind: () => "@starting-style" },
  { re: /(?<=[\s{;]|^)scroll-behavior\s*:\s*smooth\b/gi, kind: () => "scroll-behavior: smooth" },
];

/** In script. `text: true` reads the strings as well (the match itself must start outside one). */
const SCRIPT = [
  { re: /(?<![\w$.])((?:transition|animation|viewTimeline|scrollTimeline|timelineScope)(?:[A-Z][a-z]+)*)\s*:/g, kind: (m) => `${m[1]}:`, still: true },
  { re: /\.style\.((?:transition|animation|viewTimeline|scrollTimeline|timelineScope)\w*)\s*=(?!=)/g, kind: (m) => `.style.${m[1]} =`, still: true },
  { re: /\.style\[\s*["'`]((?:transition|animation|viewTimeline|scrollTimeline|timelineScope)\w*)["'`]\s*\]\s*=(?!=)/g, kind: (m) => `.style.${m[1]} =`, still: true, text: true },
  // Style text set whole, as `cssText` or a `style` attribute.
  {
    re: /(?:\.cssText\s*\+?=(?!=)|\.setAttribute\(\s*["'`]style["'`]\s*,)[^\n]*?\b((?:transition|animation|view-timeline|scroll-timeline|timeline-scope)(?:-[a-z]+)*)\s*:/g,
    kind: (m) => `${m[1]}: in style text`,
    still: true,
    text: true,
  },
  { re: /\.setProperty\(\s*["'`]((?:transition|animation|view-transition|view-timeline|scroll-timeline|timeline-scope)[\w-]*)["'`]/g, kind: (m) => `setProperty("${m[1]}")`, text: true },
  { re: /\.animate\s*\(/g, kind: () => ".animate()" },
  { re: /\bnew\s+(Animation|KeyframeEffect|ScrollTimeline|ViewTimeline)\b/g, kind: (m) => `new ${m[1]}` },
  { re: /\bstartViewTransition\b/g, kind: () => "startViewTransition" },
  { re: /\bviewTransition(?:Name|Class)\b\s*(?:[:=](?!=))?/g, kind: () => "viewTransitionName", still: true },
  { re: /<(animate|animateTransform|animateMotion|set)(?=[\s/>])/g, kind: (m) => `<${m[1]}>` },
  { re: /\bcreateElementNS\([^)]*?["'`](animate|animateTransform|animateMotion|set)["'`]/g, kind: (m) => `<${m[1]}>`, text: true },
  { re: /\bbeginElement(?:At)?\s*\(/g, kind: () => "beginElement()" },
  {
    re: /\b(?:behavior|scrollBehavior)\s*(?::|=(?!=))[^,}\n]*["'`]smooth["'`]|\.setProperty\(\s*["'`]scroll-behavior["'`]\s*,\s*["'`]smooth["'`]/g,
    kind: () => "smooth scrolling",
    text: true,
  },
  // A video or a sound that plays by itself (not `autoPlay={false}`) or that a script starts (its own player, Web
  // Audio, or speech), and the old scrolling banner. An embed's `?autoplay=1` is in a string: see movements().
  { re: /\bauto[Pp]lay\b(?!\s*=\s*\{?\s*false\b)/g, kind: () => "autoplay" },
  { re: /\.play\s*\(\s*\)/g, kind: () => ".play()" },
  { re: /\b(?:webkit)?AudioContext\b/g, kind: () => "Web Audio" },
  { re: /\bspeechSynthesis\b/g, kind: () => "speechSynthesis" },
  { re: /<marquee\b/gi, kind: () => "<marquee>" },
];

/**
 * Tailwind's moving utilities, once a class's variants are cut off: transition, transition-colors, transition-[...],
 * transition-(--x), animate-spin, animate-[...], animate-(--x), scroll-smooth, and the bracketed properties that move
 * ([transition:...], [animation:...], [view-transition-name:...], [scroll-behavior:smooth]) or tie a movement to the
 * scroll ([view-timeline-name:...], [scroll-timeline-name:...], [timeline-scope:...]).
 */
const MOVING =
  /^(?:transition(?:-(?:all|colors|opacity|shadow|transform|discrete|\[.*\]|\(.*\)))?|animate-(?!none$)(?:[a-z][\w-]*|\[.*\]|\(.*\))|scroll-smooth|\[(?:(?:transition|animation|view-timeline|scroll-timeline)[\w-]*|timeline-scope|view-transition-(?:name|class)):.+\]|\[scroll-behavior:smooth\])$/;

/** What could be a class in some text: what lies between spaces, quotes and braces. */
const WORDS = /[^\s"'`{}]+/g;

/**
 * A class cut into its variants and its utility: the utility follows the last colon outside brackets and parentheses,
 * so any variant comes off (`motion-safe:`, `group-hover/item:`, `data-[state=open]:`, `has-[:checked]:`, `[&>svg]:`,
 * `*:`), and the important mark (`!`) is dropped.
 */
function cut(word) {
  let depth = 0;
  let at = 0;
  for (let i = 0; i < word.length; i++) {
    if ("[(".includes(word[i])) depth++;
    else if ("])".includes(word[i])) depth = Math.max(0, depth - 1);
    else if (word[i] === ":" && depth === 0) at = i + 1;
  }
  return [word.slice(0, at), word.slice(at).replace(/^!|!$/g, "")];
}

/** Each moving class in some text, as { at, end, kind }; `plain` is a lone `transition`, which is also an English word. */
function classesIn(s) {
  const found = [];
  for (const w of s.matchAll(WORDS)) {
    const end = w.index + w[0].length;
    // A property name with a space before its colon ("transition : opacity 1s") is stylesheet text, not a class.
    if (/^\s*:/.test(s.slice(end))) continue;
    const [variants, utility] = cut(w[0]);
    if (MOVING.test(utility)) found.push({ at: w.index, end, kind: variants + utility, plain: !variants && utility === "transition" });
  }
  return found;
}

/** A string that reads as classes wherever it is: it holds another utility with a variant, a number or a bracket. */
function readsAsClasses(s) {
  for (const w of s.matchAll(WORDS)) {
    const [variants, utility] = cut(w[0]);
    if ((variants && /^[a-z[(@*-]/.test(utility)) || /^-?[a-z][\w-]*-(?:\d|\[|\()/.test(utility)) return true;
  }
  return false;
}

/**
 * Where a string can only be classes: the value of a `class` or `className` attribute or key, or of any `...ClassName`
 * prop or key (`panelClassName`), and what a class helper is given.
 */
const CLASS_AT = /\b(?:class|className|\w+ClassName)\s*(?:=(?!=)|:)\s*|\b(?:cx|clsx|cn|classNames|twMerge|twJoin)\s*(?=\()/g;

/** The stretches of `code` where a string can only be classes, as [start, end] offsets. */
function classPlaces(code) {
  const places = [];
  for (const m of code.matchAll(CLASS_AT)) {
    const start = m.index + m[0].length;
    const open = code[start];
    // A string: to its closing quote (a string's inside is blank in `code`, so the next quote of its kind closes it).
    if (open === '"' || open === "'" || open === "`") {
      places.push([start, code.indexOf(open, start + 1)]);
      continue;
    }
    // An expression in braces or a call's arguments: to the bracket that closes it. Any other value (a key's
    // `open ? "a" : "b"`): to the comma, semicolon or bracket that ends it.
    let depth = 0;
    for (let i = start; i < code.length; i++) {
      const c = code[i];
      if ("{([".includes(c)) depth++;
      else if ("})]".includes(c)) {
        if (depth === 0 || (--depth === 0 && "{(".includes(open))) {
          places.push([start, i]);
          break;
        }
      } else if (depth === 0 && (c === "," || c === ";")) {
        places.push([start, i]);
        break;
      }
    }
  }
  return places;
}

/**
 * Libraries that move things for you: animation, things that appear as the page scrolls, smooth scrolling and
 * parallax, carousels and marquees, cards that tilt, typing and counting effects, and transitions between pages. The
 * site moves nothing that CSS or a few lines of its own cannot, so one of these in package.json or an import fails
 * the check whatever the list says (DESIGN.md, Banned: an animation library, carousels, numbers that count up,
 * parallax, page-to-page transitions).
 */
const LIBRARIES = new RegExp(
  `^(?:${[
    // Animation, and Tailwind's animation plug-ins and ready-made animation classes.
    String.raw`framer-motion|motion|motion-dom|popmotion|@motionone\/.+|gsap|@gsap\/.+|animejs|react-spring|@react-spring\/.+`,
    String.raw`react-motion|react-transition-group|@formkit\/auto-animate|velocity-animate|lottie-web|lottie-react|@lottiefiles\/.+`,
    String.raw`@rive-app\/.+|@theatre\/.+|@mojs\/core|tailwindcss-animate|tw-animate-css|tailwindcss-animated|tailwindcss-motion|animate\.css`,
    // Things that appear as the page scrolls.
    String.raw`aos|react-reveal|react-awesome-reveal|scrollreveal|sal\.js|wowjs`,
    // Smooth scrolling and parallax.
    String.raw`lenis|@studio-freight\/lenis|locomotive-scroll|smooth-scrollbar|react-scroll|smoothscroll-polyfill|zenscroll`,
    String.raw`react-scroll-parallax|react-parallax|rellax|simple-parallax-js|jarallax`,
    // Carousels and marquees.
    String.raw`swiper|embla-carousel(?:-.+)?|keen-slider|react-slick|slick-carousel|@splidejs\/.+|flickity|@glidejs\/.+`,
    String.raw`react-responsive-carousel|react-multi-carousel|nuka-carousel|pure-react-carousel|react-fast-marquee`,
    // Cards that tilt under the pointer.
    String.raw`vanilla-tilt|react-parallax-tilt|react-tilt`,
    // Typing, and numbers that count up or roll.
    String.raw`typed\.js|react-type-animation|typewriter-effect|typeit|react-simple-typewriter|countup\.js|react-countup`,
    String.raw`@number-flow\/.+|number-flow|odometer`,
    // Transitions between pages.
    String.raw`@barba\/core|swup`,
  ].join("|")})$`,
);
/** The package an import names: `@scope/name` or `name`, without a path inside it. */
const packageOf = (spec) => (spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]);
const IMPORT_SCRIPT = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)(["'`])([^"'`\n]+)\1/g;
const IMPORT_STYLE = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g;
const libraries = [];

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/** Every movement in one file, as [kind, line]. */
function movements(file) {
  const css = file.endsWith(".css");
  const { text, code, strings } = parse(read(file), css);
  const found = [];
  const run = (patterns, source, offset) => {
    for (const p of patterns) {
      for (const m of source.matchAll(p.re)) {
        if (p.still && STILL.test(source.slice(m.index + m[0].length))) continue;
        found.push([p.kind(m), lineOf(text, offset + m.index)]);
      }
    }
  };
  if (css) {
    run(STYLE, code, 0);
    for (const m of code.matchAll(/@apply\b[^;]*/g)) for (const c of classesIn(m[0])) found.push([c.kind, lineOf(text, m.index + c.at)]);
    for (const m of text.matchAll(IMPORT_STYLE)) if (LIBRARIES.test(packageOf(m[1]))) libraries.push(`  ${file}: imports ${m[1]} (line ${lineOf(text, m.index)})`);
    return found;
  }
  // Script: a key, a call or an element is read from `code`; a pattern that needs a string's word reads `text`.
  for (const p of SCRIPT) {
    const source = p.text || p.still ? text : code;
    for (const m of source.matchAll(p.re)) {
      if (code[m.index] !== text[m.index]) continue; // it starts inside a string
      if (p.still && STILL.test(text.slice(m.index + m[0].length))) continue;
      found.push([p.kind(m), lineOf(text, m.index)]);
    }
  }
  for (const m of text.matchAll(IMPORT_SCRIPT)) {
    if (code[m.index] === text[m.index] && LIBRARIES.test(packageOf(m[2]))) libraries.push(`  ${file}: imports ${m[2]} (line ${lineOf(text, m.index)})`);
  }
  const places = classPlaces(code);
  for (const { at, body } of strings) {
    const classes = classesIn(body);
    for (const c of classes) {
      // A plain "transition" may be a word in a sentence: it counts where it can only be a class.
      if (c.plain && !readsAsClasses(body) && !places.some(([a, b]) => at > a && at <= b)) continue;
      found.push([c.kind, lineOf(text, at + c.at)]);
    }
    // A video an address asks to play by itself, as an embed's `?autoplay=1` does.
    for (const m of body.matchAll(/[?&]autoplay=(?:1|true)\b/gi)) found.push(["autoplay", lineOf(text, at + m.index)]);
    // Stylesheet text in a string (it has a brace or a semicolon); its classes are blanked first so none counts twice.
    if (/[{;]/.test(body)) run(STYLE, classes.reduce((s, c) => s.slice(0, c.at) + blank(s.slice(c.at, c.end)) + s.slice(c.end), body), at);
  }
  return found;
}

/** A selector list cut at its own commas, not at those inside brackets or parentheses. */
function selectorsIn(list) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i <= list.length; i++) {
    const c = list[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (i === list.length || (c === "," && depth === 0)) {
      out.push(list.slice(from, i).trim());
      from = i + 1;
    }
  }
  return out;
}

/**
 * Whether a selector can find only the picture's frame and what is inside it: it starts at the frame, and its first
 * step from there goes into the frame (a space or >), never on to what comes after it (~ or +). A :where() or :is()
 * round the whole selector, its bracket closing at the end, is looked inside: each selector in it must do the same.
 * (In the code this reads a string's inside is blank, so a bracket in an attribute's value never counts.)
 */
function inPicture(selector, frame) {
  const s = selector.trim();
  const wrap = /^:(?:where|is)\(/.exec(s);
  if (wrap) {
    let depth = 0;
    let close = -1;
    for (let i = wrap[0].length - 1; i < s.length && close < 0; i++) {
      if (s[i] === "(") depth++;
      else if (s[i] === ")" && --depth === 0) close = i;
    }
    return close === s.length - 1 && selectorsIn(s.slice(wrap[0].length, close)).every((q) => inPicture(q, frame));
  }
  if (!frame.test(s)) return false;
  // The frame's own compound selector ends at the first space or combinator outside brackets and parentheses.
  let depth = 0;
  let i = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (depth === 0 && /[\s>~+|]/.test(c)) break;
  }
  return !/^[~+|]/.test(s.slice(i).trimStart());
}

/**
 * In a picture's stylesheet, each movement that is not a @keyframes, with the selector of the rule it is in, when one of
 * that rule's selectors could find something outside the picture (inPicture).
 */
function unscoped({ css: file, frame, text: written }) {
  // The selector is tested in `code`, where a string's inside is blank, and quoted from `text`, as it is written.
  const { text, code } = parse(read(file), true);
  const at = [];
  for (const p of STYLE) {
    for (const m of code.matchAll(p.re)) if (!(p.still && STILL.test(code.slice(m.index + m[0].length))) && !m[0].startsWith("@")) at.push(m.index);
  }
  at.sort((a, b) => a - b);
  const out = [];
  const open = [];
  let start = 0;
  let next = 0;
  for (let i = 0; i <= code.length && next < at.length; i++) {
    while (next < at.length && at[next] <= i) {
      const rule = [...open].reverse().find((s) => !s.code.startsWith("@"));
      if (!rule || !selectorsIn(rule.code).every((q) => inPicture(q, frame)) || (written && !selectorsIn(rule.text).every((q) => written.test(q.trim())))) out.push([rule?.text || "(outside any rule)", lineOf(code, at[next])]);
      next++;
    }
    const c = code[i];
    if (c === "{") {
      open.push({ code: code.slice(start, i).trim(), text: text.slice(start, i).trim() });
      start = i + 1;
    } else if (c === "}") {
      open.pop();
      start = i + 1;
    } else if (c === ";") start = i + 1;
  }
  return out;
}

const now = {};
const where = {};
for (const root of roots) {
  for (const file of walk(root, skip, /\.(?:[cm]?js|jsx|ts|tsx|css|mdx)$/)) {
    const found = movements(file);
    if (!found.length) continue;
    now[file] = {};
    where[file] = {};
    for (const [kind, line] of found) {
      now[file][kind] = (now[file][kind] ?? 0) + 1;
      (where[file][kind] ??= []).push(line);
    }
  }
}

if (printing || custom) {
  const files = Object.keys(now).sort();
  const row = (f) => `  ${JSON.stringify(f)}: { ${Object.entries(now[f]).sort().map(([k, n]) => `${JSON.stringify(k)}: ${n}`).join(", ")} },`;
  console.log(`{\n${files.map(row).join("\n")}\n}`);
  if (custom) process.exit(0);
}

const tied = [];
for (const [file, kinds] of Object.entries(now)) {
  if (PICTURES.some((p) => p.css === file)) continue;
  for (const kind of Object.keys(kinds)) if (SCROLL_TIED.test(kind)) tied.push(`  ${file}: ${kind} (line ${where[file][kind].join(", ")})`);
}
for (const p of PICTURES) {
  if (!now[p.css]) continue;
  for (const [rule, line] of unscoped(p)) {
    tied.push(`  ${p.css}: line ${line} moves something, but its rule does not start each selector at the picture's frame and step into it: ${rule.replace(/\s+/g, " ")}`);
  }
}
for (const root of roots) {
  for (const file of walk(root, skip, /\.(?:[cm]?js|jsx|ts|tsx|mdx)$/)) {
    const { text, code } = parse(read(file), false);
    for (const p of PICTURES) {
      const n = (code.match(p.tag) ?? []).length;
      if (n > (p.pages.includes(file) ? 1 : 0)) tied.push(`  ${file}: draws the picture of ${p.file} ${n} ${n === 1 ? "time" : "times"}`);
      if (file !== p.file) for (const m of text.matchAll(p.named)) tied.push(`  ${file}: makes a picture's frame, ${p.says} (line ${lineOf(text, m.index)})`);
    }
  }
}
if (tied.length) {
  console.error("Motion check failed: something is tied to the scroll outside the one picture a page (decision 0036).\n");
  for (const t of tied) console.error(t);
  console.error(
    PICTURES.map(
      (p) =>
        `\nIn ${p.css}, every selector of a rule that moves something starts at the picture's frame (${p.says}) and steps into it (a space or >).` +
        `\nOnly ${p.file} may draw that frame (other code may name it only in a selector), and the picture is drawn once on each of ${p.pages.join(" and ")}.`,
    ).join("") + "\nNothing else may tie an animation to the scroll.",
  );
  process.exit(1);
}

const fresh = [];
for (const [file, kinds] of Object.entries(now)) {
  for (const [kind, n] of Object.entries(kinds)) {
    const allowed = BASELINE[file]?.[kind] ?? 0;
    if (n > allowed) fresh.push(`  ${file}: ${kind} ${n} ${n === 1 ? "time" : "times"}, the list says ${allowed} (line ${where[file][kind].join(", ")})`);
  }
}
const fewer = [];
for (const [file, kinds] of Object.entries(BASELINE)) {
  for (const [kind, n] of Object.entries(kinds)) if ((now[file]?.[kind] ?? 0) < n) fewer.push(`  ${file}: ${kind} ${now[file]?.[kind] ?? 0}, the list says ${n}`);
}
if (!custom && existsSync("package.json")) {
  const pkg = JSON.parse(read("package.json"));
  for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    for (const name of Object.keys(pkg[field] ?? {})) if (LIBRARIES.test(name)) libraries.push(`  package.json: ${name} (${field})`);
  }
}
if (libraries.length) {
  console.error("Motion check failed: an animation, smooth-scroll or carousel library.\n");
  for (const l of libraries) console.error(l);
  console.error("\nDESIGN.md, Banned: an animation library. What moves on the site is CSS, or a few lines of its own, on the theme's motion tokens.\n");
}
if (fresh.length) {
  console.error("Motion check failed: something moves that is not on the list in scripts/check-motion.mjs.\n");
  for (const f of fresh) console.error(f);
  console.error(
    "\nDESIGN.md, Motion: something moves only because a person pointed at, pressed, chose, typed, dragged or opened something, or while they wait." +
      "\nIf this does, give it its own reduced-motion guard, add it to the list with a line saying what it is, and say so in your report.",
  );
}
if (fewer.length) {
  console.error("Motion check failed: these move less than the list in scripts/check-motion.mjs says.\n");
  for (const f of fewer) console.error(f);
  console.error(
    "\nLower each count, or take the line off, in the change that took the movement out, so the list says what the code moves" +
      "\nand has no room for something new to take its place unseen.",
  );
}
if (libraries.length || fresh.length || fewer.length) process.exit(1);
const total = Object.values(now).reduce((n, kinds) => n + Object.values(kinds).reduce((a, b) => a + b, 0), 0);
console.log(`motion check ok (${total} movements in ${Object.keys(now).length} files, all on the list)`);
