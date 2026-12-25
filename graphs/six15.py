G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(G,'draw/parts.ts',[
 ('per = Math.min(most, perOf(avail)), roomy =','per = Math.min(most, s.words || !s.tall ? perOf(avail) : fullest(avail, s.tall)), roomy =',1),
 ('''  // A handful of people in two or three rows is the whole finding, so on a wide page each one is drawn larger.
''','''  // With no words the circles have the whole tile: the number to a line that brings them out largest, and of those the ones that leave no line half full.
  const fullest = (w: number, h: number) => {
    const size1 = (k: number) => Math.min(w / spanOf(k), h / (rows.reduce((n, c) => n + Math.ceil(c.b / k), 0) + rows.length)), all = [5, 10, 15, 20, 25, 30, 40, 50, most].filter((k) => k <= most), even = all.filter((k) => rows.every((c) => c.b % k === 0));
    return (even.length > 1 ? even : all).reduce((a, k) => (size1(k) >= size1(a) ? k : a));
  };
  // A handful of people in two or three rows is the whole finding, so on a wide page each one is drawn larger.
''',1),
])
