G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'; W='/home/user/Exhbt/.claude/worktrees/graphsix/'; S='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/six/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/parts.ts',[
 ('    y += high + (phone ? 12 : 14);\n','    y += high + (s.words ? (phone ? 12 : 14) : Math.max(14, step * 0.9));\n',1),
])
sub(W,'components/portfolio/tiles/tile-graph.ts',[
 ('svg: seen(named(closer(l, w, h), l, all), w / k, h / k,','svg: seen(named(closer(l, w, h), l, all, w / k, h / k), w / k, h / k,',1),
 ('''  // People drawn as circles fill their rows at any size, and their rows' names would only grow.
''','''  // People drawn as circles fill their rows at any size.
''',1),
 (''' * graph's row names, over the rows, where every other graph's shape says enough without words.
 */
function named(svg: string, l: Laid, { recipe: r }: Checked): string {''',''' * graph's row names, over the rows, where every other graph's shape says enough without words. They are the same size in
 * every tile, however large its circles come out.
 */
function named(svg: string, l: Laid, { recipe: r }: Checked, wide: number, high: number): string {''',1),
 ('''  const radius = Number(circle[1]);
  const left = Math.min(...l.hits.x) - radius;
''','''  const [width, height] = /viewBox="\\S+ \\S+ ([\\d.]+) ([\\d.]+)"/.exec(svg)!.slice(1).map(Number) as [number, number];
  const px = 1 / Math.min(wide / width, high / height);
  const radius = Number(circle[1]);
  const left = Math.min(...l.hits.x) - radius;
''',1),
 ('''words.set(group, y - radius - 8);''','''words.set(group, y - radius - 7 * px);''',1),
 ('''y="${y.toFixed(1)}" font-size="13">''','''y="${y.toFixed(1)}" font-size="${(NAME * px).toFixed(1)}">''',1),
 ('''/** The least a Medium tile's mark measures,''','''/** The size of the names in a Medium tile, in pixels. */
const NAME = 13;
/** The least a Medium tile's mark measures,''',1),
])
p=S+'dump.mts'; s=open(p,encoding='utf-8').read()
s=s.replace('if (A[nn] === undefined || !want.includes(nn) || docs[`g${nn}`]) continue;','if (A[nn] === undefined || (ids !== "all" && !want.includes(nn)) || docs[`g${nn}`]) continue;'); open(p,'w',encoding='utf-8').write(s)
p=S+'tile.mts'; s=open(p,encoding='utf-8').read()
s=s.replace('readFileSync("/tmp/claude-0/s/707838359436/scratchpad/night/graphs/six/pages.json", "utf8")','readFileSync(process.env.PAGES ?? "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/six/pages.json", "utf8")')
s=s.replace('if (ids !== "all" && !ids.split(",").includes(nn)) continue;','if (ids !== "all" && !ids.split(",").includes(nn)) continue; if (process.env.FORM && e.doc.sections[0].recipe?.form !== process.env.FORM) continue;')
open(p,'w',encoding='utf-8').write(s)
