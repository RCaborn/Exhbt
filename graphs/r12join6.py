import re
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('engine6/test/where.ts',('''export const DRAW = join(HERE, "../draw");''','''export const DRAW = join(HERE, "../draw");
/** Reports as PDFs, each with the tables it holds beside it. */
export const PDFS = join(HERE, "pdf");'''))
s=open(G+'engine6/test/pdf-tables.mts',encoding='utf8').read()
print(s[:1100])
