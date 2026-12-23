// Fails when glass is made anywhere but in its one recipe, made thinner, or laid on glass (decision 0043).
//
// The recipe is the GLASS block of app/globals.css; its measures are GLASS in themes/exhbt/exhbtTheme.ts. This holds:
//  1. backdrop-filter, in any spelling (`backdropFilter`, Tailwind's `backdrop-blur-*` and its other filters), is written
//     in that block and nowhere else, and nothing else sets the recipe's own variables (--glass-*, --exhbt-glass-*);
//  2. in the block, every one is written twice, -webkit- first and the same value both times, as the one blur or as
//     `none`, never as a variable. The other way round, the build drops the plain one and Chrome loses the glass;
//  3. the block keeps its fallbacks: solid until the browser is known to have glass, and solid again for less
//     transparency, more contrast, forced colours and paper. It asks only for `reduce`: Safari and Firefox don't know
//     the question, and asking for `no-preference` would take the glass off them;
//  4. no strength is under its floor (FLOORS). scripts/check-tokens.mjs works out what the words on each come to;
//  5. in a component, no glass class inside another (unless the outer one is `glass-behind`, whose glass is only
//     behind, or the inner one opens in a layer of its own), no ground or shadow on the glass itself, which would win
//     over it, nothing on or round it that blinds it (opacity, a filter, a blend), by class at any width or by style, and
//     none on a part of the page that is there to be read (an article, a section, a form);
//  6. in a stylesheet, no rule outside the recipe gives a glass class a ground, a strength, a filter or a shadow of its
//     own, unless it is made of the recipe's variables;
//  7. there is a second recipe, `glass-fine`, for the start's sheet and the address on its page (decision 0045). Its
//     finer blur is written once, on that class, its two grounds are the two below, and only files in components/start/
//     name it. There is no third.
//
// What it cannot see: glass in glass across two files (the recipe makes the inner one solid, so it shows as a white
// box), a class pieced together while the page runs, and a ground set through another of the part's own class names.
// It reads the whole repo but for the tests, the checks and the design lab (app/lab, components/lab).
//
// Run it with `npm run check:glass`. To try a changed copy: node scripts/check-glass.mjs <folder>, a folder that holds
// app/globals.css and themes/exhbt/exhbtTheme.ts where the repo has them, and any of the other files.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { isLab, walk } from "./lib-walk.mjs";

const root = process.argv[2] ?? ".";
const RECIPE = "app/globals.css";
const THEME = "themes/exhbt/exhbtTheme.ts";
/** The blur, as signed off. */
const BLUR = "blur(9px) saturate(1.7)";
/** The start's own (decision 0045), on `.glass-fine` and nothing else, and the only grounds it may have: a question's, and the build's. */
const FINE = "blur(5px) saturate(2)";
const FINE_RULE = '.glass-fine:not([data-glass="solid"])';
const FINE_GROUNDS = {
  [FINE_RULE]: "linear-gradient(rgb(255 255 255 / 0.68), rgb(255 255 255 / 0.48))",
  '.glass-fine[data-glass="thick"]': "linear-gradient(rgb(255 255 255 / 0.92), rgb(255 255 255 / 0.86))",
};
const FINE_FOLDER = "components/start/";
/** The least of its ground each strength may show, in per cent (decision 0043). Raise one with the theme; never lower one. */
const FLOORS = { clear: 56, bar: 74, panel: 92, "over-dark": 96, ink: 90, mint: 55, "mint-alone": 68, "look-clear": 68, "look-bar": 84, "look-panel": 92 };

