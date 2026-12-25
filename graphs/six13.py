G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'; W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/rows.ts',[
 (', /* A tile gives a height, and its rows may stand as close as lines of type. */ clear = s.tall ? 1 : 5;','; /** What a row keeps clear over and under its name. In a tile, which gives a height, rows may stand as close as lines of type, and a name on two lines a little apart from the next. */\n  const clear = (k: number) => (s.tall ? (k > 1 ? 2 : -0.5) : 5);',1),
 ('tall / 2 + clear, big / 2 + 2','tall / 2 + clear(names[i]!.length), big / 2 + 2',2),
 ('const tall = Math.max(pitch, names[i]!.length * tag * LEAD + 3); mid[i]','const tall = Math.max(pitch, names[i]!.length * tag * LEAD + (!s.tall ? 3 : names[i]!.length > 1 ? 2 : -1)); mid[i]',1),
])
p=W+'components/portfolio/tiles/tile-graph.ts'; s=open(p,encoding='utf-8').read()
i=s.index('  let high = h;\n  let l = layout(g, w, { look, height: h, id });'); j=s.index('  // Others are as tall as their rows whatever they are given.')
s=s[:i]+'''  let high = h;
  // A long table's rows close up as far as their words let them. Where that isn't enough it is drawn a little larger than the tile and brought down to it.
  for (const k of room.h === null ? [1] : CLOSER) {
    high = Math.round(h * k);
    // A graph with a part that never gets shorter, such as a strip of dots under its curves, runs past the height it was given: it is given less.
    let tall = high;
    let l = layout(g, Math.round(w * k), { look, height: tall, id });
    for (let go = 0; go < 5 && reachOf(l) > high * 1.01 && tall > high * 0.4; go++) {
      tall = Math.round(tall - (reachOf(l) - high) * 1.3 - 2);
      l = layout(g, Math.round(w * k), { look, height: tall, id });
    }
    const reach = reachOf(l);
    if (reach <= high * 1.01 && reach >= high * (room.h === null ? 0.5 : 0.72)) return { ...ends(l), tall };
    // Too short for the tile at its own size, it won't fill it any better drawn larger.
    if (reach < high) break;
  }
'''+s[j:]
a='''  for (const k of room.h === null ? [1] : WIDTHS) {
    l = layout(g, Math.round(w * k), { look, id });
    if (l.height <= l.width * (h / w)) break;
  }
'''
assert s.count(a)==1
s=s.replace(a,'''  let l = layout(g, Math.round(w * (room.h === null ? 1 : WIDTHS[0]!)), { look, id });
  for (const k of room.h === null ? [] : WIDTHS.slice(1)) {
    if (l.height <= l.width * (h / w)) break;
    l = layout(g, Math.round(w * k), { look, id });
  }
''')
a='''const WIDTHS = [0.62, 0.7, 0.8, 0.9, 1, 1.12, 1.25, 1.4];
'''
assert s.count(a)==1
s=s.replace(a,a+'''/** How much larger than the tile a drawing may be made, at the most, to be brought down to it: the smallest words are then 9.5 pixels. */
const CLOSER = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8];
''')
open(p,'w',encoding='utf-8').write(s)
