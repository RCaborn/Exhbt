import type { Recipe } from "@/lib/graphs/recipe";
import { PLOT_LIMITS } from "@/lib/graphs/limits";
import { layout, rowsOf, thin, type Checked } from "./index";
import { shapePath } from "./marks";
import { Graph } from "./scene";
import { esc } from "./text";
import { formOf } from "@/lib/graphs/forms";

export type Sketch = NonNullable<Recipe["sketch"]>;
const BOX = 100;

/**
 * The tile's drawing, kept inside the project: where the marks and lines fall in a box 100 across
 * and 100 down, one path a shade. It is worked out by the same code as the full graph. Marks are thinned until the
 * whole thing fits PLOT_LIMITS.sketchBytes.
 */
export function sketch(g: Checked): Sketch {
  if (formOf(g.recipe.form)) return ownSketch(g);
  let out: Sketch = { soft: "", strong: "", quiet: "", guide: "", value: "" };
  for (const cap of [PLOT_LIMITS.sketchMarks, 300, 220, 160, 110, 70]) {
    const spread = g.recipe.form === "spreads",
      sided = g.recipe.small === "sides",
      l = layout(spread ? g : thin(g, cap), 150, { words: false, height: 150 }),
      s = l.scene,
      k = BOX / Math.max(s.w, s.h),
      dx = (BOX - s.w * k) / 2,
      dy = (BOX - s.h * k) / 2;
    const at = (shade: string) =>
      l.hits.x.flatMap((x, i): [number, number][] => (l.hits.shade[i] === shade ? [[x * k + dx, l.hits.y[i] * k + dy]] : []));
    const lines = [...s.parts.groups, ...s.parts.marks, ...s.under.guides, ...s.parts.guides, ...s.under.finding, ...s.parts.finding]
      .flatMap((p) => [...p.matchAll(/<path class="gx-l ([^"]*)" d="([^"]*)"/g)])
      .filter((m) => /gx-(run|guide|level|mean|mid|gap)\b/.test(m[1]) && !/back/.test(m[1]));
    const draw = (want: RegExp | null) =>
      lines
        .filter((m) => (want ? want.test(m[1]) : !(sided ? /gx-s-(strong|deep|soft)/ : /gx-s-(strong|deep)/).test(m[1])))
        .map((m) => shift(m[2], k, dx, dy))
        .join("");
    const dots = (shade: string) => (spread ? "" : shapePath("disc", at(shade), 1));
    // A whole keeps each of its parts as one short line: hundreds of dashes would be too much to store and too fine to see.
    if (s.strips.length) {
      const n = (v: number) => Math.round(v * 10) / 10,
        part = (shade: string) =>
          s.strips
            .filter((p) => p.shade === shade)
            .map((p) => `M${n(p.x0 * k + dx)} ${n(p.y * k + dy)}h${n((p.x1 - p.x0) * k)}`)
            .join("");
      out = {
        soft: part("soft"),
        strong: part("strong"),
        /* Of a line the title leaves alone, only the part it is measured by. */ quiet: part("quiet"),
        guide: "",
        value: new Graph(g.recipe, rowsOf(g)).fact(g.recipe.mark)?.text ?? "",
      };
      break;
    }
    out = {
      soft: dots("soft") + draw(sided ? /gx-s-(deep|soft)/ : /gx-s-deep/),
      strong: dots("strong") + draw(/gx-s-strong/),
      quiet: dots("quiet"),
      guide: draw(null),
      value: new Graph(g.recipe, rowsOf(g)).fact(g.recipe.mark)?.text ?? "",
    };
    if (out.soft.length + out.strong.length + out.quiet.length + out.guide.length <= PLOT_LIMITS.sketchBytes) break;
  }
  return out;
}

/** The tile from its stored paths. No rows and no layout. A few marks are drawn large, hundreds stay fine. */
export function sketchSvg(s: Sketch, label = ""): string {
  const DOT = /M[-\d.]+ [-\d.]+h\.01/g,
    all = (s.soft + s.strong + s.quiet).match(DOT)?.length ?? 0,
    w = all <= 14 ? 6.4 : all <= 40 ? 4.2 : all <= 110 ? 3 : 2;
  const shade = (n: "soft" | "strong" | "quiet") => {
    const dots = s[n].match(DOT) ?? [],
      line = s[n].replace(DOT, ""),
      wide = n === "strong" && dots.length && dots.length <= 3 ? Math.max(6.4, w * 1.4) : n === "strong" ? w * 1.15 : w;
    return (
      (line ? `<path class="gx-m gx-dot gx-${n}" style="--w:1.3px" d="${line}"/>` : "") +
      (dots.length ? `<path class="gx-m gx-dot gx-${n}" style="--w:${Math.round(wide * 10) / 10}px" d="${dots.join("")}"/>` : "")
    );
  };
  return `<svg class="gx" viewBox="0 0 ${BOX} ${BOX}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${shade("quiet")}${shade("soft")}${s.guide ? `<path class="gx-l" d="${s.guide}"/>` : ""}${shade("strong")}</svg>`;
}

