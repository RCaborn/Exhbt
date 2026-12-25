p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/test/round12.mts'; s=open(p,encoding='utf8').read()
def put(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:120]); s=s.replace(a,b)
put('(v) => 88 + 3.7 * v, 16), k = slopeOf(P)','(v) => 88 + 3.9 * v, 16), k = slopeOf(P), rOf = (() => { const mx = mean(P.map((q) => q[0])), my = mean(P.map((q) => q[1])); return P.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / Math.sqrt(P.reduce((a, q) => a + (q[0] - mx) ** 2, 0) * P.reduce((a, q) => a + (q[1] - my) ** 2, 0)); })()')
put('The slope of the fitted line was ${s}.\\n`, fits','The slope of the fitted line was ${s}, with r = ${rOf.toFixed(2)}.\\n`, fits')
put('(v) => 0.02 * v - 12, [900, 1180], 2.4, (k) =>','(v) => 0.0196 * v - 12, [900, 1180], 2.4, (k) =>')
put('The slope of the fitted line was ${k}% per degree, and hotter firing shrank them more.','The slope of the fitted line was ${(Number(k) * 100).toFixed(2)}% for every 100 degrees, and hotter firing shrank them more.')
put('return [name, rows, what(slopeOf(P).toFixed(2))]; };','return [name, rows, what(slopeOf(P).toFixed(name === "kiln.csv" ? 4 : 2))]; };')
open(p,'w',encoding='utf8').write(s)
