import re
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'; s=open(G+'r8/lm-forms_curve_line.ts',encoding='utf8').read()
def put(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:150]); s=s.replace(a,b)
put('; /** Its line joins the middle reading at each place, because the write-up does. */ mid?: boolean; /** Its line goes by the middle reading of each place, as the write-up does, and not by the average. */ mid?: boolean','; /** Its line joins the middle reading at each place, because the write-up does. */ mid?: boolean')
put(', ...(set(g, "mid", false) ? { mid: true } : {}), ...(set<string>(g, "mid", "") === "median" ? { mid: true } : {})',', ...(set(g, "mid", false) ? { mid: true } : {})')
put('const middle = (v: readonly number[]): number => { const q = [...v].sort((a, b) => a - b), k = q.length >> 1; return q.length % 2 ? q[k]! : (q[k - 1]! + q[k]!) / 2; };\n','')
put('return p && !(cue.axis === "x" && ["max", "min"].includes(cue.kind) && atEdge(q, p.x)) &&','return p && !(cue.axis === "x" && ["max", "min"].includes(cue.kind) && !o.title.includes(w.text) && atEdge(q, p.x)) &&')
i=s.index('      // The first reading and the last are where the readings start and stop, and no peak or trough.\n'); j=s.index('\n',s.index('\n',i)+1)+1; print('out:',s[i:j][:330]); s=s[:i]+s[j:]
i=s.index('  // Of several curves, a reading along the way says something only against another'); j=s.index('\n',i)+1; assert s[j:].startswith('  if (C.length > 1) {'); s=s[:j]+s[j:].replace('  if (C.length > 1) {','  if (C.length > 1 && !both.length) {',1)
i=s.index('<<CLASH1>>'); j=s.index('\n',i)+1; s=s[:i]+s[j:]
put('mid = area || wide.length ? "" : middleSaid(X, whole, who, m); if (mid) base.mid = mid; const own =','mid = again && (centreSaid(t, colOf(t, o.parts.y)!, [x, colOf(t, o.parts.name)], m.said, m.sentences) ?? middleSaid(X, whole, who, m)) === "median"; if (mid) base.mid = true; const own =')
put(', ...(again && centreSaid(t, colOf(t, o.parts.y)!, [x, colOf(t, o.parts.name)], m.said, m.sentences) === "median" ? { mid: true } : {})','')
put('g0 = probe(base), pins = [...own, ...(byHand ? []','g0 = probe(base), pins = o.set?.runs && runs ? cutPins(runs) : [...own, ...(byHand ? []')
a=s.index(', joins = C.some((c) => through(c).length < c.rows.length * 0.6)'); b=s.index('; const one1 = set<string>(g, "dots", "")',a); print('joins a:',s[a:b]); s=s[:a]+s[b:]
# ours: "; const joins = ..." comes before; put it where it reads
print([m.group(0)[:200] for m in re.finditer(r'; const joins = .{160}',s)])
i=s.index('  count(g, brief) {'); print(s[i:i+1900])
open(G+'engine5r8/forms/curve/line.ts','w',encoding='utf8').write(s); print('written',len(s), 'clash' in s.lower())
