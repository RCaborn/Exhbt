W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(W,'components/portfolio/tiles/tile-graph.ts',[
 ('''      if (!l.said.some((t) => NAMELESS.test(t))) return drawn;
      // A line across it that found no room for its name is a line nobody can read: a step or two larger, most find it.
''','''      if (!l.said.some((t) => NAMELESS.test(t)) && !CUT.test(l.svg)) return drawn;
      // A line nobody can name, or a name cut short, for want of a little room: a step or two larger, most find it.
''',1),
 ('''/** The most of that for the sake of a line's name, and what the engine says of a line whose name it left out. */
const NAMING = 1.35, NAMELESS = /\\(the (?:upright line|line across)\\)$/;
''','''/** The most of that for the sake of a name, what the engine says of a line whose name it left out, and a name it cut short. */
const NAMING = 1.35, NAMELESS = /\\(the (?:upright line|line across)\\)$/, CUT = /…<\\/text>/;
''',1),
])
