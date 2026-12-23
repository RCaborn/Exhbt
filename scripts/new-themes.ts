// Writes the eight new themes (decision 0047) into lib/portfolio-themes-new.ts from the approved design, so no value is typed by eye.
//
//   npx tsx scripts/new-themes.ts                      from docs/design/new-themes/themes.json
//   npx tsx scripts/new-themes.ts <path/themes.json>   from another copy, which replaces that one
//
// To paint Gallery another colour, change GALLERY_PAINT below and run it. e2e/themes-new.spec.ts fails when the written
// file is behind this script or the design, and checks every pair of colours that meet, in all four paints.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { contrastRatio, mix, type FontKey, type Palette } from "../lib/portfolio-themes";
import type { NewThemeEntry, Redress, WordFace } from "../lib/portfolio-themes-new-types";
import { themeVarNames, type ThemeVar } from "../lib/theme-vars";

const ROOT = join(__dirname, "..");
const DESIGN = join(ROOT, "docs", "design", "new-themes");
export const OUT = join(ROOT, "lib", "portfolio-themes-new.ts");

/* ---------- What the founders can change ---------- */

/** Gallery's colour: "Tomato", "Mint", "Sky" or "Concrete". */
export const GALLERY_PAINT: keyof typeof PAINTS = "Tomato";

/** The four paints shown on 22 Dec 2026. The first is the one the design is drawn in; the others take its place. */
export const PAINTS = {
  Tomato: { ground: "#ff6047", ink: "#1f0602", soft: "#430f06", well: "#ff927e", strong: "#8c1a08", light: "#ff7d62", quiet: "#c9b6b1", foot: "#b32a14", shadow: "110 20 5" },
  Mint: { ground: "#4fe9b4", ink: "#04120d", soft: "#0b3a2d", well: "#9bf5d6", strong: "#00614d", light: "#25c493", quiet: "#b3bdb9", foot: "#0a9a72", shadow: "0 80 58" },
  Sky: { ground: "#6cc5fb", ink: "#04121f", soft: "#0b3150", well: "#aadffe", strong: "#0b4a80", light: "#3aa9ec", quiet: "#b6bec6", foot: "#1f83c4", shadow: "5 60 110" },
  Concrete: { ground: "#dcdedf", ink: "#111214", soft: "#33363a", well: "#f1f2f2", strong: "#17181b", light: "#878c92", quiet: "#c9ccd0", foot: "#8b8f94", shadow: "20 24 30" },
} as const;

/* ---------- What was settled after the design was drawn ---------- */

/** Exhbt's marks on paper, and for a reader who asks for more contrast. */
const EXHBT_FIRM = { "--mark-colour": "#179274", "--hi-colour": "#0e0f12", "--haze-colour": "#0e0f12", "--hi-core-colour": "#0e0f12" };

/** Laid over the design's own values, theme by theme. */
const SETTLED: Record<string, { short?: string; vars?: Vars; contrast?: Vars; print?: Vars }> = {
  // 22 Dec 2026: Exhbt's marks are the brand's greens, which are under 3:1 for the many. The rest of the rule is in decision 0047.
  exhbt2: {
    vars: { "--mark-colour": "#3dcc9f", "--hi-colour": "#00755d", "--haze-colour": "#00755d", "--hi-core-colour": "#00755d", "--miss-colour": "#6f7278" },
    contrast: EXHBT_FIRM,
    print: EXHBT_FIRM,
  },
  night2: {
    short: "Gold points on a dark sky",
    // The design turns Night over for paper and leaves these behind: gold on white, or a dark patch.
    print: {
      "--pf-well-edge": "#e5e6e8", "--pf-action-hover": "#593a00", "--pf-highlight": "#f3e6c8", "--pf-highlight-ink": "#0e0f12", "--pf-tick": "#7a5200", "--pf-tick-ink": "#ffffff",
      "--pf-flow-end": "#7a5200", "--pf-flow-end-ink": "#ffffff", "--pf-flow-end-soft": "#f3e6c8", "--pf-error": "#c92324",
      "--band-bg": "#ffffff", "--band-text": "#0e0f12", "--band-soft": "#3e4044", "--band-accent": "#7a5200", "--band-edge": "#c9cbcf",
      "--hi-core-colour": "#593a00", "--hi-edge-colour": "#0e0f12",
    },
  },
};

