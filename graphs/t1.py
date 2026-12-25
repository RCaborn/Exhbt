import sys
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:150])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/strips.ts',[
 ('import { BIG, cap, EDGE, fitRows, flank, fronted, held, lighter, noteLine, under, upright } from "./kit";','import { BIG, cap, EDGE, fitRows, flag, flank, fronted, held, lighter, noteLine, under, upright } from "./kit";',1),
 # what a tile leaves to its heading
 ('''  const r = g.r, dated = r.form === "dated", tail = r.form === "tail",''','''  // A tile gives the height as well as the width. Its heading says what was found, so here only the marks, the names and the scale are drawn, and they share the height between them.
  const tile = s.words && !!s.tall && r.form !== "dated", says = s.words && !tile;
  const r = g.r, dated = r.form === "dated", tail = r.form === "tail",''',1),
])
