// Fails when a new file raises something with a shadow (decision 0033, the second of the six: nothing is raised
// but what floats or what is the work).
//
// A file counts when it uses `shadow-pack` or Astryx's `--shadow-high` (what a block casts while it is dragged,
// DESIGN.md's dragging rule), or passes elevation="low", "med" or "high" to anything. The files that did so when this
// check was written are listed below. The list only ever gets shorter: a job that flattens a screen
// takes its files off it. A file that is not on the list and raises something fails the check.
// The work shadow (`--exhbt-shadow-work`, decision 0035) is the work in its frame's own, on the marketing pages: only
// the frame's file may use it, and a file that names it anywhere else fails the check too. The frame (and Preview,
// which draws it) takes the pack shadow unless asked for the work shadow with `shadow="work"`, and only the marketing
// pages and the parts of Home that show the work may ask (MARKETING, below). Anywhere else a `shadow` prop or key may
// only be the pack shadow written out (`shadow="pack"`, or no `shadow` at all): a condition or a constant could be the
// work shadow, so it fails as an ask does. Preview alone may hand the frame the `shadow` it was given.
// It reads app, components and lib. The design lab (app/lab, components/lab) is left out: it is not part of the
// product.
//
// Run it with `npm run check:raised`. To count a different place: node scripts/check-raised.mjs <folder>...
import { readFileSync } from "node:fs";
import { isLab, walk } from "./lib-walk.mjs";

/** Files that raise something today (26 Nov 2026). Take a file off when it is flattened; never add one. */
const BASELINE = new Set([
  "app/(app)/portfolio/Builder.tsx",
  "app/(app)/portfolio/Preview.tsx",
  "app/(app)/portfolio/StepProjects.tsx",
  "app/(marketing)/what-is-an-exhbt/page.tsx",
  "app/globals.css",
  "components/editor/PreviewArrange.tsx",
  "components/editor/Sections.tsx",
  "components/exhbt-editor/css/core.css",
  "components/exhbt-editor/css/draft-tools.css",
  "components/exhbt-editor/css/drag.css",
  "components/exhbt-editor/css/flow.css",
  "components/exhbt-editor/css/phone.css",
  "components/exhbt-editor/css/topbar.css",
  "components/exhbt/Exhbt.tsx",
  "components/exhbt/ExhbtTile.tsx",
  "components/exhbt/PortfolioHeader.tsx",
  "components/home/BrowserFrame.tsx",
  "components/home/HowItWorks.tsx",
  "components/portfolio/ExtraTiles.tsx",
  "components/portfolio/PortfolioHome.tsx",
  "components/team/MatchPrompt.tsx",
]);

/**
 * Files allowed to raise something because it floats over the page for a moment (decision 0033, the second: "nothing
 * is raised but what floats or what is the work"). Unlike the baseline, these stay: add one only when it truly floats.
 */
const FLOATS = new Set([
  // The portfolio editor's lifted copy while a part is dragged (.pe-lifted), DESIGN.md's dragging rule; portfolio release 2.
  // Its toolbars, over the part they act on, float too.
  "components/portfolio-editor/css/arrange.css",
  // The row being dragged in the portfolio editor's phone reorder sheet (.pe-reorder-row), DESIGN.md's dragging rule.
  "components/portfolio-editor/css/phone.css",
  // A tile of the wall while it is carried by hand (.pe-ghost) or lifted by a key ([data-away="keys"]), the same rule.
  "components/portfolio-editor/css/wall.css",
  // The story's turn while it is dragged to another step (.xe-turn[data-dragging]), the same rule.
  "components/exhbt-editor/css/story.css",
]);

/**
 * The one file allowed the work shadow (decision 0035): the frame the work sits in on the marketing pages, which takes
 * it when it is asked to. The app's screens that show the same frame keep the pack shadow.
 */
const WORK = new Set(["components/home/BrowserFrame.tsx"]);

/**
 * Files that may ask the frame for the work shadow (`shadow="work"`): the marketing pages, and the parts of Home that
 * show the work. BrowserFrame and Preview are not among them: their default is the pack shadow, which the app keeps.
 */
const MARKETING = (f) => f.startsWith("app/(marketing)/") || ["components/home/CvBeside.tsx", "components/home/LookPreview.tsx"].includes(f);

