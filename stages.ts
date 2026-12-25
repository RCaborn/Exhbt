import type { Checked } from "./draw";
import { figure } from "./draw/figure";
import type { Step as Any } from "./draw/scene";
import { asDrawn, ownWords } from "./draw/look";
import "./forms/all";
import { fits, known, Told } from "./stages-kit";
import { wordsFor } from "./stages-words";

/**
 * "How it was done": the finished graph drawn again a stage at a time, each with one line of words (graphs/STAGES.md).
 *
 * A stage is one attribute on the drawing, `data-at`, and draw/css.ts hides what comes later. Which stages a graph has is read off its own drawings: a step that
 * adds nothing a person can see has no stage, and one that has no true line of words comes in with the next. This runs where the drawing is made and is never
 * fetched by a reader's page.
 */
export type Step = Exclude<Any, "ground">;
export type Stage = { at: Step; says: string };
export const STEPS = ["marks", "groups", "guides", "finding"] as const satisfies readonly Step[];
export { STAGE_CHARS, STAGE_WORDS } from "./stages-kit";

/** One thing a drawing holds, and the step it comes in with. */
export type Piece = { step: Any; tag: string; cls: string; html: string; text?: string };
/** A drawing taken apart, back to front. What stands in for a dark mark until its step comes (`till`) is told apart, since it is gone from the finished picture. */
export function pieces(svg: string): { all: Piece[]; till: Piece[] } {
  const all: Piece[] = [],
    till: Piece[] = [];
  let step: Any = "ground",
    deep = 0,
    hidden = -1;
  for (const m of svg.replace(/<defs>[\s\S]*?<\/defs>/, "").matchAll(/<(\/?)([a-z]+)((?:\s[^>]*?)?)(\/?)>(?:([^<]*)<\/text>)?/gi)) {
    const [, close, tag, attrs, self, text] = m as unknown as [string, string, string, string, string, string | undefined];
    if (tag === "svg") continue;
    if (tag === "g") {
      if (close) {
        deep--;
        if (hidden >= deep) hidden = -1;
        continue;
      }
      const at = /data-layer="(\w+)"/.exec(attrs)?.[1] as Any | undefined;
      if (at) step = at;
      if (/gx-till-/.test(attrs)) hidden = deep;
      if (!self) deep++;
      continue;
    }
    if (close) continue;
    const cls = /class="([^"]*)"/.exec(attrs)?.[1] ?? "",
      p: Piece = { step, tag: tag!, cls, html: m[0], ...(tag === "text" ? { text: text ?? "" } : {}) };
    (hidden >= 0 || /gx-till-/.test(cls) ? till : all).push(p);
  }
  return { all, till };
}

const DARK = /\bgx-(?:s-)?(?:strong|ink)\b/,
  /** Lines too fine to be a stage of their own. */ FINE = /\bgx-(?:lead|grid|tick|under|ring-back|guide-back|open|window|veil)\b/;
/** How far a path runs, near enough: enough to tell a line across the picture from a tick. */
const run = (d: string): number => {
  let x = 0,
    y = 0,
    all = 0;
  for (const m of d.matchAll(/([MLHVhvlC])([^A-Za-z]*)/g)) {
    const n = (m[2]!.match(/-?\d*\.?\d+/g) ?? []).map(Number),
      to = (a: number, b: number, pen = true) => {
        if (pen) all += Math.hypot(a - x, b - y);
        x = a;
        y = b;
      };
    if (m[1] === "M" || m[1] === "L") for (let i = 0; i + 1 < n.length; i += 2) to(n[i]!, n[i + 1]!, m[1] === "L" || i > 0);
    else if (m[1] === "H") n.forEach((a) => to(a, y));
    else if (m[1] === "V") n.forEach((b) => to(x, b));
    else if (m[1] === "h") n.forEach((a) => to(x + a, y));
    else if (m[1] === "v") n.forEach((b) => to(x, y + b));
    else if (m[1] === "l") for (let i = 0; i + 1 < n.length; i += 2) to(x + n[i]!, y + n[i + 1]!);
    else for (let i = 0; i + 5 < n.length; i += 6) to(n[i + 4]!, n[i + 5]!);
  }
  return all;
};
/** Whether a piece alone would be seen from an arm's length. */
export const shows = (p: Piece): boolean => {
  if (p.tag === "text") return !!p.text?.trim();
  if (FINE.test(p.cls)) return false;
  if (p.tag === "path" && !/\bgx-(?:fill|m)\b/.test(p.cls)) return run(/ d="([^"]*)"/.exec(p.html)?.[1] ?? "") >= 24;
  return true;
};
/** The steps of one drawing that add something, the last of them always the finding's. */
function stepsIn(all: readonly Piece[]): Set<Step> {
  const has = new Set<Step>(STEPS.filter((s) => all.some((p) => p.step === s && shows(p))));
  has.add("marks");
  if (all.some((p) => p.step !== "finding" && p.step !== "ground" && DARK.test(p.cls))) has.add("finding");
  return has;
}

/** The stages of a graph at the widths it is drawn at: none, or two to four, the last of them the finished picture. */
export function stagesOf(g: Checked, widths: readonly number[] = [340, 720]): Stage[] {
  const drawings = figure(g, widths, { id: "how" }).drawings.slice(0, widths.length),
    took = drawings.map((d) => pieces(d.svg).all),
    steps = took.map(stepsIn),
    on = STEPS.filter((s) => steps.every((q) => q.has(s)));
  if (on.length < 2) return [];
  const last = drawings.at(-1)!,
    marks = last.scene.marked(),
    held = Object.fromEntries(["ground", ...STEPS].map((q) => [q, took.at(-1)!.filter((p) => p.step === q)])) as Record<Any, Piece[]>,
    told = new Told(g, held, last.scene, marks),
    says = wordsFor(told),
    numbers = known(told),
    before = new Set<string>(),
    said = on.flatMap((at): Stage[] => {
      for (const t of says[at] ?? []) {
        if (typeof t !== "string") continue;
        const line = asDrawn(t.trim(), marks, ownWords(g.recipe));
        if (fits(line, numbers) && !before.has(line)) {
          before.add(line);
          return [{ at, says: line }];
        }
      }
      return [];
    });
  if (!said.length) return [];
  // The finished picture always closes it. Where the last step has no line of its own, the one before it does the closing.
  if (said.at(-1)!.at !== "finding") {
    if (steps.some((q) => q.has("finding"))) return [];
    said[said.length - 1] = { ...said.at(-1)!, at: "finding" };
  }
  return said.length < 2 ? [] : said;
}
