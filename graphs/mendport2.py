P='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/port5.mjs'
p=open(P,encoding='utf-8').read()
a='''  // Names nothing reads.
  "draw/parts.ts"'''; assert p.count(a)==1
p=p.replace(a,'''  "every.ts": [["const use = (f: F)", "const keepFact = (f: F)", "must"], [/(?<![\\w.])use\\(/g, "keepFact(", "must"]],
  // Names nothing reads.
  "draw/parts.ts"'''); open(P,'w',encoding='utf-8').write(p)