const problems = [];
const say = (file, index, src, what) => problems.push(`${file} (line ${src.slice(0, index).split("\n").length}): ${what}`);
const blank = (s) => s.replace(/[^\n]/g, " ");
const uncomment = (src, css) => src.replace(css ? /\/\*[\s\S]*?\*\//g : /\/\*[\s\S]*?\*\/|(?<![:"'`\w])\/\/[^\n]*/g, blank);

/** Any way of writing the filter, and any setting of the recipe's own variables. */
const FILTER = /(?:-webkit-)?backdrop-filter\b|\b(?:Webkit|webkit)?[bB]ackdropFilter\b|(?<![\w-])backdrop-(?:blur|saturate|brightness|contrast|grayscale|hue-rotate|invert|opacity|sepia)(?:-[\w[(][\w.%-]*|(?![\w-]))/g;
const OWN = /--(?:exhbt-)?glass-[\w-]+["'\]]*\s*:/g;

// ── 1 and 5: every file but the recipe and the theme ─────────────────────────────────────────────
const GLASS = /(?:^|\s)glass-(?:clear|bar|panel|ink|fine)(?=\s|$)/;
const BEHIND = /(?:^|\s)glass-behind(?=\s|$)/;
/** Parts that open in a layer of their own over the page, so what is in them is not on the glass round them. */
const LAYERS = /^(?:Dialog|AlertDialog|BottomSheet|Drawer|Popover|HoverCard|DropdownMenu|MoreMenu|ContextMenu|Tooltip|MobileNav|dialog)$/;
/** What lies in the page and is there to be read. */
const READ = /^(?:article|section|main|form|fieldset|figure|blockquote|table)$/;
/** Any of Tailwind's prefixes, `md:` and `group-hover:` and `[&>a]:`, but paper's: on paper the glass is solid already. */
const V = String.raw`(?:^|\s)!?(?:(?!print:)(?:[\w@/*&>=-]|\[[^\]\s]*\]|\([^)\s]*\))+:)*!?`;
const COVERS = new RegExp(String.raw`${V}(?:bg-(?!clip|none|origin)\S+|shadow(?:-\S+|(?=\s|$))|\[(?:background|box-shadow)[\w-]*:\S+)`);
const FADES = new RegExp(String.raw`${V}(?:opacity-(?!100(?:\s|$))\S+|\[opacity:\S+)`);
const FILTERS = new RegExp(String.raw`${V}(?:blur(?:-\S+)?|brightness-\S+|contrast-\S+|saturate-\S+|grayscale\S*|invert\S*|sepia\S*|hue-rotate-\S+|drop-shadow\S*|mix-blend-(?!normal)\S+|mask-\S+|\[(?:filter|mix-blend-mode|mask)[\w-]*:\S+)(?=\s|$)`);
/** The same in a style prop, with the values that do nothing. */
const STYLE_COVERS = /^(?:background(?:Color|Image)?|boxShadow)$/;
const STYLE_BLINDS = /^(?:opacity|(?:Webkit)?[fF]ilter|mixBlendMode|(?:Webkit)?[mM]ask(?:Image)?)$/;
const DOES_NOTHING = /^(?:1|"1"|"none"|"normal"|undefined|null)$/;

/** Every string a className may come to: each side of a choice on its own, and a constant of the same file followed to its words. */
function wordsOf(node, seen = []) {
  if (!node) return [""];
  const go = (n) => wordsOf(n, seen);
  const join2 = (a, b, by = "") => a.flatMap((x) => b.map((y) => x + by + y)).slice(0, 256);
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return node.templateSpans.reduce((out, p) => join2(join2(out, go(p.expression)), [p.literal.text]), [node.head.text]);
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) return go(node.expression);
  if (ts.isConditionalExpression(node)) return [...go(node.whenTrue), ...go(node.whenFalse)];
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.PlusToken) return join2(go(node.left), go(node.right));
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return ["", ...go(node.right)];
    return [...go(node.left), ...go(node.right)];
  }
  if (ts.isArrayLiteralExpression(node)) return node.elements.reduce((out, e) => join2(out, go(e), " "), [""]);
  if (ts.isCallExpression(node)) {
    // `[a, b].join(" ")` and `${a}`.trim() are what they are called on; a helper is all it is handed.
    if (ts.isPropertyAccessExpression(node.expression)) return go(node.expression.expression);
    return node.arguments.reduce((out, e) => join2(out, go(e), " "), [""]);
  }
  if (ts.isIdentifier(node) && !seen.includes(node.text)) {
    const init = constantOf(node);
    return init ? wordsOf(init, [...seen, node.text]) : [""];
  }
  return [""];
}
/** The value of a name declared in the same file: the declaration nearest round where it is used. */
function constantOf(id) {
  for (let scope = id.parent; scope; scope = scope.parent) {
    if (!ts.isBlock(scope) && !ts.isSourceFile(scope) && !ts.isModuleBlock(scope)) continue;
    for (const s of scope.statements) if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === id.text) return d.initializer;
  }
}
/** The names a style prop sets, but for the values that do nothing. */
function stylesOf(node) {
  const out = [];
  const visit = (n) => {
    if (ts.isIdentifier(n) && ts.isJsxExpression(n.parent)) return void (constantOf(n) && visit(constantOf(n)));
    if (ts.isPropertyAssignment(n) && !DOES_NOTHING.test(n.initializer.getText())) out.push(ts.isIdentifier(n.name) || ts.isStringLiteralLike(n.name) ? n.name.text : "");
    ts.forEachChild(n, visit);
  };
  if (node) visit(node);
  return out;
}
function readComponent(file, src) {
  const tree = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  /** `on`: the glass this lies on. `round`: what is round it that would blind it. */
  const visit = (node, on, round) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = ts.isJsxElement(node) ? node.openingElement : node;
      const name = tag.tagName.getText();
      const given = (what) => tag.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === what)?.initializer;
      const ways = wordsOf(given("className"));
      const style = stylesOf(given("style"));
      const at = tag.getStart();
      const told = new Set();
      const tell = (what) => {
        if (!told.has(what)) say(file, at, src, what);
        told.add(what);
      };
      for (const classes of ways.filter((w) => GLASS.test(w))) {
        const glass = classes.match(GLASS)[0].trim();
        if (READ.test(name)) tell(`${glass} on <${name}>. What lies in the page to be read is solid`);
        if (on) tell(`glass inside glass (${glass} in ${on}). Make the inner one plain, or put glass-behind on the outer one if this opens over the page`);
        const cover = classes.match(COVERS)?.[0] ?? style.find((k) => STYLE_COVERS.test(k));
        if (cover) tell(`${cover.trim()} on the glass itself covers it. Take it off`);
        // It may be hidden and shown, or off, but not left half there: its words would be too faint.
        const faint = classes.split(/\s+/).find((c) => FADES.test(c) && !/opacity-0$|disabled:/.test(c));
        const blind = round || classes.match(FILTERS)?.[0] || faint || style.find((k) => STYLE_BLINDS.test(k));
        if (blind) tell(`${blind.trim()} on or round this glass stops it seeing the page. Fade or filter something else`);
      }
      const layer = LAYERS.test(name);
      const outer = ways.find((w) => GLASS.test(w) && !BEHIND.test(w));
      const next = layer ? "" : outer ? outer.match(GLASS)[0].trim() : on;
      const blinds = ways.map((w) => w.match(FADES)?.[0] ?? w.match(FILTERS)?.[0]).find(Boolean) ?? style.find((k) => STYLE_BLINDS.test(k)) ?? "";
      for (const a of tag.attributes.properties) visit(a, "", ""); // What is handed over in a prop is drawn elsewhere.
      if (ts.isJsxElement(node)) for (const child of node.children) visit(child, next, layer ? "" : round || blinds);
      return;
    }
    ts.forEachChild(node, (n) => visit(n, on, round));
  };
  visit(tree, "", "");
}

