W='/home/user/Exhbt/.claude/worktrees/graphsix/'
import glob
def sub(p,pairs):
    s=open(p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
sub(glob.glob(W+'docs/decisions/0050-*.md')[0],[
 ('''because nothing else says which row is which.
''','''because nothing else says which row is which.
- **A small table keeps every value and name** on Large and Full, the finding's among them, since a gap would fall on the row that matters most. Its rows close up to the tile's height before its words get smaller. Other graphs leave the finding to the tile's heading.
''',1)])
sub(W+'components/portfolio/tiles/tile-graph.ts',[
 ('''so its words come out 12 to 17 pixels on every one of them. */''','''so its words come out 12 to 17 pixels on every one of them, and a long table's 10 at the least. */''',1),
 ('''to be brought down to it: the smallest words are then 9.5 pixels. */''','''to be brought down to it. */''',1),
])
