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
//  7. one other file may write the filter: components/graphs/draw/css.ts, the graphs' own stylesheet. It is a string that
//     goes wherever a graph goes, and app/globals.css isn't always there. Its readout and its
//     handle are the recipe written out, so it is held to the same blur, -webkit- first, inside @supports, on a solid
//     ground before it, and solid again for less transparency, more contrast, forced colours and paper. Nothing in it or
//     anywhere else gives the two another ground, and --g-tip, their glass, is at the bar's strength or over.
//  8. there is a second recipe, `glass-fine`, for the start's sheet and the address on its page (decision 0045). Its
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
const THEMES = "lib/portfolio-themes-new.ts";
/** The one other stylesheet that may write the filter, because it is used where RECIPE isn't (7, above). */
const GRAPHS = "components/graphs/draw/css.ts";
/** Where the drawing's variables have their values, --g-tip among them. A theme may set it too, and is held to the same. */
const GRAPH_VARS = "lib/graphs/limits.ts";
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

/** Every blur in `code` from `lo` to `hi`: the one blur or none, written twice, -webkit- first. `second` is another allowed on one rule alone, and counts how often it is there. Gives how many there are. */
function readBlurs(file, src, code, lo, hi, home, second) {
  let count = 0;
  let webkit;
  const alone = () => webkit && say(file, webkit.at, src, "-webkit-backdrop-filter without the plain one after it");
  for (const m of code.matchAll(/(-webkit-)?backdrop-filter\s*:\s*([^;{}]+)|(?:-webkit-)?backdrop-filter\b|backdrop-(?:blur|saturate)\S*/g)) {
    if (m.index < lo || m.index > hi) say(file, m.index, src, `backdrop-filter outside ${home}`);
    // A question about support, `(backdrop-filter: blur(1px))`, is not a declaration.
    if (/\(\s*$/.test(code.slice(0, m.index))) continue;
    if (m[2] === undefined) {
      say(file, m.index, src, `${m[0]} named outside a declaration. The blur is never animated`);
      continue;
    }
    const value = m[2].trim();
    if (second && value === second.blur) {
      const rule = code.slice(0, m.index).split(/[{}]/).at(-2)?.trim();
      if (rule !== second.rule) say(file, m.index, src, `the start's finer blur on ${rule}. It is ${second.rule}'s alone`);
      second.times++;
    } else if (value !== BLUR && value !== "none") say(file, m.index, src, `the blur is ${value}. It is ${BLUR}, or none`);
    if (m[1]) {
      alone();
      webkit = { value, at: m.index, end: m.index + m[0].length };
    } else {
      if (!webkit || webkit.value !== value || !/^\s*;\s*$/.test(code.slice(webkit.end, m.index))) say(file, m.index, src, "backdrop-filter without the same -webkit-backdrop-filter just before it");
      webkit = undefined;
      count++;
    }
  }
  alone();
  return count;
}

/** The rules of a stylesheet in order, each with the at-rules round it. */
function rulesOf(text, at = 0, round = []) {
  const out = [];
  for (let i = 0; i < text.length; ) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    let depth = 1;
    let end = open + 1;
    for (; end < text.length && depth; end++) depth += text[end] === "{" ? 1 : text[end] === "}" ? -1 : 0;
    const head = text.slice(i, open).trim();
    const inside = text.slice(open + 1, end - 1);
    if (head.startsWith("@")) out.push(...rulesOf(inside, at + open + 1, [...round, head]));
    else out.push({ parts: head.split(",").map((p) => p.trim()), head, body: inside, at: at + open + 1, round });
    i = end;
  }
  return out;
}
/** The graphs' glass as a value: the ground at the bar's strength or over it, or the ground itself. */
const strong = (value) => value === "var(--g-ground)" || Number(/^color-mix\(in srgb, var\(--g-ground\) (\d+(?:\.\d+)?)%, transparent\)$/.exec(value)?.[1] ?? 0) >= FLOORS.bar;
/** The readout and the handle as a rule's own subject, after anything that stands before them. */
const PIECE = /\.gx-(?:tip|grip)(?![\w-])[^\s>+~]*$/;
/** Whatever would show through the two, or take their glass off. */
const SEEN = /(?:^|;)\s*(background(?:-[\w-]+)?|(?:-webkit-)?filter|mix-blend-mode|opacity|(?:-webkit-)?mask(?:-[\w-]+)?)\s*:\s*([^;]+)/gi;
/** The graphs' own stylesheet (7, above). */
function readGraphs(file, src, code) {
  // Its colours are written as calls: `${v("--g-ground")}` is that variable. Everything stays on its line.
  const flat = code.replace(/\$\{v\("(--[\w-]+)"\)\}/g, "var($1)");
  const start = flat.indexOf("GRAPH_CSS = `");
  const lo = start < 0 ? 0 : flat.indexOf("`", start) + 1;
  const hi = start < 0 ? 0 : flat.indexOf("`", lo);
  if (start < 0) return void problems.push(`${file}: GRAPH_CSS is gone, so the check can't read the graphs' glass`);
  const line = (index, what) => say(file, index, flat, what);
  for (const m of flat.slice(lo, hi).matchAll(/\$\{/g)) line(lo + m.index, "a piece this check can't read. Write it out, or as v() on one of the look's variables");
  readBlurs(file, flat, flat, lo, hi, "GRAPH_CSS");
  for (const m of flat.matchAll(FILTER)) if (!m[0].includes("-filter")) line(m.index, `${m[0]}. Write the recipe out as it is`);

  for (const m of flat.matchAll(/backdrop-filter/gi)) if (m[0] !== "backdrop-filter") line(m.index, `${m[0]}. Write it in small letters, so it can be read`);

  const all = rulesOf(flat.slice(lo, hi), lo);
  const says = (rule, name) => [...rule.body.matchAll(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, "g"))].pop()?.[1].trim();
  const solid = (rule) => says(rule, "background") === "var(--g-ground)";
  const off = (rule) => solid(rule) && says(rule, "backdrop-filter") === "none";
  const blurred = all.filter((q) => (says(q, "backdrop-filter") ?? says(q, "-webkit-backdrop-filter") ?? "none") !== "none");
  if (!blurred.length) problems.push(`${file}: no glass is left in it, so take it out of this check`);
  for (const part of [".gx-tip", ".gx-grip"]) if (blurred.length && !blurred.some((q) => q.parts.includes(part))) problems.push(`${file}: ${part} is no longer glass, and the other is. They go together`);
  for (const q of all) {
    if (!q.parts.some((p) => PIECE.test(p))) continue;
    for (const [, name, value] of q.body.matchAll(SEEN)) {
      const what = value.trim();
      // The readout is not there until it is asked for.
      if (/^opacity$/i.test(name) ? /^[01]$/.test(what) : name === "background" && what === (blurred.includes(q) ? "var(--g-tip)" : "var(--g-ground)")) continue;
      line(q.at, `${q.head} has ${name}: ${what}. The glass is ${blurred.includes(q) ? "var(--g-tip)" : "on var(--g-ground)"} and nothing else`);
    }
  }
  for (const q of blurred) {
    if (!q.round.some((a) => /^@supports[^{]*backdrop-filter/.test(a) && !/\bnot\b/.test(a))) line(q.at, `the blur on ${q.head} is outside @supports, so a browser without glass gets no ground to read on`);
    if (q.round.some((a) => /^@media/.test(a))) line(q.at, `the blur on ${q.head} is inside ${q.round.find((a) => /^@media/.test(a))}. It is written once, for everyone`);
    for (const part of q.parts) {
      const on = all.filter((r) => r.parts.includes(part));
      if (!on.some((r) => r.at < q.at && !r.round.length && solid(r))) line(q.at, `${part} has no solid ground, var(--g-ground), before its glass`);
      const after = (query, ok) => on.some((r) => r.at > q.at && r.round.length === 1 && r.round[0].startsWith("@media") && r.round[0].slice(6).split(",").some((a) => a.replace(/\s/g, "") === query) && ok(r));
      for (const query of ["(prefers-reduced-transparency:reduce)", "(prefers-contrast:more)", "(forced-colors:active)"]) if (!after(query, off)) line(q.at, `${part} isn't solid again for ${query.slice(1, -1).replace(":", ": ")}`);
      if (!after("print", (r) => says(r, "display") === "none" || off(r))) line(q.at, `${part} is neither hidden nor solid on paper`);
    }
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
  // The graphs' readout and handle have their ground from GRAPHS alone, and it is never thinner than the bar.
  if (file !== GRAPHS) for (const m of code.matchAll(/\.gx-(?:tip|grip)(?![\w-])[^{}"'`;]*\{([^{}]*)/g)) if ([...m[1].matchAll(SEEN)].length) say(file, m.index, src, "gives the graphs' readout or handle a ground of its own, or something over it. Theirs is in components/graphs/draw/css.ts");
  for (const m of code.matchAll(/--g-tip(?![\w-])["'\]]*\s*(?::|,\s*fallback\s*:|,\s*(?=["'`]))\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`|([^;{}]*))/g)) if (!strong((m[1] ?? m[2] ?? m[3] ?? m[4]).trim())) say(file, m.index, src, `--g-tip is ${(m[1] ?? m[2] ?? m[3] ?? m[4]).trim()}. It is color-mix(in srgb, var(--g-ground) N%, transparent), with N at ${FLOORS.bar} or over`);
  if (file === GRAPH_VARS && !code.includes('"--g-tip"')) problems.push(`${file}: --g-tip is gone, so the check can't tell how strong the graphs' glass is`);
  if (file === GRAPHS) readGraphs(file, src, code);
  else for (const m of code.matchAll(FILTER)) say(file, m.index, src, `${m[0]}. Use a glass class instead`);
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
const fine = { blur: FINE, rule: FINE_RULE, times: 0 };
const glassed = readBlurs(RECIPE, css, rules, from, to, "the recipe", fine);
if (fine.times !== 2) problems.push(`${RECIPE}: the start's finer blur is written ${fine.times} times. It is written once with -webkit- and once without`);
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
// A new theme's glass is its own (decision 0047): one flat tint, over the least any strength may show. What the words on it come to is
// worked out in e2e/themes-new.spec.ts.
const tints = [...uncomment(readFileSync(join(root, THEMES), "utf8"), false).matchAll(/"--pf-glass-tint"\s*:\s*"([^"]*)"/g)];
for (const [, tint] of tints) {
  const share = /^rgb\(\d+ \d+ \d+ \/ (0\.\d+)\)$/.exec(tint)?.[1];
  if (!share || Number(share) * 100 < FLOORS.clear) problems.push(`${THEMES}: --pf-glass-tint is "${tint}". It is one flat colour with a share of at least ${FLOORS.clear}%`);
}
for (const m of recipe.matchAll(/--glass-fill\s*:\s*([^;]+);/g))
  if (!/^(?:var\(--pf-glass-tint\)|rgb\([\d ]+ \/ var\(--exhbt-glass-(?:clear|bar|panel|over-dark|ink)\)\)|color-mix\(in srgb, var\(--glass-solid\) var\(--glass-share\), transparent\))$/.test(m[1].trim()))
    say(RECIPE, from + m.index, css, `--glass-fill is ${m[1].trim()}. A strength's share is the theme's, and its fill is flat`);

if (problems.length) {
  console.error("Glass check failed:\n");
  for (const p of problems) console.error(`  ${p}`);
  console.error("\nThe rule, the classes and what each may carry are at the head of the Glass block in app/globals.css (decision 0043; DESIGN.md, Glass).");
  process.exit(1);
}
console.log(`glass check ok (one recipe and the start's, ${glassed} places in it, and the graphs' copy of it; ${Object.keys(FLOORS).length} strengths at or over their floors)`);
