// Fails when something new moves (DESIGN.md, Motion; decision 0035).
//
// BASELINE below lists everything the site's own code moves, file by file: for each file, how many of each kind of
// movement it holds. A count may fall (lower it here) and may not rise, and a file that is not on the list may not
// move anything. What is counted, outside comments:
//  - in a stylesheet: each transition and animation declaration (`transition`, `animation` and their longhands, but
//    not `none`), each @keyframes, a view transition (`view-transition-name`, `::view-transition-*`) and smooth
//    scrolling;
//  - in a class: Tailwind's `transition*` and `animate-*` utilities, with their variants (`motion-safe:animate-spin`);
//  - in script: a transition or animation set as a style or handed to a sortable list (`transition:`,
//    `.style.transition =`), the Web Animations API (`.animate(`), a view transition (`startViewTransition`,
//    `viewTransitionName`), SVG's own animation (`<animate>`, `beginElement`) and smooth scrolling.
// What Astryx's own components draw (a button's press, a menu, a dialog, a sheet, a toast) moves on the theme's
// motion tokens and is Astryx's, so it is not counted; the theme's own lines are. A requestAnimationFrame loop is not
// counted either: the code uses it to measure and to move focus, not to move things.
// The design lab (app/lab, components/lab) is left out, and so are the theme's built files (exhbt.css, exhbt.js).
//
// Something new that moves needs a reason the Motion rule accepts (a person pressed, chose, typed, dragged or opened
// something, or is waiting), its own reduced-motion guard, and a line here saying what it is.
//
// Run it with `npm run check:motion`. `--print` prints what every file moves now, in the list's own shape. To count
// somewhere else: node scripts/check-motion.mjs <folder>... (the list is then not used).
import { isLab, read, walk } from "./lib-walk.mjs";

/** What each file moves (16 Dec 2026). A count may come down; it may not go up. */
const BASELINE = {
  // Answers to a hover, a press or a choice.
  // Link underlines, a field's border, the outline button's border, a linked card's 2px lift (.card-link) and a
  // question's plus turning to a cross (five transitions); the trust ticks' fill (.tick-in, which nothing turns on
  // yet) and its keyframes; the waiting bar's keyframes (used by the roadmap's waiting screens below). Then Home's
  // looks melting (decision 0035): the melt's parts, its three timings, and its reduced-motion guard.
  "app/globals.css": {
    "@keyframes indeterminate": 1,
    "@keyframes tick-in": 1,
    animation: 1,
    transition: 5,
    "::view-transition": 1,
    "::view-transition-group": 2,
    "::view-transition-image-pair": 1,
    "::view-transition-old": 2,
    "::view-transition-new": 2,
    "animation-duration": 1,
    "animation-timing-function": 1,
    "animation-fill-mode": 1,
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
  { re: /(?<=[\s{;]|^)((?:transition|animation|scroll-timeline|view-timeline)(?:-[a-z]+)*)\s*:/g, kind: (m) => m[1], still: true },
  { re: /@keyframes\s+([\w-]+)/g, kind: (m) => `@keyframes ${m[1]}` },
  { re: /(?<=[\s{;]|^)(view-transition-(?:name|class))\s*:/g, kind: (m) => m[1], still: true },
  { re: /::view-transition(?:-[a-z-]+)?/g, kind: (m) => m[0] },
  { re: /(?<=[\s{;]|^)scroll-behavior\s*:\s*smooth\b/g, kind: () => "scroll-behavior: smooth" },
];

/** In script. `text: true` reads the strings as well (the match itself must start outside one). */
const SCRIPT = [
  { re: /(?<![\w$.])((?:transition|animation)(?:[A-Z][a-z]+)*)\s*:/g, kind: (m) => `${m[1]}:`, still: true },
  { re: /\.style\.((?:transition|animation)\w*)\s*=(?!=)/g, kind: (m) => `.style.${m[1]} =`, still: true },
  { re: /\.setProperty\(\s*["'`]((?:transition|animation|view-transition)[\w-]*)["'`]/g, kind: (m) => `setProperty("${m[1]}")`, text: true },
  { re: /\.animate\s*\(/g, kind: () => ".animate()" },
  { re: /\bnew\s+(Animation|KeyframeEffect)\b/g, kind: (m) => `new ${m[1]}` },
  { re: /\bstartViewTransition\b/g, kind: () => "startViewTransition" },
  { re: /\bviewTransition(?:Name|Class)\b\s*(?:[:=](?!=))?/g, kind: () => "viewTransitionName", still: true },
  { re: /<(animate|animateTransform|animateMotion|set)(?=[\s/>])/g, kind: (m) => `<${m[1]}>` },
  { re: /\bcreateElementNS\([^)]*?["'`](animate|animateTransform|animateMotion|set)["'`]/g, kind: (m) => `<${m[1]}>`, text: true },
  { re: /\bbeginElement(?:At)?\s*\(/g, kind: () => "beginElement()" },
  { re: /\b(?:behavior|scrollBehavior)\s*:[^,}\n]*["'`]smooth["'`]/g, kind: () => "smooth scrolling", text: true },
];

/** Tailwind's moving utilities, with any variants: transition, transition-colors, motion-safe:animate-spin, [transition:...]. */
const CLASS =
  /(?<![\w\-[:])((?:[\w-]+:)*)(transition(?:-(?:all|colors|opacity|shadow|transform|discrete|\[[^\]\s]*\]))?|animate-(?!none(?![\w-]))(?:[a-z][\w-]*|\[[^\]\s]*\])|\[(?:transition|animation)[\w-]*:[^\]\s]*\])(?![\w-]|\s*:)/g;
/** A plain "transition" counts only in a string that reads as classes (another utility with a variant, a number or a bracket), not in a sentence. */
const CLASSES = /(?:^|\s)!?-?(?:[\w-]+:)*[a-z][\w-]*-(?:\d|\[|\()|(?:^|\s)[a-z][\w-]*:[a-z[-]/;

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
  for (const { at, body } of strings) {
    for (const c of body.matchAll(CLASS)) {
      if (!c[1] && c[2] === "transition" && !CLASSES.test(body)) continue;
      found.push([`${c[1]}${c[2]}`, lineOf(text, at + c.index)]);
    }
    // Stylesheet text in a string (it has a brace or a semicolon); its classes are blanked first so none counts twice.
    if (/[{;]/.test(body)) run(STYLE, body.replace(CLASS, blank), at);
  }
  return found;
}

const now = {};
const where = {};
for (const root of roots) {
  for (const file of walk(root, skip, /\.(ts|tsx|css|mdx)$/)) {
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
if (fresh.length) {
  console.error("Motion check failed: something moves that is not on the list in scripts/check-motion.mjs.\n");
  for (const f of fresh) console.error(f);
  console.error(
    "\nDESIGN.md, Motion: something moves only because a person pressed, chose, typed, dragged or opened something, or while they wait." +
      "\nIf this does, give it its own reduced-motion guard, add it to the list with a line saying what it is, and say so in your report.",
  );
  process.exit(1);
}
if (fewer.length) console.log(`These move less than the list says, so their counts can come down in scripts/check-motion.mjs:\n${fewer.join("\n")}`);
const total = Object.values(now).reduce((n, kinds) => n + Object.values(kinds).reduce((a, b) => a + b, 0), 0);
console.log(`motion check ok (${total} movements in ${Object.keys(now).length} files, all on the list)`);
