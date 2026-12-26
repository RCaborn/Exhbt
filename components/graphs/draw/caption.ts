/**
 * The words of a tile. A form draws its tile as a shape, and where the tile is large enough for words that shape has a few lines of its
 * own under it: what the dark marks are, with their number, and what one mark is. A form that writes on its tile itself is left alone.
 */
import type { Form } from "@/lib/graphs/forms/types";
import { cap, fitRows } from "./kit";
import { asDrawn, ownWords } from "./look";
import { EDGE, LEAD, type Graph, type Scene } from "./scene";
import { wrap } from "./text";

/** One name of a tile's key, with what it came to. */
export type Said = { shade?: "strong" | "soft" | "quiet"; name: string; text?: string };

const GAP = 7;
/** What the dark marks are: one or two by their own names, and more of them by the one name of the finding that every one of them goes by. A third name would be a list. */
function dark(s: Scene, g: Graph): Said[] {
  const h = s.hits,
    on = h.steps.filter((i) => h.shade[i] === "strong");
  if (!on.length || on.length === h.x.length) return [];
  if (on.length > 2) {
    const by = on.slice(0, 400).map((i) => {
        const r = h.read(i);
        return [r.title, ...r.rows.map((q) => q.text)].join("\n").toLowerCase();
      }),
      name = (g.r.strongs ?? []).find((n) => n.trim() && by.every((t) => t.includes(n.trim().toLowerCase())));
    return name ? [{ shade: "strong", name: cap(name.trim()) }] : [];
  }
  // Both sides of one row are dark: its name once, with both.
  if (on.length === 2 && h.read(on[0]!).title === h.read(on[1]!).title) {
    const r = h.read(on[0]!);
    return [
      {
        shade: "strong",
        name: r.title,
        text: r.rows
          .filter((q) => q.shade)
          .map((q) => q.text)
          .join(", "),
      },
    ];
  }
  return on.map((i) => {
    const r = h.read(i);
    return { shade: "strong" as const, name: r.title, text: (r.rows.find((q) => q.shade === "strong") ?? r.rows[0])?.text ?? "" };
  });
}
/** Whether the drawing wrote anything a person could read it by, the numbers along a scale left out. */
const spoke = (s: Scene): boolean => /<text class="(?![^"]*gx-tk)/.test(s.svg("finding", ""));

/** Draws a form's tile in the scenes `blank` gives, with its words where it has none of its own. */
export function captioned(form: Form, g: Graph, tall: number, blank: (tall: number) => Scene): Scene {
  const first = blank(tall);
  form.tile(first, g);
  if (!first.words || spoke(first) || !first.hits.x.length) return first;
  const z = Math.min(first.tag, 14),
    row = z * LEAD,
    wide = first.w - EDGE,
    most = Math.floor((tall * 0.4) / row),
    key = form.key?.(g) ?? dark(first, g),
    tells = asDrawn(form.count(g, true), first.marked(), ownWords(g.r)),
    lines: { runs: { text: string; bold: boolean; x: number }[]; shade?: Said["shade"] }[] = [];
  for (const k of key.slice(0, 2)) {
    if (!k.name) {
      for (const text of wrap(k.text ?? "", wide, z, "r", first.m)) lines.push({ runs: [{ text, bold: false, x: 0 }] });
      continue;
    }
    const x = k.shade ? 13 : 0,
      name = fitRows(first, k.name, wide - x, "b", 1)[0] ?? "",
      at = x + first.m(name, z, "b") + 6,
      fits = !!k.text && at + first.m(k.text, z, "r") <= wide;
    lines.push({
      shade: k.shade,
      runs: [...(name ? [{ text: name, bold: true, x }] : []), ...(fits ? [{ text: k.text!, bold: false, x: name ? at : x }] : [])],
    });
    // The number is worth a row of its own, and never cut short.
    if (k.text && !fits && first.m(k.text, z, "r") <= wide - x) lines.push({ runs: [{ text: k.text, bold: false, x }] });
  }
  const rest = tells ? wrap(tells, wide, z, "r", first.m) : [];
  // A sentence goes in whole or not at all.
  if (lines.length + rest.length <= most) for (const text of rest) lines.push({ runs: [{ text, bold: false, x: 0 }] });
  const kept = lines.slice(0, Math.max(1, most));
  if (!kept.length) return first;
  const s = blank(tall - kept.length * row - GAP);
  form.tile(s, g);
  let y = tall - kept.length * row;
  for (const l of kept) {
    if (l.shade) s.marks("finding", l.shade, [[5, y + z * 0.64]], 4.2, { sole: true });
    for (const r of l.runs)
      s.write(
        l.runs[0]!.bold ? "finding" : "guides",
        [{ text: r.text, size: z, weight: r.bold ? "b" : "r", tone: r.bold ? "ink" : "muted" }],
        r.x,
        y,
      );
    y += row;
  }
  return s;
}
