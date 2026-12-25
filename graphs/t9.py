E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/strips.ts',[
 ('''const counted = q.is.length <= FEW, near = counted ? q.is.filter((i) => Math.abs(at(i)[0] - px) < bold + 3) : []; if (''','''const lies = counted ? q.is.filter((i) => Math.abs(at(i)[0] - px) < bold + 3) : []; if (''',1),
 ('near.filter((i) => hot(i) === on).map(at)','lies.filter((i) => hot(i) === on).map(at)',1),
 ('''  const spots: Box[] = [], over1:''','''  const counted = !opened && Math.max(...sets.map((q) => q.is.length)) <= FEW, spots: Box[] = [], over1:''',1),
])
sub('draw/marks.ts',[('export const FEW = 12;','export const FEW = 14;',1)])
