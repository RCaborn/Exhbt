// Fails when something new moves (DESIGN.md, Motion; decision 0035).
//
// BASELINE below lists everything the site's own code moves, file by file: for each file, how many of each kind of
// movement it holds. A count may fall (lower it here) and may not rise, and a file that is not on the list may not
// move anything. What is counted, outside comments:
//  - in a stylesheet: each transition and animation declaration (`transition`, `animation` and their longhands, but
//    not `none`), each @keyframes, a view transition (`view-transition-name`, `::view-transition-*`,
//    `@view-transition`) and smooth scrolling;
//  - in a class: Tailwind's `transition-*`, `animate-*` and `scroll-smooth` utilities, with their variants
//    (`motion-safe:animate-spin`), wherever they are written. A plain `transition` is also an English word, so it
//    counts where it can only be a class: in a `className` or `class` attribute, in an argument of a class helper
//    (`cx`, `clsx`, `cn`, `classNames`, `twMerge`, `twJoin`), in `@apply`, or in a string that holds another
//    utility with a variant, a number or a bracket;
//  - in script: a transition or animation set as a style or handed to a sortable list (`transition:`,
//    `.style.transition =`, `.style["transition"] =`, or in style text set as `cssText` or a `style` attribute), the Web
//    Animations API (`.animate(`), a view transition (`startViewTransition`, `viewTransitionName`), SVG's own
//    animation (`<animate>`, `beginElement`), smooth scrolling (`behavior: "smooth"`, `scrollBehavior = "smooth"`), a
//    video or a sound that plays by itself or that a script starts (`autoPlay`, `.play()`), and `<marquee>`.
// It also fails, whatever the list says, on an animation, smooth-scroll or carousel library (LIBRARIES, below) in
// package.json or imported anywhere it reads.
//
// What it cannot see: movement a script draws a frame at a time (a requestAnimationFrame loop, a timer), an animated
// picture, a plain `transition` class kept in a variable away from any className or helper, and a style or a class
// name pieced together while the page runs (from parts, or across lines of a template). The code uses
// requestAnimationFrame today to measure and to move focus, not to move things. What Astryx's own components draw (a
// button's press, a menu, a dialog, a sheet, a toast) moves on the theme's motion tokens and is Astryx's, so it is
// not counted; the theme's own lines are.
// The design lab (app/lab, components/lab) is left out, and so are the theme's built files (exhbt.css, exhbt.js).
//
// Something new that moves needs a reason the Motion rule accepts (a person pointed at, pressed, chose, typed, dragged
// or opened something, or is waiting), its own reduced-motion guard, and a line here saying what it is.
//
// Tied to the scroll (decision 0036): one picture a page, the example exhbt on Home and on What is an exhbt, is put
// together as it is scrolled into view. Its rules live in SCROLL_FILE, and each rule there that moves something is
// scoped to the picture ([data-example-parts]). Anything tied to the scroll anywhere else fails, whatever the list
// says (a timeline, a range or a timeline's scope in a stylesheet, a class or a script), and so does drawing the
// picture (<ExamplePicture>) anywhere but once on each of PICTURE_PAGES.
//
// Run it with `npm run check:motion`. `--print` prints what every file moves now, in the list's own shape. To count
// somewhere else: node scripts/check-motion.mjs <folder>... (the list is then not used).
import { existsSync } from "node:fs";
import { isLab, read, walk } from "./lib-walk.mjs";

/** The only stylesheet that may tie an animation to the scroll, and what it holds. */
const SCROLL_FILE = "components/home/example-parts.css";
/** A kind of movement that is tied to the scroll. */
const SCROLL_TIED = /animation-(?:timeline|range)|(?:view|scroll)-timeline|timeline-scope|animation(?:Timeline|Range)|(?:[Vv]iew|[Ss]croll)Timeline|timelineScope/;
/** The picture, which every moving rule in SCROLL_FILE names in each of its selectors. */
const PICTURE = "[data-example-parts";
/** The pages that draw the picture, once each. No other file may draw it, so no page can have two. */
const PICTURE_PAGES = ["app/(marketing)/page.tsx", "app/(marketing)/what-is-an-exhbt/page.tsx"];

