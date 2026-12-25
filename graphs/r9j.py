R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
sub('forms/kit.ts','''loose.push(q.text); return [];
    }), said =''','''{ loose.push(q.text); done.push([q.at, q.end]); } return [];
    }), said =''')
sub('forms/kit.ts','''if (f && f.n > 0) return [{ ...q, f: f.v }];''','''if (f && f.n > 0) { done.push([q.at, q.end]); return [{ ...q, f: f.v }]; }''')
sub('forms/kit.ts','''    const parts = portions(words).flatMap((q) => {''','''    const done: [number, number][] = [], parts = portions(words).flatMap((q) => {''')
sub('forms/kit.ts','''    for (const w of written(words)) {
      said(w.at);''','''    for (const w of written(words)) {
      if (done.some(([a, b]) => w.at >= a && w.at < b)) continue; said(w.at);''')