/** The top, the band, the list of work and the band's button each theme starts from: the parts the site has today. */
const TREATMENTS: Record<string, NewThemeEntry["treatment"]> = {
  exhbt2: { hero: "portrait", band: "bleed", work: "cards", cta: "inverse" },
  plate: { hero: "masthead", band: "ruled", work: "cards", cta: "link" },
  field: { hero: "greeting", band: "inset", work: "cards", cta: "action" },
  drawing: { hero: "portrait", band: "ruled", work: "cards", cta: "action" },
  night2: { hero: "portrait", band: "bleed", work: "cards", cta: "inverse" },
  ledger2: { hero: "ledger", band: "ruled", work: "cards", cta: "action" },
  logbook: { hero: "notes", band: "inset", work: "cards", cta: "action" },
  gallery: { hero: "block", band: "bleed", work: "cards", cta: "inverse" },
};

/* ---------- Reading the design ---------- */

type Vars = Record<string, string | number>;
type Design = {
  id: string; name: string; plan: NewThemeEntry["plan"]; line: string; suits: string;
  faces: { display: string; body: string; label: string }; displayWeight: number; tracking: string;
  shape: { radius: string; small: string; pill: string; button: string };
  palette: Palette; tickType: Face; labelType: Face; regionType: Face;
  vars: Vars; print: { vars: Vars };
};
type Face = [face: string, weight: number, size: number, style?: string];
type Size = { type: Record<string, string>; tile: Record<string, string> };
type Layout = { phone: Size; laptop: Size; readout: { ground: string; edge: string; radius: string }; labelWidth: number };
export type Source = { themes: Design[] };
export type Measured = { themes: Record<string, Layout> };

const FACES: Record<string, FontKey> = { bricolage: "bricolage", inter: "inter", newsreader: "newsreader", nunito: "nunito", mona: "mona-sans", instrument: "instrument-serif", plex: "plex-sans", mono: "jetbrains-mono" };
const face = (name: string): FontKey => FACES[name] ?? stop(`no face called ${name}`);

function stop(why: string): never {
  throw new Error(`new-themes: ${why}`);
}

/** The design's name for a variable, and the site's. A design name that is in none of these lists stops the script. */
const FAMILY: Record<string, string> = { mark: "many", haze: "crowd", miss: "missed", hi: "finding", out: "outlier", line: "result-line", line2: "other-line", guide: "guide", axis: "axis", tick: "axis", label: "note", region: "area", glass: "glass" };
const PART: Record<string, string> = { ink: "blend" };
const ONE: Record<string, string> = {
  "--note-end": "--pf-note-end", "--number-dress": "--pf-number-dress", "--btn-height": "--pf-button-height", "--btn-depth": "--pf-button-shadow", "--tile-shadow": "--pf-tile-shadow", "--ring": "--pf-photo-ring",
  "--focus": "--pf-focus", "--plate-radius": "--pf-radius-swatch", "--scheme": "--pf-scheme", "--pf-title-weight": "--pf-title-weight", "--pf-display-stretch": "--pf-display-stretch", "--pf-name-case": "--pf-name-case",
};
/** The same in all eight, so there is nothing to set. A theme that stops agreeing stops the script. */
const SAME: Record<string, string> = { "--miss-alpha": "1", "--miss-ink": "normal", "--hi-alpha": "1", "--hi-ink": "normal", "--out-alpha": "1", "--out-ink": "normal", "--tick-case": "none" };
/** Kept elsewhere: the corners and faces every look has, and the size inside each font value. */
const ELSEWHERE = /^--(pf-radius(-box|-pill|-button)?|font-display|pf-font-body|pf-display-weight|pf-tracking|(tick|label|region)-(font|size))$/;

const PALETTE_NAME: Partial<Record<keyof Palette, string>> = { link: "--pf-accent", button: "--pf-button-bg", buttonInk: "--pf-button-text", band: "--band-bg", bandInk: "--band-text", bandSoft: "--band-soft", bandAccent: "--band-accent", bandEdge: "--band-edge", chartStrong: "--chart-strong", chartSoft: "--chart-soft" };
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const paletteName = (k: keyof Palette) => PALETTE_NAME[k] ?? `--pf-${kebab(k)}`;

