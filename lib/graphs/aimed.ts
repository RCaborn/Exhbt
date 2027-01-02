import { bestStep, stepsBy } from "@/components/graphs/draw/aims";
import { mean, median } from "@/components/graphs/draw/scale";
import { Graph } from "@/components/graphs/draw/scene";
import { topStep, stepsNamed, OTHER } from "@/components/graphs/draw/tells";
import type { Checked } from "@/components/graphs/draw";
import { explained, explains } from "./explained";
import { whereOf } from "./facts";
import { goneWithout, hadIt } from "./forms/halves";
import type { Material } from "./read-all";
import { stepped } from "./steps";

/**
 * What stands at a few steps along the bottom, and which step is the finding's: the one the title names ("at 180 degrees"), or the extreme it speaks of ("best",
 * "highest"), by our own numbers. The mark that was chosen before is what the write-up says most about, and that may be another step.
 */
export function aimed(g: Checked, finding: string, m: Material): Checked {
  return told(placed(held(g), finding, m), m);
}
/** "Total sown, sprouted and planted area" without "sown". */
const cutOut = (t: string, level: string): string => {
  const w = level.replace(/\s*\([^)]*\)\s*$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return t.replace(new RegExp(`(?:,\\s*|\\s+)?(?:and\\s+)?(?<![\\p{L}\\p{N}])${w}(?![\\p{L}\\p{N}])`, "iu"), "").trim();
};
/** The line the finding is about, called by a term the write-up explains, has those words once, under the title. */
function told(g: Checked, m: Material): Checked {
  const r = g.recipe,
    name = r.form === "time" && r.by ? r.strong : undefined,
    means = name ? explains(m.wrote ?? m.text, name) : null;
  if (!name || !means) return g;
  const seen = `${r.title} ${r.note ?? ""}`.toLowerCase(),
    own = (means.toLowerCase().match(/\p{L}{5,}/gu) ?? []).filter((w) => !seen.includes(w));
  if (!own.length) return g;
  // A heading that only lists what the lines are called again gives its room to the words that explain one of them.
  const y = r.y[0]!,
    levels = g.data?.cols.find((c) => c.name === r.by)?.levels ?? [],
    bare = levels.reduce((t, l) => cutOut(t, l), r.names[y] ?? y),
    lists =
      levels.length > 1 && bare.split(/\s+/).length + levels.length * 2 - 1 <= (r.names[y] ?? y).split(/\s+/).length + 1 && /\p{L}{4}/u.test(bare);
  return { ...g, recipe: { ...r, names: { ...r.names, ...(lists ? { [y]: bare } : {}), means: explained(name, means) } } };
}
/**
 * Two groups that are a thing and the lack of it, neither picked out: the title says what the thing did, so the group that had it is dark. "Silence beat music" names
 * music and is about the group without it, so there the dark one gives way as well.
 */
function held(g: Checked): Checked {
  const r = g.recipe,
    levels = r.by && g.data ? g.data.cols.find((c) => c.name === r.by)?.levels : undefined,
    had = (r.strongs?.length ?? 0) < 2 && levels ? hadIt(levels, r.title.replace(/\{[^}]*\}/g, " ")) : null;
  return had && had !== r.strong && (r.strong === "" ? !r.strongs?.length : goneWithout(had))
    ? { ...g, recipe: { ...r, strong: had, ...(r.strong === "" ? {} : { mark: undefined, strongs: undefined }) } }
    : g;
}
function placed(g: Checked, finding: string, m: Material): Checked {
  const r = g.recipe;
  if (r.form !== "cloud" || r.small || r.steps?.length || r.y.length !== 1 || !r.x || !g.data) return g;
  const G = new Graph(g.recipe, g.data),
    X = G.val(r.x),
    Y = G.val(r.y[0]!),
    x = G.col(r.x),
    by = G.col(r.by),
    mark = r.facts.find((f) => f.id === r.mark);
  if (!x || x.type === "date" || x.levels || (by && (by.levels?.length ?? 0) > 1)) return g;
  if (mark && (!["mean", "median"].includes(mark.kind) || r.title.includes(`{${mark.id}}`) || r.note)) return g;
  const rows = X.flatMap((v, i) => (v !== null && Y[i] !== null ? [i] : []));
  if (!stepped(rows.map((i) => X[i]!))) return g;
  const at = [...new Set(rows.map((i) => X[i]!))].sort((a, b) => a - b),
    mid = r.centre === "median" ? median : mean,
    v = at.map((a) => mid(rows.filter((i) => X[i] === a).map((i) => Y[i]!))),
    words = at.map((a) => String(a)),
    title = G.words(r.title),
    named = [...new Set([...stepsNamed(title, words, G.name(r.x)), ...stepsBy(title, words, G.title(r.x), G.col(r.y[0]!)?.unit)])],
    top = named.length ? null : topStep(title, G.title(r.y[0]!), v),
    k = named.length === 1 ? named[0]! : top === null || top >= 0 ? top : OTHER.test(title) ? null : bestStep(finding, words, v);
  if (k === null || k < 0) return g;
  const kind = r.centre === "median" ? "median" : "mean",
    f = m.facts.find(
      (q) =>
        q.kind === kind &&
        q.table === r.table &&
        q.cols[0] === r.y[0] &&
        q.conds.length === 1 &&
        q.conds[0]!.col === r.x &&
        q.conds[0]!.op === "=" &&
        Number(q.conds[0]!.value.replace(/,/g, "")) === at[k],
    );
  if (!f || f.id === r.mark) return g;
  const used = `${r.title} ${r.note ?? ""} ${r.tested ?? ""}`,
    own = {
      id: f.id,
      kind: f.kind,
      table: f.table,
      cols: f.cols,
      where: whereOf(f.conds),
      value: f.value,
      text: f.text,
      ...(f.of !== undefined ? { of: f.of } : {}),
      from: f.from,
    };
  return {
    ...g,
    recipe: { ...r, mark: f.id, facts: [...r.facts.filter((q) => q.id !== f.id && (q.id !== r.mark || used.includes(`{${q.id}}`))), own] },
  };
}
