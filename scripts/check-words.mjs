// Fails when wording breaks the writing guide (decision 0041). The guide is .claude/skills/no-ai-slop/SKILL.md; this
// catches the parts of it a script can judge without false alarms. The rest is left to whoever writes and reviews.
//
// It reads the text people see in the .ts and .tsx files of app/, components/ and lib/ (not the design lab, not app/dev):
// what stands between tags, and strings. It parses the code, so comments, imports, types, identifiers, class names and
// console messages are left alone, and so is a single lower-case word in a string that isn't a label (a code name). It
// fails on:
//   word      a banned word from lib/ai/house-words.json, in any verb or adverb form ("leverages", "robustly"). OTHER_MEANINGS
//             below lists uses that are a different word. A capital in mid-sentence is taken for a name ("Norman Foster")
//             where the word is also a name (ALSO_NAMES).
//   phrase    a banned phrase from the same file.
//   exclaim   an exclamation mark after a word.
//   dash      an em dash. One that is the whole string, or all an element holds, passes: it stands for an empty value.
//   question  a short question answered in the same string ("Not sure? Do this."). A question that starts with a question
//             word ("What did you find?") passes, as one the reader is really asked, and so does one that asks before doing
//             something ("Delete this? You can't undo it.").
//   prompt    a prompt that writes sentences and doesn't carry HOUSE_STYLE (lib/ai/house-style.ts), or a prompt in neither
//             list below. Every request with a `system` and `messages` counts, and each branch it can take must carry it.
//             A file in lib/ai that uses the model and is in neither list fails too, whatever shape its request has.
// In lib/ai, words inside double quotes are skipped, since that is how a prompt lists what to avoid. Quotes after "e.g."
// are read for every rule but `question`, since the AI is likely to copy an example.
//
// What it can't see: the rest of the guide (contrasts such as "not X but Y", colon reveals, empty adverbs, puffery,
// rhythm); a question and its answer in two strings, or with a link or bold words between them; a question that starts
// with a question word and is then answered; a banned word split by a tag or put together while the page runs; a dash made
// of hyphens or an en dash; an exclamation mark joined on with +; an example in a prompt with no "e.g." before it; nouns made from a banned verb ("empowerment"); text in CSS, JSON, SQL, pictures and docs/; and
// what the AI writes once it has the rules. A string in a comparison or an object's key isn't read either.
//
// ALLOW holds one entry for each place left on purpose: the file, the rule, the text (lower case, in the same string),
// why, and the job that removes it. Remove an entry when its job lands; one that is no longer needed fails the check.
//
// Run it with `npm run check:words`. To search somewhere else: node scripts/check-words.mjs <folder>...
// (the allowlist is then skipped, so a plant can be proved in a scratch folder).
import ts from "typescript";
import { isLab, read, walk } from "./lib-walk.mjs";

const HOUSE = JSON.parse(read(new URL("../lib/ai/house-words.json", import.meta.url)));

/** Prompts that write sentences a person reads: each must carry HOUSE_STYLE. */
const WRITES = ["lib/ai/exhbt-draft.ts", "lib/ai/exhbt-rewrite.ts", "lib/ai/job-lines.ts", "lib/ai/job-match.ts", "lib/ai/portfolio-intro.ts", "lib/ai/projects.ts", "lib/ai/roadmap.ts"];

/** Prompts that only copy or label, and why each needs no house style. */
const COPIES = {
  "lib/ai/job-asks.ts": "copies what an advert asks for, letter for letter, and code drops what isn't in the advert. Its other two answers are yes or no and the projects' own short names",
  "lib/ai/transcribe.ts": "copies a file's text word for word and adds nothing",
  "lib/ai/figure-pick.ts": "picks a figure and labels it: its caption may use only words and figures printed on the page. It writes alt text too, and was left out on purpose (decision 0041)",
  "lib/ai/graph-plan.ts": "sends the graph engine's own rules word for word (decision 0046), as every test of them did. It copies numbers and writes a title and a note of a few words; the engine's rules say how, and the student says it's right before anyone else sees it",
};

/** file, rule, text, reason, the job that removes it. */
const ALLOW = [];