/** What each file moves (16 Dec 2026). A count may come down; it may not go up. */
const BASELINE = {
  // Answers to a hover, a press or a choice.
  // Link underlines, a field's border, the outline button's border, a linked card's 2px lift (.card-link) and a
  // question's plus turning to a cross (five transitions); the trust ticks' fill (.tick-in, which nothing turns on
  // yet) and its keyframes; the waiting bar's keyframes (used by the roadmap's waiting screens below). Then Home's
  // looks melting (decision 0035): the melt's parts, the old look's fade and its keyframes, and its reduced-motion guard.
  "app/globals.css": {
    "@keyframes indeterminate": 1,
    "@keyframes tick-in": 1,
    animation: 2,
    transition: 5,
    "::view-transition": 1,
    "::view-transition-group": 2,
    "::view-transition-image-pair": 1,
    "::view-transition-old": 2,
    "::view-transition-new": 2,
    "@keyframes home-look-off": 1,
  },
  // Home's looks melt (decision 0035): the page in the frame is named while it melts, if the browser can and
  // reduced motion is not asked for.
  "components/home/LookPreview.tsx": { startViewTransition: 2, viewTransitionName: 1 },
  // Your shape on the skill radar travels when Now or After is pressed (decision 0035): a copy over the real shape,
  // with SVG's own animation, never drawn under reduced motion.
  "components/charts/SkillRadar.tsx": { "<animate>": 1, "beginElement()": 1 },
  // The Button's hover and press move only what --exhbt-button-moves names.
  "themes/exhbt/exhbtTheme.ts": { "transitionProperty:": 1 },
  // Add an exhbt: a way or a layout lifts under the pointer; a part of the drafting picture fills as it is drafted.
  "app/(app)/exhbts/new/add-exhbt.css": { transition: 2 },
  // A person's page: a project's tile lifts under the pointer; the previous and next cards change colour.
  "components/portfolio/PortfolioHome.tsx": { "transition-[transform,border-color]": 1 },
  "components/portfolio/ProjectNav.tsx": { "transition-colors": 1 },
  // The portfolio editor: a look's swatch ring as it is chosen, the intro's tools as they show, a part's tools as
  // they show, and the outline that marks the part a person was sent to.
  "components/portfolio-editor/css/bar.css": { transition: 2 },
  "components/portfolio-editor/css/arrange.css": { transition: 1 },
  "components/portfolio-editor/css/core.css": { "@keyframes pe-mark": 1, animation: 1 },
  // The finish (decision 0033, the fourth): once a person publishes, its ticks fill and the address settles.
  "components/finish/finish.css": { "@keyframes finish-fill": 1, "@keyframes finish-settle": 1, animation: 2, "animation-delay": 3 },
  // The trust ticks' delays, with .tick-in above.
  "components/exhbt/TrustBadge.tsx": { "animationDelay:": 1 },
  // The example exhbt on Home and on What is an exhbt (decision 0036): its parts arrive whole and its marks draw as it
  // is scrolled into view. The one file that may tie an animation to the scroll (SCROLL_FILE below).
  "components/home/example-parts.css": {
    "@keyframes example-held": 1,
    "@keyframes example-draw-down": 1,
    "@keyframes example-draw-right": 1,
    "@keyframes example-draw-left": 1,
    animation: 4,
    "animation-name": 1,
    "animation-range": 4,
    "animation-timeline": 9,
    "timeline-scope": 1,
    "view-timeline": 5,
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
  "components/exhbt-editor/flow/FlowList.tsx": { ".animate()": 1, "smooth scrolling": 1 },

  // The portfolio editor scrolls to the part a person chose or was sent to.
  "components/portfolio-editor/Address.tsx": { "smooth scrolling": 2 },
  "components/portfolio-editor/VisitorView.tsx": { "smooth scrolling": 1 },
  "components/portfolio-editor/bar/strip.tsx": { "smooth scrolling": 1 },
  "components/portfolio-editor/runtime-core.ts": { "smooth scrolling": 1 },

  // Waiting, and only while the wait lasts: the waiting bar, a spinner on a busy button, the placeholder blocks.
  "app/(app)/exhbts/new/DraftForm.tsx": { "motion-safe:animate-spin": 1 },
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

/** In a stylesheet, and in stylesheet text a script carries in a string. */
const STYLE = [
  { re: /(?<=[\s{;]|^)((?:transition|animation|scroll-timeline|view-timeline|timeline-scope)(?:-[a-z]+)*)\s*:/g, kind: (m) => m[1], still: true },
  { re: /@keyframes\s+([\w-]+)/g, kind: (m) => `@keyframes ${m[1]}` },
  { re: /(?<=[\s{;]|^)(view-transition-(?:name|class))\s*:/g, kind: (m) => m[1], still: true },
  { re: /::view-transition(?:-[a-z-]+)?/g, kind: (m) => m[0] },
  // A view transition between pages (`@view-transition { navigation: auto }`).
  { re: /@view-transition\b/g, kind: () => "@view-transition" },
  { re: /(?<=[\s{;]|^)scroll-behavior\s*:\s*smooth\b/g, kind: () => "scroll-behavior: smooth" },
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
  // A video or a sound that plays by itself (not `autoPlay={false}`) or that a script starts, and the old scrolling banner.
  { re: /\bauto[Pp]lay\b(?!\s*=\s*\{?\s*false\b)/g, kind: () => "autoplay" },
  { re: /\.play\s*\(\s*\)/g, kind: () => ".play()" },
  { re: /<marquee\b/gi, kind: () => "<marquee>" },
];

/** Tailwind's moving utilities, with any variants: transition, transition-colors, motion-safe:animate-spin, scroll-smooth, [transition:...]. */
const CLASS =
  /(?<![\w\-[:])((?:[\w-]+:)*)(transition(?:-(?:all|colors|opacity|shadow|transform|discrete|\[[^\]\s]*\]))?|animate-(?!none(?![\w-]))(?:[a-z][\w-]*|\[[^\]\s]*\])|scroll-smooth|\[(?:transition|animation|view-timeline|scroll-timeline|timeline-scope)[\w-]*:[^\]\s]*\])(?![\w-]|\s*:)/g;
/** A string that reads as classes wherever it is: it holds another utility with a variant, a number or a bracket. */
const CLASSES = /(?:^|\s)!?-?(?:[\w-]+:)*[a-z][\w-]*-(?:\d|\[|\()|(?:^|\s)[a-z][\w-]*:[a-z[-]/;
/** Where a string can only be classes: a className or class attribute's value, or what a class helper is given. */
const CLASS_AT = /\bclass(?:Name)?\s*=\s*(?=["'`{])|\b(?:cx|clsx|cn|classNames|twMerge|twJoin)\s*(?=\()/g;

/** The stretches of `code` where a string can only be classes, as [start, end] offsets. */
function classPlaces(code) {
  const places = [];
  for (const m of code.matchAll(CLASS_AT)) {
    const start = m.index + m[0].length;
    const open = code[start];
    // A string: to its closing quote (a string's inside is blank in `code`, so the next quote of its kind closes it).
    if (open !== "{" && open !== "(") {
      places.push([start, code.indexOf(open, start + 1)]);
      continue;
    }
    // An expression or a call's arguments: to the bracket that closes it.
    let depth = 0;
    for (let i = start; i < code.length; i++) {
      if ("{([".includes(code[i])) depth++;
      else if ("})]".includes(code[i]) && --depth === 0) {
        places.push([start, i]);
        break;
      }
    }
  }
  return places;
}

/**
 * Libraries that move things for you: animation, smooth scrolling, carousels, typing and counting effects. The site
 * moves nothing that CSS or a few lines of its own cannot, so one of these in package.json or an import fails the
 * check whatever the list says (DESIGN.md, Banned: an animation library).
 */
const LIBRARIES =
  /^(?:framer-motion|motion|motion-dom|popmotion|@motionone\/.+|gsap|@gsap\/.+|animejs|react-spring|@react-spring\/.+|react-motion|react-transition-group|@formkit\/auto-animate|velocity-animate|lottie-web|lottie-react|@lottiefiles\/.+|@rive-app\/.+|@theatre\/.+|@mojs\/core|aos|react-reveal|react-awesome-reveal|lenis|@studio-freight\/lenis|locomotive-scroll|smooth-scrollbar|tailwindcss-animate|tw-animate-css|swiper|embla-carousel(?:-.+)?|keen-slider|react-slick|slick-carousel|@splidejs\/.+|flickity|typed\.js|react-type-animation|countup\.js|react-countup)$/;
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
    for (const m of code.matchAll(/@apply\b[^;]*/g)) for (const c of m[0].matchAll(CLASS)) found.push([`${c[1]}${c[2]}`, lineOf(text, m.index + c.index)]);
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
    for (const c of body.matchAll(CLASS)) {
      // A plain "transition" may be a word in a sentence: it counts where it can only be a class.
      if (!c[1] && c[2] === "transition" && !CLASSES.test(body) && !places.some(([a, b]) => at > a && at <= b)) continue;
      found.push([`${c[1]}${c[2]}`, lineOf(text, at + c.index)]);
    }
    // Stylesheet text in a string (it has a brace or a semicolon); its classes are blanked first so none counts twice.
    if (/[{;]/.test(body)) run(STYLE, body.replace(CLASS, blank), at);
  }
  return found;
}

/**
 * In SCROLL_FILE, each movement that is not a @keyframes, with the selector of the rule it is in, when that selector
 * does not name the picture in every one of its parts.
 */
function unscoped(file) {
  const { code } = parse(read(file), true);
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
      const rule = [...open].reverse().find((s) => !s.startsWith("@")) ?? "";
      const parts = rule.split(/,(?![^(]*\))/).map((s) => s.trim());
      if (!rule || parts.some((s) => !s.includes(PICTURE))) out.push([rule || "(outside any rule)", lineOf(code, at[next])]);
      next++;
    }
    const c = code[i];
    if (c === "{") {
      open.push(code.slice(start, i).trim());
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
  if (file === SCROLL_FILE) continue;
  for (const kind of Object.keys(kinds)) if (SCROLL_TIED.test(kind)) tied.push(`  ${file}: ${kind} (line ${where[file][kind].join(", ")})`);
}
if (now[SCROLL_FILE]) for (const [rule, line] of unscoped(SCROLL_FILE)) tied.push(`  ${SCROLL_FILE}: line ${line} moves something outside the picture: ${rule.replace(/\s+/g, " ")}`);
for (const root of roots) {
  for (const file of walk(root, skip, /\.(?:[cm]?js|jsx|ts|tsx|mdx)$/)) {
    const n = (parse(read(file), false).code.match(/<ExamplePicture\b/g) ?? []).length;
    if (n > (PICTURE_PAGES.includes(file) ? 1 : 0)) tied.push(`  ${file}: draws the example picture ${n} ${n === 1 ? "time" : "times"}`);
  }
}
if (tied.length) {
  console.error("Motion check failed: something is tied to the scroll outside the one picture a page (decision 0036).\n");
  for (const t of tied) console.error(t);
  console.error(`\nOnly ${SCROLL_FILE} may tie an animation to the scroll, and only for the picture (${PICTURE}...]), drawn once on each of ${PICTURE_PAGES.join(" and ")}.`);
  process.exit(1);
}

const fresh = [];
for (const [file, kinds] of Object.entries(now)) {
  for (const [kind, n] of Object.entries(kinds)) {
    const allowed = BASELINE[file]?.[kind] ?? 0;
    if (n > allowed) fresh.push(`  ${file}: ${kind} ${n} ${n === 1 ? "time" : "times"}, the list allows ${allowed} (line ${where[file][kind].join(", ")})`);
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
if (libraries.length || fresh.length) process.exit(1);
if (fewer.length) console.log(`These move less than the list says, so their counts can come down in scripts/check-motion.mjs:\n${fewer.join("\n")}`);
const total = Object.values(now).reduce((n, kinds) => n + Object.values(kinds).reduce((a, b) => a + b, 0), 0);
console.log(`motion check ok (${total} movements in ${Object.keys(now).length} files, all on the list)`);