/** The design's variables as the site keeps them: the ones that are a colour of the palette, and the rest under the site's names. */
function split(vars: Vars, base: Palette): Required<Redress> {
  const palette: Record<string, unknown> = {}, rest: Record<string, string> = {};
  const colours = new Map((Object.keys(base) as (keyof Palette)[]).filter((k) => k !== "chartRamp").map((k) => [paletteName(k), k]));
  const ramp = [...base.chartRamp];
  for (const [name, value] of Object.entries(vars)) {
    const v = String(value);
    const step = name.match(/^--chart-([1-4])$/);
    const [, family, part] = name.match(/^--([a-z0-9]+)-(.+)$/) ?? [];
    if (step) ramp[Number(step[1]) - 1] = v;
    else if (colours.has(name)) palette[colours.get(name)!] = v;
    else if (name in SAME) { if (SAME[name] !== v) stop(`${name} is ${v} in one theme: give it a name in lib/theme-vars.ts and take it out of SAME`); }
    else if (ELSEWHERE.test(name)) continue;
    else if (name in ONE) rest[ONE[name]!] = v;
    else if (family && FAMILY[family]) rest[`--pf-${FAMILY[family]}-${PART[part!] ?? part}`] = v;
    else stop(`the design has a variable the site has no name for: ${name}`);
  }
  if (ramp.some((c, i) => c !== base.chartRamp[i])) palette.chartRamp = ramp;
  return { palette: palette as Partial<Palette>, vars: rest as Partial<Record<ThemeVar, string>> };
}

const words = ([name, weight, size, style]: Face): WordFace => ({ face: style === "italic" && name === "newsreader" ? "newsreader-italic" : face(name), weight, size, ...(style === "italic" ? { italic: true } : {}) });

function measured(l: Layout): Vars {
  const out: Vars = {};
  for (const [size, end] of [["phone", ""], ["laptop", "-wide"]] as const) {
    for (const [k, v] of Object.entries(l[size].type)) out[`--pf-type-${k}${end}`] = v;
    for (const [k, v] of Object.entries(l[size].tile)) out[`--pf-${k}${end}`] = v;
  }
  return { ...out, "--pf-readout-ground": l.readout.ground, "--pf-readout-edge": l.readout.edge, "--pf-readout-radius": l.readout.radius };
}

