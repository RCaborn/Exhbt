E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/rows.ts',[
 ('top: number; foot: number; limits: number[] };','top: number; foot: number; limits: number[]; /** Half the width of a mark. */ rad: number };',1),
 ('top: head, foot: y, limits: o.limits.map((v) => x(v)) };','top: head, foot: y, limits: o.limits.map((v) => x(v)), rad };',1),
 ('const { x, mid } = F, rad = R(s), zero','const { x, mid, rad } = F, zero',1),
 ('const { x, mid } = F, rad = R(s) * 0.94, P','const { x, mid } = F, rad = F.rad * 0.94, P',1),
])