/** Uses of a banned word that are a different word, or a term of a subject people study. */
const OTHER_MEANINGS = [
  /\bfoster(?:ed)?[ -](?:care|carers?|child|children|parents?|famil(?:y|ies)|homes?|placements?)\b/gi,
  /\brobust (?:standard errors?|regressions?)\b/gi,
  /\b(?:financial|operating) leverage\b|\bleverage ratios?\b/gi,
  /\b(?:test|safety|climbing|wiring) harness(?:es)?\b/gi,
];

// ---- the patterns ----

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const spaced = (s) => esc(s).replace(/ /g, "\\s+");
/** The forms of one banned entry: a verb's or an adjective's endings on a single word, a plural on a longer one. */
const forms = (w) => {
  if (/[ -]/.test(w)) return `${esc(w).replace(/[ -]/g, "[\\s-]+")}s?`;
  if (w.endsWith("y")) return `${esc(w.slice(0, -1))}(?:y|ies)`;
  if (w.endsWith("e")) return `${esc(w.slice(0, -1))}(?:e|es|ed|ely|ing)`;
  return `${esc(w)}(?:s|es|ed|ing|ly)?`;
};
const START = "(?<![\\p{L}\\p{N}_./#@])";
const END = "(?![\\p{L}\\p{N}_/]|\\.\\p{L})";
const WORDS = HOUSE.banned.map((w) => ({ of: w, re: new RegExp(`${START}${forms(w)}${END}`, "giu") }));
const PHRASES = HOUSE.phrases.map((p) => ({ of: p, re: new RegExp(`${START}${spaced(p)}${END}`, "giu") }));

/** Stands for a value put into a template while the page runs. */
const VALUE = "\uFFFC";
const EXCLAIM = new RegExp(`[\\p{L}\\p{N}${VALUE})"'\u2026?]!(?=$|[\\s"')<])`, "gu");
const QUESTION = /(?:^|[.!?:]\s+)([^.!?:]+)\?["')]?\s+([\p{Lu}\p{N}£$€\uFFFC][^.!?]*)([.!?]|$)/gu;
const ASKED = /^(?:who|whom|whose|what|what's|when|where|where's|which|why|how|how's)\b/i;
// What asks before doing something. Add a verb when a real dialog needs it.
const CONFIRMS = /^(?:are you sure|cancel|change|clear|delete|discard|end|leave|log out|move|publish|remove|replace|reset|send|sign out|start again|stop|switch|take|undo|unpublish|use)\b/i;
const QUESTION_WORDS_MAX = 8;

/** Banned words that are also people's or places' names. */
const ALSO_NAMES = new Set(["foster", "beacon", "harness", "realm"]);
const isName = (of, text, m) => ALSO_NAMES.has(of) && /^\p{Lu}\p{Ll}/u.test(m[0]) && /[\p{L}\p{N},]["')]?\s+$/u.test(text.slice(0, m.index));

/** Quoted words in a prompt. Those that follow "e.g.", one or a list of them, are examples and are caught in `eg`. */
const QUOTED = /(\be\.g\.,? "[^"\n]*"(?:(?:,? or|,) "[^"\n]*")*)|"[^"\n]*"/g;

/** Every fault in one piece of text, as [rule, index, what was found, what to do]. `empty`: a dash that stands for an empty value. */
function faults(raw, file, empty) {
  // Each replacement keeps the length, so an index still points at the right line.
  const blank = (s) => s.replace(/[^\n]/g, "_");
  let text = raw.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
  let asked = text;
  if (/(^|\/)lib\/ai\//.test(file)) {
    asked = text.replace(/"[^"\n]*"/g, blank);
    text = text.replace(QUOTED, (m, eg) => eg ?? blank(m));
  }
  const out = [];
  const plain = OTHER_MEANINGS.reduce((t, re) => t.replace(re, blank), text);
  for (const { of, re } of WORDS) {
    for (const m of plain.matchAll(re)) if (!isName(of, plain, m)) out.push(["word", m.index, m[0], `"${of}" is a banned word; say what it does in plain words`]);
  }
  for (const { of, re } of PHRASES) for (const m of text.matchAll(re)) out.push(["phrase", m.index, m[0], `"${of}" is a banned phrase; cut it`]);
  for (const m of text.matchAll(EXCLAIM)) out.push(["exclaim", m.index + 1, near(text, m.index), "no exclamation marks; use a full stop"]);
  if (!empty) {
    for (const m of text.matchAll(/\u2014/g)) out.push(["dash", m.index, near(text, m.index), "no em dashes in copy; use a comma, a full stop or brackets"]);
  }
  const flat = asked.replace(/\s/g, " ");
  for (const m of flat.matchAll(QUESTION)) {
    const q = m[1].trim();
    if (m[3] === "?" || q.split(/\s+/).length > QUESTION_WORDS_MAX || ASKED.test(q) || CONFIRMS.test(q)) continue;
    out.push(["question", m.index + m[0].indexOf(q), `${q}? ${m[2].trim()}`, "a question answered straight away; say it as one plain sentence"]);
  }
  return out;
}
const near = (text, i) => text.slice(Math.max(0, i - 24), i + 24).trim();

// ---- the text people read ----

const K = ts.SyntaxKind;
/** Attributes and keys whose value is never copy, however many words it has. Not data-*: the editor shows data-tip as its tooltips. */
const NOT_COPY = /^(?:class|className|classNames|style|styles|d|href|src|srcSet|sizes|media|viewBox|transform|points|.*ClassName|aria-(?:labelledby|describedby|controls|owns))$/;
/** Attributes and keys that are copy even when the value is one lower-case word. */
const COPY = /(?:label|title|text|heading|description|hint|placeholder|caption|alt|message|summary|note|body|copy)$/i;
const CLASS_HELPERS = /^(?:clsx|cx|cn|twMerge|twJoin|cva)$/;
const COMPARES = new Set([K.EqualsEqualsToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsToken, K.ExclamationEqualsEqualsToken, K.InKeyword]);

/** A run of class names: more than half its words hold a hyphen, a colon, a bracket or a digit, and the run has no capital or end of a sentence (Tailwind's own "h-auto!" is let through). */
const isClassList = (text) => {
  const words = text.split(/\s+/).filter(Boolean);
  return !/\p{Lu}|[.?,](?:\s|$)|(?:^|\s)[^\s:-]*!(?:\s|$)|\u2014/u.test(text) && words.filter((w) => /[-:[\]\d]/.test(w)).length > words.length / 2;
};

const ENTITIES = { rsquo: "'", lsquo: "'", apos: "'", "#39": "'", ldquo: '"', rdquo: '"', quot: '"', mdash: "\u2014", "#8212": "\u2014", "#x2014": "\u2014", excl: "!", nbsp: " ", amp: "&" };
const decode = (s) => s.replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? m);

