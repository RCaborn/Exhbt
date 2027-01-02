/**
 * What every form of forms/ keeps, in one call: `keeps("211", g)`. Hand it a finished graph (`Checked`) and it tries three widths, all eight looks and
 * the widest letters there are, both kinds of tile, the words in view, every number, an edit of a cell, the hidden table, the spoken line, the small
 * drawing kept with a project, and each mark under a press and the arrow keys. It reports through test/ok.ts, so a test file ends with `end()`.
 */
import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import { layout, speak, table, type Checked } from "@/components/graphs/draw";
import { names } from "@/components/graphs/draw/asked/marks";
import { countWords, figure } from "@/components/graphs/draw/figure";
import { sketch } from "@/components/graphs/draw/sketch";
import { fill } from "@/components/graphs/draw/text";
import { formOf, read } from "@/lib/graphs/forms/all";
import { callings, Ties } from "@/lib/graphs/forms/kit";
import { lineOf, namedFacts } from "@/lib/graphs/forms/names";
import { PLOT_LIMITS, PlotDataSchema, RecipeSchema } from "@/lib/graphs/recipe";
import { recounted } from "@/lib/graphs/recount";
import { readAll, type Material } from "@/lib/graphs/read-all";
import type { Copied, Made, Told } from "@/lib/graphs/forms/types";
import { csv, file } from "./book";
import { covered, faults, smudged, wordsOf } from "./clear";
import { LOOKS } from "./looks";
import { is } from "@/e2e/graphs";
import { guess } from "@/components/graphs/draw/text";
import { kept } from "@/e2e/graphs-own";

