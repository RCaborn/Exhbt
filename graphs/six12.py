G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'; W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/rows.ts',[
 ('air = n <= 8 ? 15 : n <= 14 ? 12 : 9;','air = n <= 8 ? 15 : n <= 14 ? 12 : 9, /* A tile gives a height, and its rows may stand as close as lines of type. */ clear = s.tall ? 1 : 5;',1),
 ('tall / 2 + 5, big / 2 + 2','tall / 2 + clear, big / 2 + 2',2),
])
sub(W,'components/portfolio/tiles/tile-graph.ts',[
 ('''  // Others are as tall as their rows whatever they are given. A short one is drawn narrower and a tall one wider, so that fitted to the tile it fills it, with its words near their own size.
''','''  // A long table's rows close up as far as their words let them, on a drawing a little larger than the tile where that isn't enough.
  if (room.h !== null)
    for (const k of [1.12, 1.25, 1.4, 1.55, 1.7]) {
      l = layout(g, Math.round(w * k), { look, height: Math.round(h * k), id });
      if (reachOf(l) > h * k * 1.01 || reachOf(l) < h * k * 0.72) continue;
      high = Math.round(h * k);
      return { ...ends(l), tall: high };
    }
  // Others are as tall as their rows whatever they are given. A short one is drawn narrower and a tall one wider, so that fitted to the tile it fills it, with its words near their own size.
''',1),
])