/** The design's Gallery in another paint: every colour of its Tomato is swapped for the one that does the same job. */
function repaint(t: Design, paint: keyof typeof PAINTS): Design {
  if (paint === "Tomato") return t;
  const from = PAINTS.Tomato, to = PAINTS[paint];
  /** Darkened until it reads at `min` on every one of `on`. */
  const until = (c: string, min: number, ...on: string[]) => {
    for (let k = 0; k < 1; k += 0.02) if (on.every((g) => contrastRatio(mix(c, "#000000", k), g) >= min)) return mix(c, "#000000", k);
    return stop(`no ${paint} dark enough`);
  };
  const last = until(to.light, 2.05, "#ffffff");
  const triple = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
  const line = mix(to.ground, to.foot, 0.35);
  const many = until(to.light, 3.05, "#ffffff");
  const swap: Record<string, string> = {
    [from.ground]: to.ground, [from.ink]: to.ink, [from.soft]: to.soft, [from.well]: to.well, [from.strong]: to.strong, [from.light]: to.light,
    "#e4472d": line, "#ffc9be": mix(to.well, "#ffffff", 0.5), "#ffd3ca": mix(to.well, "#ffffff", 0.6), "#ffece7": mix(to.well, "#ffffff", 0.8), "#e8d5d0": mix(line, "#ffffff", 0.75),
    "#5a0000": until("#8f0f12", 4.5, to.ground, to.well, "#ffffff"), "#b5341c": mix(to.strong, last, 0.36), "#da5238": mix(to.strong, last, 0.7), "#f97a60": last,
    "#ef674c": many, "#8b1200": until(to.strong, 3, many), "#857672": until(to.quiet, 4, "#ffffff"),
    [PAINTS.Tomato.shadow]: to.shadow, [triple(from.ink)]: triple(to.ink), [triple("#ffece7")]: triple(mix(to.well, "#ffffff", 0.8)),
  };
  let text = JSON.stringify(t);
  const left = new Set(text.match(/#[0-9a-f]{6}/g)!.filter((c) => !(c in swap) && c !== "#ffffff"));
  if (left.size) stop(`Gallery has colours ${paint} has no match for: ${[...left].join(", ")}`);
  text = text.replace(new RegExp(Object.keys(swap).join("|"), "g"), (c) => swap[c]!);
  return JSON.parse(text) as Design;
}

/** The eight, as lib/portfolio-themes-new.ts holds them. */
export function newThemes(source: Source, layout: Measured, paint: keyof typeof PAINTS = GALLERY_PAINT): NewThemeEntry[] {
  return source.themes.map((drawn) => {
    const t = drawn.id === "gallery" ? repaint(drawn, paint) : drawn;
    const settled = SETTLED[t.id] ?? {}, l = layout.themes[t.id] ?? stop(`no layout for ${t.id}`);
    const p = t.palette, screen = split({ ...t.vars, ...settled.vars, }, p);
    // The design holds its colours twice, as a palette and as variables. They have to agree.
    for (const [k, v] of Object.entries(screen.palette)) if (JSON.stringify(v) !== JSON.stringify(p[k as keyof Palette])) stop(`${t.id}: ${k} is ${String(p[k as keyof Palette])} in the palette and ${String(v)} in the variables`);
    const vars = { ...screen.vars, ...measured(l) } as NewThemeEntry["vars"];
    const missing = themeVarNames().filter((n) => !(n in vars) && !/-font$|font-second$/.test(n));
    if (missing.length) stop(`${t.id} has no value for ${missing.join(", ")}`);
    const paper = split({ ...t.print.vars, ...settled.print }, p);
    return {
      id: t.id as NewThemeEntry["id"],
      name: t.name,
      plan: t.plan,
      blurb: `${settled.short ?? t.line}.`,
      suits: t.suits.split(/\.\s|\.$/)[0]!,
      palette: p,
      shape: { radius: t.shape.radius, radiusLarge: t.shape.radius, radiusBox: t.shape.small, radiusPill: t.shape.pill, radiusButton: t.shape.button, edgeWidth: "1px", ruleStyle: "solid" },
      type: { display: face(t.faces.display), body: face(t.faces.body), lead: "body", displayWeight: t.displayWeight, tracking: t.tracking.replace(/^(-?)\./, "$10.") },
      treatment: TREATMENTS[t.id] ?? stop(`no treatment for ${t.id}`),
      words: { axis: words(t.tickType), note: words(t.labelType), area: words(t.regionType), second: t.faces.body === "newsreader" ? "newsreader-italic" : face(t.faces.body), noteWidth: l.labelWidth },
      vars,
      paper,
      ...(settled.contrast ? { contrast: split(settled.contrast, p) } : {}),
    };
  });
}

/* ---------- Writing the file ---------- */

/** An object as code, as many to a line as fit in 180 characters. */
function code(value: unknown, pad = ""): string {
  if (Array.isArray(value)) return `[${value.map((v) => code(v)).join(", ")}]`;
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  const parts = Object.entries(value).map(([k, v]) => `${/^[a-z]\w*$/i.test(k) ? k : JSON.stringify(k)}: ${code(v, `${pad}  `)}`);
  const one = `{ ${parts.join(", ")} }`;
  if (!parts.length) return "{}";
  if (one.length + pad.length < 150 && !one.includes("\n")) return one;
  const lines: string[] = [];
  for (const p of parts) {
    const last = lines.at(-1);
    if (last && !last.includes("\n") && !p.includes("\n") && last.length + p.length < 176 - pad.length) lines[lines.length - 1] = `${last} ${p},`;
    else lines.push(`${p},`);
  }
  return `{\n${lines.map((l) => `${pad}  ${l}`).join("\n")}\n${pad}}`;
}

export const asCode = (entries: NewThemeEntry[]) => `import type { NewThemeEntry } from "./portfolio-themes-new-types";

/*
 * The eight new themes (decision 0047), in plan order. Written by scripts/new-themes.ts from docs/design/new-themes/:
 * change those and run it, never this file. What each variable is for is in lib/theme-vars.ts.
 */
export const NEW_THEME_ENTRIES: readonly NewThemeEntry[] = [
${entries.map((e) => `  ${code(e, "  ")},`).join("\n")}
];
`;

export const read = () => ({
  source: JSON.parse(readFileSync(join(DESIGN, "themes.json"), "utf8")) as Source,
  layout: JSON.parse(readFileSync(join(DESIGN, "layout.json"), "utf8")) as Measured,
});

if (resolve(process.argv[1] ?? "") === resolve(__filename)) {
  const other = process.argv[2];
  if (other && !existsSync(other)) stop(`no file at ${other}`);
  if (other) copyFileSync(other, join(DESIGN, "themes.json"));
  const { source, layout } = read();
  writeFileSync(OUT, asCode(newThemes(source, layout)));
  console.log(`Wrote ${source.themes.length} themes, Gallery in ${GALLERY_PAINT}.`);
}