/** The glass's own classes, as a stylesheet names them. */
const NAMED = /\.(?:glass-(?:clear|bar|panel|ink|fine|mint|look|behind|top|foot|many)(?![\w-])|glass-top-below-lg|xp-zoom-chip(?![\w-]))/;
const PAINTS = /(?:^|[;{\s])(background(?:-color|-image)?|opacity|filter|box-shadow|mix-blend-mode|(?:-webkit-)?mask(?:-image)?)\s*:\s*([^;}]+)/g;
/** The end of a selector is what it paints; what it asks about on the way (`:not()`, `:has()`) is not. */
function subjects(selector) {
  let s = selector;
  for (let was = ""; was !== s; ) {
    was = s;
    s = s.replace(/:(?:not|has)\((?:[^()]|\([^()]*\))*\)/g, "");
  }
  const out = [];
  let depth = 0;
  let part = "";
  for (const c of `${s},`) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (depth === 0 && c === ",") {
      out.push(part.trim());
      part = "";
    } else part += depth > 0 && /\s/.test(c) ? "" : c;
  }
  return out.map((one) => one.split(/[\s>+~]+/).filter(Boolean).pop() ?? "");
}
/** A rule that paints a piece of glass: its ground, its strength or its shadow, unless in the recipe's own variables. */
function readStyles(file, src, code) {
  for (const m of code.matchAll(/([^{};]+)\{([^{}]*)/g)) {
    if (!NAMED.test(m[1]) || /^\s*@/.test(m[1])) continue;
    const named = subjects(m[1]).find((s) => NAMED.test(s));
    if (!named) continue;
    for (const [, what, value] of m[2].matchAll(PAINTS)) if (!/var\(--glass-/.test(value) && value.trim() !== "none") say(file, m.index + m[1].search(/\S/), src, `${what} on ${named.match(NAMED)[0]}, which the recipe paints. Change the recipe, or don't make this glass`);
  }
}

const css = readFileSync(join(root, RECIPE), "utf8");
const from = css.indexOf("/* ── Glass (decision 0043)");
const to = css.indexOf("/* ── Buttons that answer (decision 0043)");

/** The whole repo is read, but for what is built or fetched, the tests and checks, which name the filter to look for it, and the lab. */
const skip = (path) => {
  const p = root === "." ? path.replace(/^\.\//, "") : path.slice(join(root, "/").length);
  return /(?:^|\/)(?:node_modules|\.[^/]+)$/.test(p) || p === "e2e" || p === "scripts" || isLab(p);
};
for (const path of walk(root, skip, /\.(ts|tsx|js|jsx|mjs|cjs|css|scss|mdx|html)$/)) {
  const file = root === "." ? path.replace(/^\.\//, "") : path.slice(join(root, "/").length);
  const styles = /\.s?css$/.test(file);
  const src = readFileSync(path, "utf8");
  const code = uncomment(src, styles);
  if (file === RECIPE) {
    // The recipe's own block is read below; the rest of its file is a stylesheet like any other.
    readStyles(file, src, from >= 0 && to > from ? code.slice(0, from) + blank(code.slice(from, to)) + code.slice(to) : code);
    continue;
  }
  for (const m of code.matchAll(FILTER)) say(file, m.index, src, `${m[0]}. Use a glass class instead`);
  // Put together from pieces: "backdrop" + "Filter".
  const joined = code.replace(/(["'`])\s*\+\s*(["'`])/g, "");
  if (joined !== code && [...joined.matchAll(FILTER)].length > [...code.matchAll(FILTER)].length) problems.push(`${file}: backdrop-filter put together from pieces. Use a glass class instead`);
  if (!file.startsWith("themes/exhbt/")) for (const m of code.matchAll(OWN)) if (!styles || !/^--glass-(?:reach|cut|round)/.test(m[0])) say(file, m.index, src, `sets ${m[0].replace(/["'\]\s:]/g, "")}, which is the recipe's own`);
  if (!file.startsWith(FINE_FOLDER)) for (const m of code.matchAll(/\bglass-fine\b/g)) say(file, m.index, src, "glass-fine is the start's own (decision 0045), for components/start/ alone. Use one of the site's strengths");
  if (styles) readStyles(file, src, code);
  if (/\.(tsx|jsx)$/.test(file) && /glass-/.test(joined)) readComponent(file, src);
}

// ── 2 and 3: the recipe ──────────────────────────────────────────────────────────────────────────
if (from < 0 || to < from) problems.push(`${RECIPE}: the glass recipe's heading ("── Glass (decision 0043)") or the one after it ("── Buttons that answer") is gone, so the check can't find it`);
const rules = uncomment(css, true);
let glassed = 0;
let fined = 0;
let webkit;
for (const m of rules.matchAll(/(-webkit-)?backdrop-filter\s*:\s*([^;{}]+)|(?:-webkit-)?backdrop-filter\b|backdrop-(?:blur|saturate)\S*/g)) {
  if (m.index < from || m.index > to) say(RECIPE, m.index, css, "backdrop-filter outside the recipe");
  // A question about support, `(backdrop-filter: blur(1px))`, is not a declaration.
  if (/\(\s*$/.test(rules.slice(0, m.index))) continue;
  if (m[2] === undefined) {
    say(RECIPE, m.index, css, `${m[0]} named outside a declaration. The blur is never animated`);
    continue;
  }
  const value = m[2].trim();
  if (value === FINE) {
    const rule = rules.slice(0, m.index).split(/[{}]/).at(-2)?.trim();
    if (rule !== FINE_RULE) say(RECIPE, m.index, css, `the start's finer blur on ${rule}. It is ${FINE_RULE}'s alone`);
    fined++;
  } else if (value !== BLUR && value !== "none") say(RECIPE, m.index, css, `the blur is ${value}. It is ${BLUR}, or none`);
  if (m[1]) webkit = { value, end: m.index + m[0].length };
  else {
    if (!webkit || webkit.value !== value || !/^\s*;\s*$/.test(rules.slice(webkit.end, m.index))) say(RECIPE, m.index, css, "backdrop-filter without the same -webkit-backdrop-filter just before it");
    webkit = undefined;
    glassed++;
  }
}
if (fined !== 2) problems.push(`${RECIPE}: the start's finer blur is written ${fined} times. It is written once with -webkit- and once without`);
const recipe = rules.slice(Math.max(from, 0), Math.max(to, 0));
// Every rule that ends in glass-fine: its grounds are the two above, plain white, or a system colour.
for (const m of recipe.matchAll(/([^{};]*\.glass-fine[^{};]*)\{([^{}]*)\}/g))
  for (const [, what, value] of m[2].matchAll(/(?<![\w-])(background(?:-color|-image)?|opacity|filter|mask(?:-image)?)\s*:\s*([^;]+);/g))
    if (!/^(?:none|transparent|Canvas|var\(--color-surface\))$/.test(value.trim()) && FINE_GROUNDS[m[1].trim()] !== value.trim().replace(/\s+/g, " "))
      say(RECIPE, from + m.index, css, `${what}: ${value.trim()} on ${m[1].trim()}. The start's glass has the two grounds this check names, and is solid otherwise`);
if (!/@media[^{]*prefers-reduced-transparency:\s*reduce[^{]*forced-colors:\s*active[^{]*\{\s*\.glass-fine:not\(\[data-glass="solid"\]\)\s*\{\s*-webkit-backdrop-filter:\s*none/.test(recipe)) problems.push(`${RECIPE}: the start's glass has lost its solid fallback for less transparency, more contrast, forced colours and paper`);
for (const [what, re] of [
  ["@supports, so a browser without glass gets a solid ground", /@supports[^{]*backdrop-filter/],
  ["prefers-reduced-transparency: reduce", /@media[^{]*prefers-reduced-transparency:\s*reduce/],
  ["prefers-contrast: more", /@media[^{]*prefers-contrast:\s*more/],
  ["forced-colors: active", /@media[^{]*forced-colors:\s*active/],
  ["print", /@media[^{]*\bprint\b/],
])
  if (!re.test(recipe)) problems.push(`${RECIPE}: the recipe has lost its fallback for ${what}`);
if (/prefers-reduced-transparency:\s*no-preference|not[^{]*prefers-reduced-transparency/.test(rules)) problems.push(`${RECIPE}: ask for prefers-reduced-transparency: reduce, never for its opposite (Safari and Firefox don't know the question)`);

// ── 4: the floors, and that the recipe takes its shares from the theme ───────────────────────────
const theme = uncomment(readFileSync(join(root, THEME), "utf8"), false);
for (const [name, floor] of Object.entries(FLOORS)) {
  const found = [...theme.matchAll(new RegExp(`"--exhbt-glass-${name}"\\s*:\\s*"([^"]*)"`, "g"))];
  if (found.length !== 1) problems.push(`${THEME}: --exhbt-glass-${name} is written ${found.length} times. It is written once`);
  else if (!/^\d+(\.\d+)?%$/.test(found[0][1])) problems.push(`${THEME}: --exhbt-glass-${name} is "${found[0][1]}". It is a plain percentage, so it can be checked`);
  else if (parseFloat(found[0][1]) < floor) problems.push(`${THEME}: --exhbt-glass-${name} is ${found[0][1]}, under its floor of ${floor}%`);
  if (!recipe.includes(`var(--exhbt-glass-${name})`)) problems.push(`${RECIPE}: the recipe no longer reads --exhbt-glass-${name} from the theme`);
}
for (const m of rules.matchAll(/--exhbt-glass-[\w-]+\s*:/g)) say(RECIPE, m.index, css, `sets ${m[0].replace(/\s*:/, "")}, which is the theme's`);
for (const m of recipe.matchAll(/--glass-fill\s*:\s*([^;]+);/g))
  if (!/^(?:rgb\([\d ]+ \/ var\(--exhbt-glass-(?:clear|bar|panel|over-dark|ink)\)\)|color-mix\(in srgb, var\(--glass-solid\) var\(--glass-share\), transparent\))$/.test(m[1].trim()))
    say(RECIPE, from + m.index, css, `--glass-fill is ${m[1].trim()}. A strength's share is the theme's, and its fill is flat`);

if (problems.length) {
  console.error("Glass check failed:\n");
  for (const p of problems) console.error(`  ${p}`);
  console.error("\nThe rule, the classes and what each may carry are at the head of the Glass block in app/globals.css (decision 0043; DESIGN.md, Glass).");
  process.exit(1);
}
console.log(`glass check ok (one recipe and the start's, ${glassed} places in it; ${Object.keys(FLOORS).length} strengths at or over their floors)`);
