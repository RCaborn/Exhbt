// Fails when the brand's colours differ between the Astryx theme and the site's stylesheet (decision 0033), or when a
// pair of them that the site uses drops under the contrast WCAG 2.2 AA asks of it (the accessibility audit's A15).
//
// The values are declared twice: in themes/exhbt/exhbtTheme.ts (what Astryx components paint with) and in the
// @theme block of app/globals.css (what Tailwind classes and the hand-built parts paint with). Nothing else keeps
// them equal. This reads both (the stylesheet's @theme block only) and compares them, case-insensitively.
//
// The pairs are CONTRAST below, read from the stylesheet: 4.5:1 for text, 3:1 for input edges and the focus ring.
// DESIGN.md's colour table says where each colour is used. Slate is on white only: on mist (4.497:1) and wash
// (4.467:1) it falls just under 4.5:1, so captions there are graphite.
//
// Run it with `npm run check:tokens`. To try a changed copy of either file: node scripts/check-tokens.mjs [theme.ts] [globals.css]
import { readFileSync } from "node:fs";

const themePath = process.argv[2] ?? "themes/exhbt/exhbtTheme.ts";
const cssPath = process.argv[3] ?? "app/globals.css";

/** The theme's constant, the stylesheet's variable, and the name to print. */
const PAIRS = [
  ["MINT", "--color-mint", "mint"],
  ["MINT_PRESS", "--color-mint-press", "mint press"],
  ["JADE", "--color-jade", "jade"],
  ["INK", "--color-ink", "ink"],
  ["GRAPHITE", "--color-graphite", "graphite"],
  ["SLATE", "--color-slate", "slate"],
  ["LINE", "--color-line", "line"],
  ["MIST", "--color-mist", "mist"],
  ["WASH", "--color-wash", "wash"],
  ["ERROR", "--color-error", "the error red"],
  ["WHITE", "--color-surface", "white"],
];

const theme = readFileSync(themePath, "utf8");
const cssAll = readFileSync(cssPath, "utf8");

/** The text inside each `@theme { ... }` block, braces matched, so a same-named variable elsewhere is not read. */
function themeBlocks(src) {
  const out = [];
  for (const m of src.matchAll(/@theme\b[^{]*\{/g)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < src.length && depth > 0; i++) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}") depth--;
    }
    out.push(src.slice(start, i - 1));
  }
  return out.join("\n");
}
const css = themeBlocks(cssAll);
if (!css) {
  console.error(`Token check failed: no @theme block in ${cssPath}.`);
  process.exit(1);
}
const problems = [];
for (const [constant, variable, name] of PAIRS) {
  const a = theme.match(new RegExp(`const ${constant}\\s*=\\s*"(#[0-9a-fA-F]{3,8})"`))?.[1];
  const b = css.match(new RegExp(`${variable}\\s*:\\s*(#[0-9a-fA-F]{3,8})\\s*;`))?.[1];
  if (!a) problems.push(`${name}: no \`const ${constant} = "#..."\` in ${themePath}`);
  else if (!b) problems.push(`${name}: no \`${variable}: #...;\` in ${cssPath}`);
  else if (a.toLowerCase() !== b.toLowerCase()) problems.push(`${name}: ${themePath} says ${a}, ${cssPath} says ${b} (${variable})`);
}

if (problems.length) {
  console.error("Token check failed: the palette has two sets of values.\n");
  for (const p of problems) console.error(`  ${p}`);
  console.error("\nChange both files to the same value (themes/exhbt/exhbtTheme.ts, then `npm run theme`; and the @theme block of app/globals.css).");
  process.exit(1);
}

/** Text, then its ground, the least contrast it needs, and where the pair is used. */
const CONTRAST = [
  ["--color-ink", "--color-surface", 4.5, "text on white"],
  ["--color-ink", "--color-mist", 4.5, "text on the second ground"],
  ["--color-ink", "--color-wash", 4.5, "text on tags and soft fills"],
  ["--color-ink", "--color-mint", 4.5, "a primary button's label"],
  ["--color-graphite", "--color-surface", 4.5, "secondary text on white"],
  ["--color-graphite", "--color-mist", 4.5, "secondary text on the second ground"],
  ["--color-slate", "--color-surface", 4.5, "captions and placeholders, on white only"],
  ["--color-jade", "--color-surface", 4.5, "links and tags on white"],
  ["--color-jade", "--color-mist", 4.5, "links on the second ground"],
  ["--color-jade", "--color-wash", 4.5, "jade words on a soft fill"],
  ["--color-error", "--color-surface", 4.5, "error messages"],
  ["--color-surface", "--color-ink", 4.5, "white text on the footer and the ink band"],
  ["--color-on-ink", "--color-ink", 4.5, "secondary text on ink"],
  ["--color-mint", "--color-ink", 4.5, "mint words on ink (the address's name)"],
  ["--color-field", "--color-surface", 3, "an input's edge on white"],
  ["--color-jade", "--color-surface", 3, "the focus ring on white"],
  ["--color-jade", "--color-mist", 3, "the focus ring on mist"],
  ["--color-jade", "--color-mint", 3, "the focus ring on mint"],
  ["--color-jade", "--color-ink", 3, "the focus ring on ink"],
];

/** WCAG 2's relative luminance of #rgb or #rrggbb. */
function luminance(hex) {
  const h = hex.slice(1);
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const value = (variable) => css.match(new RegExp(`${variable}\\s*:\\s*(#[0-9a-fA-F]{3,8})\\s*;`))?.[1];

const weak = [];
for (const [fg, bg, min, use] of CONTRAST) {
  const a = value(fg);
  const b = value(bg);
  if (!a || !b) {
    weak.push(`${use}: no \`${a ? bg : fg}: #...;\` in the @theme block of ${cssPath}`);
    continue;
  }
  const r = ratio(a, b);
  if (r < min) weak.push(`${use}: ${fg} (${a}) on ${bg} (${b}) is ${r.toFixed(3)}:1, under ${min}:1`);
}
if (weak.length) {
  console.error("Token check failed: a pair the site uses is under the contrast it needs (WCAG 2.2 AA).\n");
  for (const p of weak) console.error(`  ${p}`);
  console.error("\nChange the colour, or stop using the pair (DESIGN.md says where each colour goes).");
  process.exit(1);
}
console.log(`token check ok (${PAIRS.length} colours match; ${CONTRAST.length} pairs keep their contrast)`);