/** Moves and shrinks a path made of M, L, H, V and their small letters. */
function shift(d: string, k: number, dx: number, dy: number): string {
  let out = "";
  for (const [, c, rest] of d.matchAll(/([MLHVhvlz])([^MLHVhvlz]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    out +=
      c +
      n
        .map((v, i) => {
          const x = c === "H" || ((c === "M" || c === "L") && i % 2 === 0),
            y = c === "V" || ((c === "M" || c === "L") && i % 2 === 1);
          return Math.round((v * k + (x ? dx : y ? dy : 0)) * 10) / 10;
        })
        .join(" ");
  }
  return out;
}

/** The tile of a form of forms/, read off its own drawing: every line and dot by its shade. Lines are dropped evenly, the soft ones first, until it fits. */
function ownSketch(g: Checked): Sketch {
  const l = layout(g, 150, { words: false, height: 150 }),
    s = l.scene,
    k = BOX / Math.max(s.w, s.h),
    dx = (BOX - s.w * k) / 2,
    dy = (BOX - s.h * k) / 2,
    body = [...s.parts.ground, ...s.under.guides, ...s.under.finding, ...s.parts.marks, ...s.parts.groups, ...s.parts.guides, ...s.parts.finding]
      .filter((p) => !p.startsWith('<g class="gx-till'))
      .join(""),
    at = new Map(
      s.defs.map((d) => {
        const m = /id="([^"]*)" d="([^"]*)"/.exec(d)!;
        return [m[1]!, m[2]!];
      }),
    );
  const all: Record<"soft" | "strong" | "quiet" | "guide", string[]> = { soft: [], strong: [], quiet: [], guide: [] },
    put = (cls: string, d: string) => {
      const to = /gx-(?:s-)?strong\b/.test(cls)
        ? "strong"
        : /gx-(?:s-)?(?:soft|deep)\b/.test(cls)
          ? "soft"
          : /gx-(?:s-)?quiet\b/.test(cls)
            ? "quiet"
            : /gx-(?:grid|tick|frame)|back\b/.test(cls)
              ? null
              : "guide";
      if (to) all[to].push(...(shift(d, k, dx, dy).match(/M[^M]*/g) ?? []));
    };
  for (const m of body.matchAll(/<path class="gx-l ([^"]*)"[^>]*? d="([^"]*)"/g)) put(m[1]!, m[2]!);
  for (const m of body.matchAll(/<use href="#([^"]*)" class="([^"]*)"/g)) if (!/gx-under/.test(m[2]!)) put(m[2]!, at.get(m[1]!) ?? "");
  // Nobody on the finding's own side of the line: what it does have is drawn in ink, and that is the dark part.
  if (!all.strong.length) {
    const ink = [...body.matchAll(/<path class="gx-l ([^"]*)"[^>]*? d="([^"]*)"/g)]
      .filter((m) => /gx-(?:s-)?ink\b/.test(m[1]!))
      .flatMap((m) => shift(m[2]!, k, dx, dy).match(/M[^M]*/g) ?? []);
    if (ink.length) {
      all.strong = ink;
      all.guide = all.guide.filter((d) => !ink.includes(d));
    }
  }
  const size = () => Object.values(all).reduce((n, q) => n + q.join("").length, 0),
    most = PLOT_LIMITS.sketchBytes - 200;
  for (const one of ["quiet", "soft", "strong", "guide"] as const) {
    const over = size() - most;
    if (over <= 0) break;
    const q = all[one],
      own = q.join("").length,
      keep = Math.max(one === "guide" ? 0 : 12, Math.floor((q.length * Math.max(0, own - over)) / Math.max(1, own)));
    if (keep < q.length) all[one] = Array.from({ length: keep }, (_, i) => q[Math.floor(((i + 0.5) * q.length) / keep)]!);
  }
  return {
    soft: all.soft.join(""),
    strong: all.strong.join(""),
    quiet: all.quiet.join(""),
    guide: all.guide.join(""),
    value: g.recipe.facts.find((f) => g.recipe.title.includes(`{${f.id}}`))?.text ?? "",
  };
}
