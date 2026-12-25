G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/grid.ts',
('''  for (const k of keysIn(g)) {
    const [what, a, b] = k.split(/[:|]/),
      i = q.R.indexOf(a ?? ""),
      j = q.C.indexOf(b ?? "");
    if (/^(?:share|n|v|of)$/.test(what!)) cell(i, j);
''','''  // "A 4 was read as a 1": where the names are digits, the 1 is a name and no count of one somewhere else.
  const digits = same(g) && q.R.every((n) => /^\\d+$/.test(n)) ? said(q.R, t).map((r) => r.k) : null;
  for (const k of keysIn(g)) {
    const [what, a, b] = k.split(/[:|]/),
      i = q.R.indexOf(a ?? ""),
      j = q.C.indexOf(b ?? "");
    if (/^(?:share|n|v|of)$/.test(what!)) {
      if (!digits || (digits.includes(i) && digits.includes(j))) cell(i, j);
    }
'''),
('''    each = K === "count" ? (S.shape === "pair" || S.shape === "clock" ? mine || "" : (theirs ?? "")) : "",
''','''    each = K === "count" ? (S.shape === "pair" || S.shape === "clock" || (S.shape === "long" && one) ? mine || "" : (theirs ?? "")) : "",
'''))
import json
j='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/who/a.json'; A=json.load(open(j)); A['604'].update(rowIs='digit',rowsAre='digits',tested=''); A['606'].update(rowIs='face',rowsAre='faces'); json.dump(A,open(j,'w'))
