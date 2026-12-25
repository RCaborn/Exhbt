import re
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'; W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/parts.ts',[
 ('''  // With no words the circles have the whole tile: the number to a line that brings them out largest, and of those the ones that leave no line half full.
  const fullest = (w: number, h: number) => {
    const size1 = (k: number) => Math.min(w / spanOf(k), h / (rows.reduce((n, c) => n + Math.ceil(c.b / k), 0) + rows.length)), all = [5, 10, 15, 20, 25, 30, 40, 50, most].filter((k) => k <= most), even = all.filter((k) => rows.every((c) => c.b % k === 0));
    return (even.length > 1 ? even : all).reduce((a, k) => (size1(k) >= size1(a) ? k : a));
  };
''','''  // With no words the circles have the whole tile. Each group stands on one line where that leaves its circles large enough, and else in lines of the length that brings them out largest, with no one or two on a line of their own.
  const fullest = (w: number, h: number) => {
    const size1 = (k: number) => Math.min(w / spanOf(k), h / (rows.reduce((n, c) => n + Math.ceil(c.b / k), 0) + UNDER * rows.length)), best = [5, 10, 15, 20, 25, 30, 40, 50].filter((k) => k < most && rows.every((c) => c.b <= k || c.b % k === 0 || c.b % k > 2)).reduce((a, k) => (size1(k) > size1(a) ? k : a), most);
    return size1(most) >= 0.6 * size1(best) ? most : best;
  };
''',1),
 ('Math.max(14, step * 0.9));','Math.max(14, step * UNDER));',1),
 ('/** A small whole drawn one by one:','''/** With no words, how far one group's circles stand under the last, in steps from circle to circle: the tile writes a name there. */
const UNDER = 1.25;
/** A small whole drawn one by one:''',1),
])
p=W+'components/portfolio/tiles/tile-graph.ts'; s=open(p,encoding='utf-8').read()
i=s.index('/**\n * People drawn as circles, a row to each group:'); j=s.index('/** The size of the names in a Medium tile, in pixels. */')
s=s[:i]+'''/**
 * People drawn as circles, a row to each group: which row is which can't be told by looking, so a Medium tile keeps that
 * graph's row names, over the rows, where every other graph's shape says enough without words. The circles come out as
 * large as the tile lets them, and the names are the same size in every tile. Null for any other graph.
 */
function people({ svg, hits }: Laid, { recipe: r }: Checked, wide: number, high: number): string | null {
  const circle = r.form === "shares" && /class="gx-open"[^>]* r="([\\d.]+)"/.exec(svg);
  if (!circle) return null;
  const radius = Number(circle[1]) + 0.8;
  const [left, right, top, foot] = [Math.min(...hits.x) - radius, Math.max(...hits.x) + radius, Math.min(...hits.y) - radius, Math.max(...hits.y) + radius];
  // Pixels to one of the drawing's own units.
  const px = Math.min((wide * 0.92) / (right - left), (high * 0.9 - NAME_ROOM) / (foot - top), 44 / (2 * radius));
  const box = [left - (wide * 0.04) / px, (top + foot - (high + NAME_ROOM) / px) / 2, wide / px, high / px].map((n) => n.toFixed(1)).join(" ");
  const names = new Map<string, number>();
  hits.y.forEach((y, i) => {
    const group = hits.read(i).rows[0]!.text;
    if (!names.has(group)) names.set(group, y - radius - 7 / px);
  });
  const words = [...names].map(([text, y]) => `<text class="gx-t gx-b" x="${left.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(NAME / px).toFixed(1)}">${esc(text)}</text>`);
  return bare(svg, "xMidYMid meet").replace(/viewBox="[^"]*"/, `viewBox="${box}"`).replace(/<\\/svg>$/, `${words.join("")}</svg>`);
}

'''+s[j:]
s=s.replace('''const NAME = 13;
''','''const NAME = 13;
const NAME_ROOM = 20;
''')
a='svg: seen(named(closer(l, w, h), l, all, w / k, h / k), w / k, h / k,'
assert s.count(a)==1
s=s.replace(a,'svg: seen(people(l, all, w / k, h / k) ?? closer(l, w, h), w / k, h / k,')
open(p,'w',encoding='utf-8').write(s)
