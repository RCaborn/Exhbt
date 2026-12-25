G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'; W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/parts.ts',[
 ('''/** With no words, how far one group's circles stand under the last, in steps from circle to circle: the tile writes a name there. */
const UNDER = 1.25;
''','''/** With no words, how much room is left over each group's circles, where the tile writes its name: in steps from circle to circle, and never less than a line of type. */
const UNDER = 1.25, NAMED = 20;
''',1),
 ('''    const size1 = (k: number) => Math.min(w / spanOf(k), h / (rows.reduce((n, c) => n + Math.ceil(c.b / k), 0) + UNDER * rows.length)), best''','''    const size1 = (k: number) => { const n = rows.reduce((a, c) => a + Math.ceil(c.b / k), 0); return Math.min(w / spanOf(k), h / (n + UNDER * rows.length), (h - NAMED * rows.length) / n); }, best''',1),
 ('''Math.max(14, step * UNDER));''','''Math.max(NAMED, step * UNDER));''',1),
])
