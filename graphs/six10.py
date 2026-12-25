G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
p=G+'every.ts'; s=open(p,encoding='utf-8').read()
a='r.minis = []; if (a.holds && q.t.rowName === a.row) r.holds = a.holds; else delete r.holds;'
assert s.count(a)==1
b='''r.minis = [];
  // "12 months in 12 readings" says one thing twice: where a picture has a mark for each thing, its marks are the things.
  const alone = !!a.holds && Number(/^\\d[\\d,]*/.exec(a.holds)?.[0].replace(/,/g, "")) === data.rows; if (alone && q.t.rowName === a.row) r.names.row = a.thing;
  if (a.holds && !alone && q.t.rowName === a.row) r.holds = a.holds; else delete r.holds;'''
s=s.replace(a,b); open(p,'w',encoding='utf-8').write(s)