const plain = (h: string) =>
    h
      .replace(/<[^>]+>/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/[\s\u00a0]+/g, " ")
      .trim(),
  figs = (t: string) => t.match(/\d[\d,]*(?:\.\d+)?/g) ?? [],
  BAD = /NaN|undefined|Infinity|\[object/;
/** The words a reader has in view on a laptop, the numbers along a scale left out: what PLOT_LIMITS.seenWords holds. */
export const inView = (g: Checked, w = 720): number =>
  countWords(
    figure(g, [w], { id: "v" })
      .html.replace(/<ul>[\s\S]*?<\/ul>/g, " ")
      .replace(/<div class="gx-sr">[\s\S]*$/, " ")
      .replace(/ aria-label="[^"]*"/g, ""),
  );
/** What a page says in words, title and all, for a test to look in. */
export const seen = (g: Checked, w = 720): string => plain(figure(g, [w], { id: "v" }).html.replace(/<div class="gx-sr">[\s\S]*$/, " "));

export type Keep = {
  /** The cell to change, by its part and row, and what to. Left out, the first cell that changes the words is found. */ edit?: {
    part: string;
    row: number;
    to: number;
  };
  /** Checks this graph is let off, by the first word of what they are called, each with the reason written beside it in your test. */ spare?: string[];
};
export function keeps(name: string, g: Checked | null | undefined, o: Keep = {}): void {
  const say = (what: string, ok: boolean, more = "") => {
    if (!o.spare?.includes(what.split(" ")[0]!)) is(`${name}: ${what}`, ok, more);
  };
  if (!g) {
    is(`${name}: is drawn`, false);
    return;
  }
  const f = formOf(g.recipe.form);
  if (!f) {
    is(`${name}: is one of forms/`, false, g.recipe.form);
    return;
  }
  const r = RecipeSchema.safeParse(g.recipe),
    d = PlotDataSchema.safeParse(g.data);
  say("recipe holds", r.success, r.success ? "" : JSON.stringify(r.error.issues[0]));
  say("data holds", d.success, d.success ? "" : JSON.stringify(d.error.issues[0]));
  drawings(say, g);
  numbers(say, g);
  kept(say, g);
  const G = read(g);
  const n = Math.max(inView(g), inView(g, 340));
  say(`words in view are ${PLOT_LIMITS.seenWords} at most`, n <= PLOT_LIMITS.seenWords, `${n}: ${seen(g)}`);
  const full = f.count(G, false),
    brief = f.count(G, true),
    // Names that stand on the picture say themselves what each mark is.
    named = f.id === "asked" && !full && !brief && names(G).length > 1 && names(G).every((q) => seen(g).includes(q) && seen(g, 340).includes(q));
  say(
    "line under the title says something, and less when short, or every row's name says it",
    named || (full.length > 0 && brief.length > 0 && countWords(brief) <= Math.max(10, countWords(full))),
    `${full} / ${brief}`,
  );
  for (const w of named ? [] : [340, 720])
    say(`line under the title is there at ${w}`, /<p class="gx-each">/.test(figure(g, [w], { id: "v" }).html), seen(g, w));
  const own = f.own(G),
    t = new Ties(f.facts(G), "").tie(own);
  say("own title holds only its own numbers", own.length > 0 && !t.loose.length && !BAD.test(own), `${own} [${t.loose}]`);
  say(`own title is ${PLOT_LIMITS.titleMost} words at most`, own.split(/\s+/).length <= PLOT_LIMITS.titleMost, own);
  say(
    "means finds no fault",
    !f.means(G, { title: fill(g.recipe.title, g.recipe) }).length,
    JSON.stringify(f.means(G, { title: fill(g.recipe.title, g.recipe) })),
  );
  for (const c of g.data?.cols ?? [])
    if (c.v && c.type !== "group") {
      let broke = "";
      try {
        const q = recounted(emptied(g, c.name));
        for (const w of [340, 720]) {
          const L = layout(q, w, { id: "e" });
          if (BAD.test(L.svg)) broke = "NaN in the drawing";
        }
        if (BAD.test(speak(q) + table(q))) broke = "undefined in the words";
      } catch (e) {
        broke = String(e);
      }
      say(`emptied of its ${c.name} it still holds`, !broke, broke);
    }
  // A server keeps 12,000 characters of a graph without its rows (RECIPE_LIMITS in the site), and refuses one that holds more.
  const { data: _rows, sketch: _tile, ...bare } = g.recipe as Checked["recipe"] & { sketch?: unknown },
    long = JSON.stringify(bare).length;
  say("is no longer than a server keeps", long < 12_000, `${long} characters`);
  // What an editor calls each number: a line of its own for every one, with nothing left unfilled and never the words kept for a search.
  const F = namedFacts(read(g)),
    odd = F.find(
      (v) => lineOf(g.recipe.form, v.key, String(g.recipe.set?.kind ?? "")) === undefined || !v.name || /undefined|NaN|[{}|]/.test(v.name),
    );
  say("names every number it gives", !odd, odd && `${odd.key} is "${odd.name}"`);
  // The first cell whose change reaches the words: a number of the title's, or whatever makes the title untrue.
  const cells = o.edit
      ? [o.edit]
      : (g.data?.cols ?? []).flatMap((c) =>
          c.type === "number" && c.v
            ? c.v.flatMap((v, row) => (v === null ? [] : [1.31, 0.6].map((k) => ({ part: c.name, row, to: Math.round(v * k) / 10 ** (c.dp ?? 0) }))))
            : [],
        ),
    words = (q: Checked) => `${fill(q.recipe.title, q.recipe)} | ${fill(q.recipe.note ?? "", q.recipe)}`;
  let after: Checked | null = null;
  for (const e of cells.slice(0, 4000)) {
    const next = recounted(edited(g, e));
    if (words(next) !== words(g)) {
      after = next;
      break;
    }
  }
  say("edit of a cell changes the words", !!after, words(g));
  if (after) {
    const R = RecipeSchema.safeParse(after.recipe);
    say("edit leaves a recipe that holds", R.success, R.success ? "" : JSON.stringify(R.error.issues[0]));
    drawings((w, ok, more) => say(`edit: ${w}`, ok, more), after, [340, 720], 1);
    numbers((w, ok, more) => say(`edit: ${w}`, ok, more), after);
    kept((w, ok, more) => say(`edit: ${w}`, ok, more), after);
  }
}
/** The same graph with every number of one part taken out, which a person can do in the editor. Nothing may break. */
const emptied = (g: Checked, part: string): Checked => ({
  ...g,
  data: { ...g.data!, cols: g.data!.cols.map((c) => (c.name === part ? { ...c, v: c.v!.map(() => null) } : c)) },
});
/** The same graph with one cell typed over. */
export const edited = (g: Checked, e: { part: string; row: number; to: number }): Checked => ({
  ...g,
  data: {
    ...g.data!,
    cols: g.data!.cols.map((c) =>
      c.name === e.part ? { ...c, v: c.v!.map((v, i) => (i === e.row ? Math.round(e.to * 10 ** (c.dp ?? 0)) : v)) } : c,
    ),
  },
});

type Say = (what: string, ok: boolean, more?: string) => void;
function drawings(say: Say, g: Checked, widths = [340, 520, 720], looks = LOOKS.length): void {
  const f = formOf(g.recipe.form)!,
    G = read(g);
  for (const w of widths)
    for (const { name, look } of LOOKS.slice(0, looks)) {
      const L = layout(g, w, { id: "a", look }),
        bad = [...faults(L, look.wide), ...covered(L, look.wide), ...(L.hits.x.length <= 60 ? smudged(L, look.wide) : [])];
      say(`touching at ${w} in ${name}`, !bad.length, [...new Set(bad)].slice(0, 5).join(" | "));
      say(
        `frame at ${w} in ${name}`,
        L.height > 40 && L.height < 1600 && L.hits.x.every((x, i) => x >= 0 && x <= w && L.hits.y[i]! >= 0 && L.hits.y[i]! <= L.height),
        `${Math.round(L.height)} px`,
      );
      say(`numbers in the drawing at ${w} in ${name}`, !BAD.test(L.svg), BAD.exec(L.svg)?.[0]);
    }
  const L = layout(g, 720, { id: "a" }),
    n = L.hits.x.length,
    svg = L.svg.replace(/aria-label="[^"]*"/, "");
  say("colours come from the theme alone", !/(?:fill|stroke)="(?!none)|#[\da-f]{3,8}\b(?!p)|rgb|hsl/i.test(svg.replace(/href="#[^"]*"/g, "")));
  say("paint is no block of colour", !/<rect(?![^>]*gx-(?:ring|open|under|veil))/.test(svg));
  for (const w of [200, 300])
    for (const words of [false, true]) {
      const T = layout(g, w, { height: w * 0.75, id: "t", words }),
        bad = faults(T);
      say(`tile of ${w}${words ? " with words" : ""}`, !bad.length && !BAD.test(T.svg) && /gx-/.test(T.svg.slice(200)), bad.join(" | "));
    }
  const k = sketch(g),
    size = JSON.stringify(k).length;
  say(
    "sketch is small and has a dark part",
    size < PLOT_LIMITS.sketchBytes && k.strong.length > 0 && !BAD.test(JSON.stringify(k)),
    `${size} bytes, dark ${k.strong.length}`,
  );
  // Every number printed on the picture, but for those along a scale, is in the table or in the words round it.
  const T = plain(table(g)),
    S = speak(g),
    told = new Set(
      figs(
        `${T} ${S} ${f.count(G, false)} ${fill(g.recipe.title, g.recipe)} ${fill(g.recipe.note ?? "", g.recipe)} ${Object.values(g.recipe.names).join(" ")}`,
      ),
    ),
    lost = wordsOf(svg, guess(1))
      .filter((w) => !/gx-tk/.test(w.cls))
      .flatMap((w) => figs(w.t))
      .filter((v) => !told.has(v));
  say("table and spoken line hold what the picture prints", !lost.length, lost.slice(0, 8).join(", "));
  say(
    "spoken line starts with the title and says more",
    S.startsWith(fill(g.recipe.title, g.recipe)) && S.length > fill(g.recipe.title, g.recipe).length + 12 && !BAD.test(S),
    S,
  );
  const sheet = f.table(G);
  say(
    "table has as many cells in each row as it has heads",
    sheet.rows.length > 0 && sheet.rows.every((q) => q.length === sheet.heads.length) && !BAD.test(T),
    T.slice(0, 200),
  );
  const mute = Array.from({ length: n }, (_, i) => i).filter((i) => {
    const q = L.hits.read(i);
    return !q.title || !q.rows.length || BAD.test(JSON.stringify(q));
  });
  say("press answers at every mark", n > 0 && !mute.length, `${n} marks, ${mute.length} say nothing`);
  say(
    "arrow keys reach every mark once",
    L.hits.steps.length === n && new Set(L.hits.steps).size === n,
    `${L.hits.steps.length} steps for ${n} marks`,
  );
  say("arrow keys start with the finding", !L.hits.shade.includes("strong") || L.hits.shade[L.hits.steps[0]!] === "strong");
}
/** Every number in the words is tied to the picture or to the write-up, and says what the picture has. */
function numbers(say: Say, g: Checked): void {
  const f = formOf(g.recipe.form)!,
    r = g.recipe,
    V = f.facts(read(g)),
    ids = new Map([...r.facts, ...r.stated].map((q) => [q.id, q])),
    all = [r.title, r.note ?? "", r.tested ?? ""].join(" ");
  say(
    "facts have a name each",
    new Set(V.map((v) => v.key)).size === V.length && V.every((v) => Number.isFinite(v.value) && v.says.trim()),
    V.filter((v, i) => V.findIndex((q) => q.key === v.key) !== i)
      .map((v) => v.key)
      .join(", "),
  );
  const slots = [...all.matchAll(/\{([FS]\d+)\}/g)].map((m) => m[1]!);
  say(
    "bound numbers are all there",
    slots.every((s) => ids.has(s)),
    slots.join(),
  );
  say(
    "bound numbers are the picture's own",
    r.facts.every((q) => {
      const v = V.find((x) => x.key === q.key);
      return !!v && Math.abs(v.value - q.value) < 1e-9;
    }),
    JSON.stringify(r.facts),
  );
  const t = new Ties(V, r.stated.map((s) => s.quote).join(" "), "", callings(g.data)),
    loose = t.tie(fill(r.title, r)).loose;
  say("bound numbers leave none loose in the title", !loose.length, loose.join(", "));
}

/** Material out of a table and a write-up, for a test of your own: `await material("walks.csv", [["site", "low"], ["Elm", 3]], "# Walks\n\n…")`. */
export const material = (name: string, rows: (string | number)[][], report: string): Promise<Material> =>
  readAll([csv(name, rows), file("report.md", report)]);
/** The offer a form makes of this material, drawn under these words. Says why when it can't be. */
export function drawn(id: string, m: Material, told: Partial<Told> & { title: string }, which = 0): Checked | null {
  const f = formOf(id)!,
    all = m.tables.flatMap((t) => f.offers(t, m)),
    o = all[which];
  if (!o) {
    return null;
  }
  return got(f.fromFile(o, { strong: [], ...told }, m));
}
/** With GRAPHS_TO set to a folder, every graph a test makes is kept there too, so that hundreds of them can be looked at together (`look.mts` in r10/c). */
const TO = process.env.GRAPHS_TO;
let made = 0;
const keepFor = (g: Checked): Checked => {
  if (TO) writeFileSync(`${TO}/${basename(process.argv[1] ?? "").replace(/\.mts$/, "")}-${String(made++).padStart(3, "0")}.json`, JSON.stringify(g));
  return g;
};
export const got = (q: Made | null): Checked | null => {
  if (q && "g" in q) return keepFor(q.g);

  return null;
};
export type { Copied };