/** A `shadow` prop or key (not `box-shadow`, not `.shadow`), up to its value. */
const SHADOW_AT = /(?<![\w$.-])shadow\s*(?:=(?!=)|:)\s*/g;
/** The pack shadow written out, and nothing after it but the end of the value: `"pack"`, `{"pack"}`, `"pack" as const`. */
const PACK = /^(?:\{\s*)?(["'`])pack\1(?:\s+as\s+const)?(?:\s*\})?(?=\s*(?:[,;)\]}>]|\/>|[\w-]+\s*=(?!=)|$))/;
/** Preview hands BrowserFrame the `shadow` it was given; its own default is "pack". */
const HANDS_ON = { "components/home/Preview.tsx": /^\{\s*shadow\s*\}/ };

/** Comments and strings, whichever starts first, so a comment is blanked and a string is known as one. */
const TOKENS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
const blank = (s) => s.replace(/[^\n]/g, " ");
/** A script with its comments blanked: `text` keeps its strings, `code` blanks their insides too (same offsets). */
function parse(src) {
  let text = "";
  let code = "";
  let last = 0;
  for (const m of src.matchAll(TOKENS)) {
    const t = m[0];
    text += src.slice(last, m.index);
    code += src.slice(last, m.index);
    text += t[0] === "/" ? blank(t) : t;
    code += t[0] === "/" ? blank(t) : t[0] + blank(t.slice(1, -1)) + t.at(-1);
    last = m.index + t.length;
  }
  return { text: text + src.slice(last), code: code + src.slice(last) };
}
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

const RAISED = /shadow-pack|--shadow-high|elevation=\{?["'](?:low|med|high)/;
const WORK_SHADOW = /--exhbt-shadow-work/;
const roots = process.argv.length > 2 ? process.argv.slice(2) : ["app", "components", "lib"];
const found = [];
const work = [];
const strayAsks = [];
for (const root of roots) {
  for (const f of walk(root, isLab, /\.(ts|tsx|css|mdx)$/)) {
    const src = readFileSync(f, "utf8");
    if (RAISED.test(src)) found.push(f);
    if (WORK_SHADOW.test(src)) work.push(f);
    if (MARKETING(f) || f.endsWith(".css")) continue;
    // Outside the marketing pages, a `shadow` written in code may only be the pack shadow, written out.
    const { text, code } = parse(src);
    for (const m of code.matchAll(SHADOW_AT)) {
      const value = text.slice(m.index + m[0].length);
      if (!PACK.test(value) && !HANDS_ON[f]?.test(value)) strayAsks.push(`${f} (line ${lineOf(text, m.index)})`);
    }
  }
}

const fresh = found.filter((f) => !BASELINE.has(f) && !FLOATS.has(f));
const gone = [...BASELINE].filter((f) => !found.includes(f));
const strayWork = work.filter((f) => !WORK.has(f));
if (fresh.length) {
  console.error("Raised check failed: these files raise something and are not on the baseline (shadow-pack, Astryx's --shadow-high, or elevation low, med or high):\n");
  for (const f of fresh) console.error(`  ${f}`);
  console.error("\nFlat is the rule (decision 0033, the second). If it truly floats (a menu, a dialog, a toast), say so in your report and ask for it to be allowed.");
  process.exit(1);
}
if (strayWork.length) {
  console.error("Raised check failed: these files use the work shadow (--exhbt-shadow-work), which only the work's frame takes:\n");
  for (const f of strayWork) console.error(`  ${f}`);
  console.error("\nDecision 0035: the work in its frame takes it on the marketing pages, through components/home/BrowserFrame.tsx. Everything else keeps the pack shadow or Astryx's elevation.");
  process.exit(1);
}
if (strayAsks.length) {
  console.error('Raised check failed: these give a shadow something other than "pack" (the work shadow, or a value that could be it) and are not marketing pages:\n');
  for (const f of strayAsks) console.error(`  ${f}`);
  console.error(
    "\nDecision 0035: the work shadow is for the work in its frame on the marketing pages. A screen in the app keeps the pack shadow, the frame's default:" +
      '\nwrite shadow="pack", or leave shadow out.',
  );
  process.exit(1);
}
if (gone.length && process.argv.length <= 2) {
  console.log(`Flattened, so they can come off the baseline in scripts/check-raised.mjs:\n${gone.map((f) => `  ${f}`).join("\n")}`);
}
console.log(`raised check ok (${found.length} files still raise something; the baseline holds ${BASELINE.size})`);
