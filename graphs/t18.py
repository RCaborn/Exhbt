E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs,root=E):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:200])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
s=open(E+'slots.ts',encoding='utf-8').read()
print(s.count('year('), [l[:200] for l in s.split('\n') if 'year(' in l][:4])
sub('slots.ts',[
 (''', year = (d: number) => new Date(d * 864e5).getUTCFullYear();
/** From one date to another, in years as people count them, or in whole months, weeks or days. */
export const between = (a: number, b: number, step: number): number => (step > 300 ? year(b) - year(a) : Math.round((b - a) / step));
''',''';
''',1),
 ('import { book, normaliseUnit, squash } from "./num";','import { between, book, normaliseUnit, squash } from "./num";',1),
])
sub('num.ts',[('''export const MINUS = "\\u2212";
''','''export const MINUS = "\\u2212";
const yearOf = (d: number) => new Date(d * 864e5).getUTCFullYear();
/** From one date to another, in years as people count them, or in whole months, weeks or days: `step` is how many days one has. */
export const between = (a: number, b: number, step: number): number => (step > 300 ? yearOf(b) - yearOf(a) : Math.round((b - a) / step));
''',1)])
sub('recount.ts',[
 ('import { between } from "./slots";','import { between } from "./num";',1),
 ('''const [a, b] = (f.parts ?? []).map((id) => cells.find((q) => q.id === id)), sum = f.kind === "count" && !f.where && !f.parts && f.cols.length === 1 ? col(f.cols[0]) : undefined,''',
  '''const [a, b] = (f.parts ?? []).map((id) => cells.find((q) => q.id === id)), total = f.kind === "count" && !f.where && !f.parts ? totalOf(data, f.cols) : null,''',1),
 (''' : sum?.v ? sum.v.reduce<number>((n, v) => n + (v ?? 0), 0) / 10 ** (sum.dp ?? 0) : null;''',''' : total;''',1),
 ('''export function recounted(g: Checked): Checked {''','''/** What everybody in a column comes to: "104 animals taken in". With a group beside it, what each group comes to where they all come to the same: "84 people asked" of a line of answers. */
export function totalOf(data: PlotData, [name, by]: string[]): number | null {
  const c = data.cols.find((q) => q.name === name), g = by === undefined ? undefined : data.cols.find((q) => q.name === by); if (!c?.v || c.levels || c.type === "date" || by !== undefined && !g?.levels) return null;
  const each = new Map<number | null, number>(); c.v.forEach((v, i) => { const k = g ? g.v![i]! : 0; each.set(k, (each.get(k) ?? 0) + (v ?? 0)); }); const all = [...new Set(each.values())];
  return all.length === 1 ? all[0]! / 10 ** (c.dp ?? 0) : null;
}
export function recounted(g: Checked): Checked {''',1),
 ('import type { Fact } from "./recipe";','import type { Fact, PlotData } from "./recipe";',1),
])
