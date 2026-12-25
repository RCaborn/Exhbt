G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
def sub(p,pairs):
    s=open(G+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(G+p,'w',encoding='utf-8').write(s)
sub('undrawn.ts',[
 ('export function rowsSaid(s: Apart, m: Material, /** Every group\'s count is one the write-up gives. */ counted = false): Rows {','export function rowsSaid(s: Apart, m: Material, /** Every group\'s count is one the write-up gives. */ counted = false, /** A row holds a part and its whole, 11 of 118, which are one reading and not two. */ shared = false): Rows {'),
 ('const all = readings(s), used = rows.size','const used = rows.size, all = shared ? used : readings(s)') if 'const all = readings(s), used = rows.size' in open(G+'undrawn.ts',encoding='utf-8').read() else ('const all = readings(s),','const all = shared ? rows.size : readings(s),'),
])
sub('every.ts',[('...rowsSaid(s, material, !!behind.cut) };','...rowsSaid(s, material, !!behind.cut, copied.kind === "shares") };')])
