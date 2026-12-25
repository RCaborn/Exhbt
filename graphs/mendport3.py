p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/port5.mjs'
s=open(p,encoding='utf-8').read()
a='  "round5-times": "lengths of time, times of day, dates and bands",\n'
assert s.count(a)==1
s=s.replace(a,a+'  "round5-runs": "the whole run is drawn where two of its points were copied, and nothing is drawn by luck",\n  "round5-splits": "every reading either side of a line somebody named, and no line nobody did",\n')
b='const SLOW = { hostile: 180_000,'
assert s.count(b)==1
s=s.replace(b,'const SLOW = { "round5-runs": 180_000, "round5-splits": 180_000, hostile: 180_000,')
open(p,'w',encoding='utf-8').write(s)
