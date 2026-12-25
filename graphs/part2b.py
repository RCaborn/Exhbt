exec(open("/tmp/claude-0/s/707838359436/scratchpad/night/graphs/part2.py").read().split("sub(\"lib/graph-wire")[0])
sub("components/graphs/numbers.ts",[
('import { sizeOf } from "@/lib/graphs/recheck";','import { formOf } from "@/lib/graphs/forms";\nimport { sizeOf } from "@/lib/graphs/recheck";'),
("/** The most rows the table shows. */\nconst MOST = 30;","/** The most rows the table shows. A form that is a module of its own sets a line for every record up to 60, and says itself where there are more. */\nconst MOST = 30, OWN_MOST = 80;"),
("  if (r.form === \"dated\" && r.x) {\n    heads.push","  const own = formOf(r.form), sheet = own?.table(G);\n  if (sheet) {\n    heads.push(...sheet.heads);\n    rows.push(...sheet.rows);\n  } else if (r.form === \"dated\" && r.x) {\n    heads.push"),
("  const facts = r.facts.flatMap((f) => {","  // Every number a form's picture prints is in its own table.\n  const facts = sheet ? [] : r.facts.flatMap((f) => {"),
('  const stated = r.form === "few" ?','  const stated = sheet ? r.stated.map((s) => [s.name ?? "From the write-up", "Written in the project", s.text]) : r.form === "few" ?'),
("const all = heads.length - 1, wide = Math.floor(all / 2), across","const all = Math.max(2, heads.length - 1), wide = Math.floor(all / 2), across"),
("lines.slice(0, MOST).join","lines.slice(0, most).join"),
("lines.length > MOST ? `<p>The first ${MOST} of","lines.length > most ? `<p>The first ${most} of"),
("  const lines = [\n    ...rows.map","  const most = sheet ? OWN_MOST : MOST, lines = [\n    ...rows.map"),
])
sub("lib/graph-twin.ts",[
('import { clock } from "./graphs/recheck";','import { formOf } from "./graphs/forms";\nimport type { Form, Vouched } from "./graphs/forms/types";\nimport { clock } from "./graphs/recheck";'),
(" *   anything else             ->  two to four big numbers\n"," *   a form that is a module of its own  ->  its own table where that is short, or else the numbers it vouches for (ofItsOwn)\n *   anything else             ->  two to four big numbers\n"),
("  const title = titleOf(g);\n  const few =","  const title = titleOf(g), own = formOf(recipe.form);\n  if (own) return ofItsOwn(own, g, title);\n  const few ="),
("const LARGE = /^£(?:m|k|bn)$/;","""const LARGE = /^£(?:m|k|bn)$/;

/**
 * A form that is a module of its own (lib/graphs/forms), as a plain chart: the table it sets behind its picture, as bars
 * where that is one number for each name, and as it stands where it has a few rows. Anything longer is the numbers its
 * words use, and then the ones it lists first, each with what the form says it is.
 */
function ofItsOwn(f: Form, g: Graph, title: string): Chart {
  const { heads, rows } = f.table(g), label = (t: string | undefined) => !!t?.trim() && t.length <= L.labelChars;
  const names = rows.map((q) => cap(q[0] ?? "")), named = names.every(label) && new Set(names).size === names.length;
  if (named && heads.every(label) && rows.every((q) => q.length === heads.length)) {
    const read1 = rows.map((q) => read(q[1] ?? "")), [one] = read1, marked = rows.flatMap((q, i) => (g.r.strongs?.includes(q[0]!) ? [i] : []));
    if (heads.length === 2 && rows.length >= L.bar.rows.min && rows.length <= L.bar.rows.max && read1.every((v) => v && !v.large && v.unit === one!.unit))
      return { kind: "bar", title, xTitle: cap(heads[0]!), yTitle: cap(heads[1]!), ...(one!.unit ? { unit: one!.unit } : {}), ...(marked.length === 1 ? { highlight: marked[0] } : {}), rows: rows.map((_, i) => ({ label: names[i]!, value: read1[i]!.value })) };
    if (heads.length >= L.table.columns.min && heads.length <= L.table.columns.max && rows.length >= L.table.rows.min && rows.length <= L.table.rows.max && rows.flat().every((t) => t.length <= L.labelChars))
      return { kind: "table", title, ...(marked.length === 1 ? { highlight: marked[0] } : {}), columns: heads.map(cap), rows: rows.map((q, i) => q.map((t, k) => (k ? t : names[i]!))) };
  }
  const tiles: { value: number; label: string; unit?: string }[] = [], all = f.facts(g), used = [...`${g.r.title} ${g.r.note ?? ""}`.matchAll(/\\{([FS]\\d+)\\}/g)].map((m) => m[1]);
  const add = (value: number, u: string | undefined, tries: string[]) => {
    const t = fits(tries.filter((s) => !tiles.some((o) => o.label === cap(s))));
    if (t && tiles.length < L.numbers.tiles.max && Number.isFinite(value)) tiles.push({ value, label: t, ...(u && !LARGE.test(u) ? { unit: u } : {}) });
  };
  const fact = (v: Vouched) => {
    const large = LARGE.test(v.unit ?? "") ? `, ${v.unit}` : "", parts = v.says.split(/, /);
    add(Number(v.value.toFixed(Math.min(v.dp, 8))), v.unit, [v.says, ...parts.map((_, k) => parts.slice(0, parts.length - 1 - k).join(", ")).filter(Boolean)].map((t) => t + large));
  };
  for (const id of used) {
    const v = all.find((q) => q.key === g.r.facts.find((p) => p.id === id)?.key), s = g.r.stated.find((q) => q.id === id);
    if (v) fact(v);
    else if (s) add(s.value, s.unit ?? read(s.text)?.unit, [s.name ?? "", "From the write-up", "Also from the write-up"]);
  }
  for (const v of all) if (tiles.length < L.numbers.tiles.min + 1) fact(v);
  if (tiles.length < L.numbers.tiles.min) add(g.n, undefined, [`${cap(g.r.names.rows ?? plural(g.r.names.row ?? "row", g.n))} measured`, "Rows measured"]);
  while (tiles.length < L.numbers.tiles.min) add(tiles.length, undefined, [tiles.length ? "Numbers shown" : "Numbers found"]);
  return { kind: "numbers", title, tiles };
}
"""),
("  if (!g.r.small) return false;","  if (!g.r.small && !formOf(g.r.form)) return false;"),
])
sub("lib/graph-check.ts",[
('import { layout } from "@/components/graphs/draw";','import { layout, speak } from "@/components/graphs/draw";\nimport { figure } from "@/components/graphs/draw/figure";'),
('import { PLOT_LIMITS, PlotDataSchema, RecipeSchema','import { formOf } from "./graphs/forms";\nimport { PLOT_LIMITS, PlotDataSchema, RecipeSchema'),
('    const used = kept && bare.form !== "few" ? onlyUsed(bare, kept) : undefined;','    const own = formOf(bare.form);\n    // Each column of a form that is a module of its own is a part it reads by name, whether or not the recipe says so.\n    const used = kept && bare.form !== "few" ? (own ? kept : onlyUsed(bare, kept)) : undefined;'),
("    if (/=\"[^\"]*(?:NaN|Infinity)/.test(layout(graph, 320).svg)) return no(\"The graph can't be drawn.\");","    if (/=\"[^\"]*(?:NaN|Infinity)/.test(layout(graph, 320).svg)) return no(\"The graph can't be drawn.\");\n    // A form draws a wide page by other rules than a narrow one, and its words are its own: all of it is tried before it is kept.\n    if (own && /NaN|Infinity|undefined|\\[object/.test(figure(graph, [680], { id: \"c\" }).html + speak(graph))) return no(\"The graph can't be drawn.\");"),
])
