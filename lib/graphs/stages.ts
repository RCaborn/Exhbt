import type { Checked } from "@/components/graphs/draw";
import { figure } from "@/components/graphs/draw/figure";
import type { Step as Any } from "@/components/graphs/draw/scene";
import { asDrawn, type Look, ownWords } from "@/components/graphs/draw/look";
import "./forms/all";
import { drawnSo, fits, known, Told } from "./stages-kit";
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
export type Piece = {
  step: Any;
  tag: string;
  cls: string;
  html: string;
  text?: string;
  /** For what stands in for a mark: the step it comes in with itself. */ from?: Any;
};
/** A drawing taken apart, back to front. What stands in for a dark mark until its step comes (`till`) is told apart, since it is gone from the finished picture. */
export function pieces(svg: string): { all: Piece[]; till: Piece[] } {
  const all: Piece[] = [],
    till: Piece[] = [];
  let step: Any = "ground",
    deep = 0,
    hidden = -1,
    meant: Any = "ground";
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
      const until = /gx-till-(\w+)/.exec(attrs)?.[1] as Any | undefined;
      if (until) {
        hidden = deep;
        meant = until;
      }
      if (!self) deep++;
      continue;
    }
    if (close) continue;
    const cls = /class="([^"]*)"/.exec(attrs)?.[1] ?? "",
      p: Piece = {
        step: hidden >= 0 ? meant : step,
        tag: tag!,
        cls,
        html: m[0],
        ...(tag === "text" ? { text: text ?? "" } : {}),
        ...(hidden >= 0 ? { from: step } : {}),
      };
    (hidden >= 0 || /gx-till-/.test(cls) ? till : all).push(p);
  }
  return { all, till };
}

/** Nothing is drawn bold before the finding, so no line speaks of it before then. */
const EARLY = /\b(?:bold|strong|strongest)\b/i;
/** "30 wards, one dot each, and a fitted line." while the dots stand alone: the line is said once it is there. */
const FIT = /,? and (?:an? |the )?(?:fitted|joined|straight) (?:lines?|curves?)(?=[.,])/i,
  JOINS = /(?:^|(?<=[.!?] ))(?:(?:The|Each|Every) (?:line|curve)|Lines|Curves) (?:joins?|links?|runs? through)\b[^.]*\.\s?/g;
export const unjoined = (line: string): string => line.replace(FIT, "").replace(JOINS, "").trim();
/** Whether a line or a curve that joins marks is among what is drawn so far. */
const joined = (l: readonly Piece[]): boolean =>
  l.some((p) => p.step !== "ground" && p.tag === "path" && !/\bgx-(?:fill|m)\b/.test(p.cls) && run(/ d="([^"]*)"/.exec(p.html)?.[1] ?? "") >= 60);
const DARK = /\bgx-(?:s-)?(?:strong|ink)\b/,
  /** Bold or large in the finished picture, and plain till then. */ LATE = /\bgx-late\b/,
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
function stepsIn({ all, till }: { all: readonly Piece[]; till: readonly Piece[] }): Set<Step> {
  const has = new Set<Step>(
    STEPS.filter((s) => {
      // Marks whose pale copies stood there before look the same until the finding darkens them.
      const stood = (q: readonly Piece[]) => q.filter((p) => p.step === s && p.tag === "use" && !/\bgx-under\b/.test(p.cls)).length,
        same = s !== "finding" && stood(till) >= stood(all);
      return all.some((p) => p.step === s && shows(p) && !(same && p.tag === "use")) || till.some((p) => s !== "marks" && p.from === s && shows(p));
    }),
  );
  has.add("marks");
  if (all.some((p) => p.step !== "finding" && p.step !== "ground" && (DARK.test(p.cls) || /\bgx-hush\b/.test(p.cls)))) has.add("finding");
  return has;
}

/** The stages of a graph at the widths it is drawn at, in any order: none, or two to four, the last of them the finished picture. `look` is the page's own, whose marks may be squares or strokes. */
export function stagesOf(g: Checked, at: readonly number[] = [340, 720], look?: Look): Stage[] {
  const widths = [...new Set(at)].sort((a, b) => a - b),
    drawings = figure(g, widths, { id: "how", ...(look ? { look } : {}) }).drawings.slice(0, widths.length),
    cut = drawings.map((d) => pieces(d.svg)),
    took = cut.map((c) => c.all),
    steps = cut.map(stepsIn),
    on = STEPS.filter((s) => steps.every((q) => q.has(s)));
  if (on.length < 2) return [];
  const last = drawings.at(-1)!,
    marks = last.scene.marked(),
    held = Object.fromEntries(["ground", ...STEPS].map((q) => [q, took.at(-1)!.filter((p) => p.step === q)])) as Record<Any, Piece[]>,
    // A number the finding prints large stands small in an earlier stage. What it says is still the finding's. (On a line of events those are the dates, which are each event's own.)
    theirs = Object.fromEntries(
      ["ground", ...STEPS].map((q) => [
        q,
        took
          .at(-1)!
          .filter(
            (p) =>
              (LATE.test(p.cls) &&
              p.step !== "ground" &&
              g.recipe.form !== "events" &&
              !/\bgx-nm\b/.test(p.cls) &&
              (p.step !== "marks" || /^\D?\d/.test(p.text ?? ""))
                ? "finding"
                : p.step) === q,
          ),
      ]),
    ) as Record<Any, Piece[]>,
    told = new Told(g, theirs, last.scene, marks, on),
    says = wordsFor(told),
    numbers = known(told),
    before = new Set<string>(),
    seen = (at: Step) => ["ground" as const, ...STEPS.slice(0, STEPS.indexOf(at) + 1)].flatMap((q) => held[q].map((p) => p.html)).join(""),
    named = (at: Step, names: string) =>
      took.every((all) => {
        const there = all
          .filter((p) => p.step === "ground" || STEPS.indexOf(p.step as Step) <= STEPS.indexOf(at))
          .map((p) => p.text ?? "")
          .join(" ");
        return names.split(/,? and |, | /).every((word) => there.includes(word));
      }),
    said = on.flatMap((at): Stage[] => {
      for (const t of says[at] ?? []) {
        if (typeof t !== "string") continue;
        const drawn = STEPS.slice(0, STEPS.indexOf(at) + 1).flatMap((q) => held[q]),
          told1 = at === "marks" && !joined(drawn) ? unjoined(t.trim()) : t.trim();
        if (!told1) continue;
        // "One stroke or square each" can be too long beside a note on rows left out. The note matters more than the mark's own name.
        for (const m of [marks, marks && { ...marks, one: "mark", all: "marks", loud: marks.loud && (["mark", "marks"] as [string, string]) }]) {
          const line = asDrawn(told1, m, ownWords(g.recipe))
            .replace(/ (\S+) \1(?= )/g, " $1")
            // A look whose marks are all strokes: the ones on their own, and the ones a line joins.
            .replace(/Each (\S+) is (one .+), each \1 its (.+)\.$/, "Each upright $1 is $2, the joined line its $3.")
            .replace(/; (\p{Ll})/gu, (_m, q: string) => `. ${q.toUpperCase()}`)
            // "Each line joins one group's averages: Tea and Water." names the lines only where every width has the names by then.
            .replace(/^(Each line joins one group's \S+): (.+)\.$/, (all, bare: string, names: string) => (named(at, names) ? all : `${bare}.`));
          if (fits(line, numbers) && drawnSo(line, seen(at)) && (at === "finding" || !EARLY.test(line)) && !before.has(line)) {
            before.add(line);
            return [{ at, says: line }];
          }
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