const nameOf = (n) => (n && (ts.isIdentifier(n) || ts.isStringLiteral(n) || ts.isJsxNamespacedName?.(n)) ? n.getText().replace(/["']/g, "") : "");

/** Where a string sits: "skip" (not copy), "copy" (always read), or "string" (read unless it looks like a code name). */
function place(node) {
  let child = node;
  for (let p = node.parent; p; child = p, p = p.parent) {
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p) || ts.isTypeNode(p)) return "skip";
    if (ts.isElementAccessExpression(p) && p.argumentExpression === child) return "skip";
    if (ts.isCaseClause(p) && p.expression === child) return "skip";
    if (ts.isBinaryExpression(p) && COMPARES.has(p.operatorToken.kind)) return "skip";
    if (ts.isTaggedTemplateExpression(p)) return "skip";
    // A search pattern is matched against text and never shown.
    if ((ts.isNewExpression(p) || ts.isCallExpression(p)) && child !== p.expression && p.expression.getText() === "RegExp") return "skip";
    if (ts.isCallExpression(p) && child !== p.expression) {
      if (p.expression.kind === K.ImportKeyword || /^console\./.test(p.expression.getText())) return "skip";
      if (CLASS_HELPERS.test(p.expression.getText())) return "skip";
      // What a call is given isn't what the attribute around it shows, but it may still be copy.
      return "string";
    }
    if (ts.isPropertyAssignment(p) || ts.isJsxAttribute(p)) {
      if (p.name === child) return "skip";
      const name = nameOf(p.name);
      return NOT_COPY.test(name) ? "skip" : COPY.test(name) ? "copy" : "string";
    }
    if (ts.isVariableDeclaration(p)) return COPY.test(nameOf(p.name)) ? "copy" : "string";
    if (ts.isJsxExpression(p) && !ts.isJsxAttribute(p.parent)) return "copy";
    if (ts.isJsxExpression(p)) continue;
    if (ts.isFunctionLike(p) || ts.isStatement(p)) return "string";
  }
  return "string";
}

/** The pieces of text in a file, each with the lines its parts start on. */
function* texts(sf) {
  const found = [];
  const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const visit = (n) => {
    if (ts.isJsxText(n)) {
      const text = decode(n.text);
      const beside = n.parent.children.filter((c) => c !== n && !(ts.isJsxText(c) && !c.text.trim()));
      // "!" straight after a value or a tag ends what stands before it, so the value goes back in front.
      const ends = text.startsWith("!") && n.parent.children[0] !== n;
      if (text.trim()) found.push({ kind: "copy", empty: text.trim() === "\u2014" && !beside.length, parts: [{ text: (ends ? VALUE : "") + text, line: line(n.pos), spans: true }] });
    } else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const inTag = ts.isJsxAttribute(n.parent);
      // A dash with spaces round it joins two things, so only a bare one is an empty value.
      found.push({ kind: place(n), empty: n.text === "\u2014", parts: [{ text: inTag ? decode(n.text) : n.text, line: line(n.getStart()), spans: !ts.isStringLiteral(n) }] });
    } else if (ts.isTemplateExpression(n)) {
      const parts = [{ text: n.head.text, line: line(n.head.getStart()), spans: true }];
      for (const s of n.templateSpans) parts.push({ text: VALUE + s.literal.text, line: line(s.literal.getStart()), spans: true });
      found.push({ kind: place(n), parts });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  for (const f of found) {
    if (f.kind === "skip") continue;
    const text = f.parts.map((p) => p.text).join("");
    if (f.kind === "string" && (isClassList(text) || /^\s*[^\s\p{Lu}]*\s*$/u.test(text) && !/\u2014/.test(text))) continue;
    yield { text, empty: f.empty, lineAt: (i) => lineAt(f.parts, i) };
  }
}
function lineAt(parts, i) {
  let left = i;
  for (const p of parts) {
    if (left < p.text.length || p === parts.at(-1)) return p.line + (p.spans ? p.text.slice(0, left).split("\n").length - 1 : 0);
    left -= p.text.length;
  }
}

// ---- the prompts ----

/** The `system` of every request in the file, with whether every branch of it carries HOUSE_STYLE. */
function prompts(sf) {
  const known = new Map();
  let imported = null;
  const out = [];
  const collect = (n) => {
    if (ts.isImportDeclaration(n) && /(^|\/)house-style$/.test(n.moduleSpecifier.text)) {
      imported = n.importClause?.namedBindings?.elements?.find((e) => (e.propertyName ?? e.name).text === "HOUSE_STYLE")?.name.text ?? null;
    }
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) known.set(n.name.text, n.initializer);
    if (ts.isFunctionDeclaration(n) && n.name) known.set(n.name.text, n);
    ts.forEachChild(n, collect);
  };
  collect(sf);

  const returns = (fn) => {
    if (fn.body && !ts.isBlock(fn.body)) return [fn.body];
    const found = [];
    const look = (n) => {
      if (ts.isReturnStatement(n) && n.expression) found.push(n.expression);
      else if (!ts.isFunctionLike(n)) ts.forEachChild(n, look);
    };
    if (fn.body) ts.forEachChild(fn.body, look);
    return found;
  };
  const carries = (n, seen = new Set()) => {
    if (!n || seen.has(n)) return false;
    const next = new Set(seen).add(n);
    const go = (x) => carries(x, next);
    if (ts.isIdentifier(n)) return n.text === imported || go(known.get(n.text));
    if (ts.isConditionalExpression(n)) return go(n.whenTrue) && go(n.whenFalse);
    if (ts.isTemplateExpression(n)) return n.templateSpans.some((s) => go(s.expression));
    if (ts.isBinaryExpression(n)) return n.operatorToken.kind === K.PlusToken && (go(n.left) || go(n.right));
    if (ts.isFunctionLike(n)) return returns(n).length > 0 && returns(n).every(go);
    if (ts.isCallExpression(n)) return go(n.expression);
    if (ts.isPropertyAccessExpression(n)) return go(n.expression);
    if (ts.isArrayLiteralExpression(n)) return n.elements.some(go);
    if (ts.isObjectLiteralExpression(n)) return n.properties.some((p) => ts.isPropertyAssignment(p) && nameOf(p.name) === "text" && go(p.initializer));
    if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n)) return go(n.expression);
    return false;
  };
  const visit = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const prop = (name) => n.properties.find((p) => p.name && nameOf(p.name) === name);
      const system = prop("system");
      if (system && prop("messages")) {
        const value = ts.isPropertyAssignment(system) ? system.initializer : system.name;
        out.push({ line: sf.getLineAndCharacterOfPosition(system.getStart()).line + 1, carries: carries(value) });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** Whether a file imports what every call to the AI needs. */
const usesModel = (sf) => sf.statements.some((s) => ts.isImportDeclaration(s) && s.importClause?.namedBindings?.elements?.some((e) => /^(?:AI_MODEL|structuredCall)$/.test((e.propertyName ?? e.name).text)));

// ---- the run ----

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const custom = args.length > 0;
const roots = custom ? args : ["app", "components", "lib"];
const skip = (p) => isLab(p) || p === "app/dev" || p.startsWith("app/dev/");
const problems = [];
const used = new Set();
const seenPrompts = new Set();
let count = 0;

const report = (file, line, rule, whole, found, what) => {
  const at = custom ? -1 : ALLOW.findIndex((a) => a.file === file && a.rule === rule && whole.toLowerCase().includes(a.text));
  if (at >= 0) used.add(at);
  else problems.push(`${file}:${line}: ${rule}: "${found.replaceAll(VALUE, "...").replace(/\s+/g, " ")}": ${what}`);
};

for (const root of roots) {
  for (const f of walk(root, skip)) {
    const sf = ts.createSourceFile(f, read(f), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    for (const { text, empty, lineAt: at } of texts(sf)) {
      count += 1;
      for (const [rule, i, found, what] of faults(text, f, empty)) report(f, at(i), rule, text, found, what);
    }
    const isIn = (path) => (custom ? `/${f}`.endsWith(`/${path}`) : f === path);
    const writes = WRITES.find(isIn);
    const copies = Object.keys(COPIES).find(isIn);
    const sent = prompts(sf);
    if (!sent.length && !writes && !copies && /(^|\/)lib\/ai\//.test(f) && usesModel(sf)) {
      report(f, 1, "prompt", "HOUSE_STYLE", "AI_MODEL", "it calls the AI and is in neither list; add it to WRITES or COPIES in scripts/check-words.mjs");
    }
    for (const p of sent) {
      seenPrompts.add(writes ?? copies);
      if (writes && !p.carries) report(f, p.line, "prompt", "HOUSE_STYLE", "system", "this prompt writes sentences and doesn't carry HOUSE_STYLE (lib/ai/house-style.ts) in every branch");
      if (!writes && !copies) report(f, p.line, "prompt", "HOUSE_STYLE", "system", "a prompt in neither list; add it to WRITES or COPIES in scripts/check-words.mjs");
    }
  }
}

if (!custom) {
  if (!count) problems.push("no text was found in app/, components/ or lib/, so nothing was checked");
  for (const p of [...WRITES, ...Object.keys(COPIES)]) {
    if (!seenPrompts.has(p)) problems.push(`prompt list: ${p} no longer sends a prompt; take it off the list`);
  }
  ALLOW.forEach((a, i) => {
    if (!used.has(i)) problems.push(`allowlist: ${a.file} no longer needs its "${a.rule}" entry; remove it (${a.job})`);
  });
}

if (problems.length) {
  console.error("Word check failed (decision 0041; the guide is .claude/skills/no-ai-slop/SKILL.md):\n");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
const allowed = ALLOW.length ? `${ALLOW.length} allowed on purpose: ${[...new Set(ALLOW.map((a) => a.job))].join(", ")}` : "none allowed on purpose";
console.log(`word check ok (${count} pieces of text${custom ? "" : `, ${WRITES.length} prompts that write, ${allowed}`})`);
