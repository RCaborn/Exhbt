import re
P='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/'
s=open(P+'wf-plans.js').read(); a="return Object.fromEntries(all.filter(Boolean).flatMap((r) => r.plans.map((p) => [(/\\d{2,3}/.exec(String(p.id)) || [String(p.id)])[0], p.plan])))"
assert s.count(a)==1
s=s.replace(a,"// Counts only: the answers are read from the run's journal by journal.py, so nobody sees a sealed project's answer in passing.\nconst n = {}; let total = 0; all.filter(Boolean).forEach((r) => r.plans.forEach((p) => { total++; n[p.plan.kind] = (n[p.plan.kind] || 0) + 1 }))\nreturn { asked: ids.length, answered: total, kinds: n }")
open(P+'wf-plans2.js','w').write(s)
s=open(P+'wf-judges.js').read(); a="return { first, last }"; assert s.count(a)==1
s=s.replace(a,"// Counts only, for the same reason. The verdicts are in the journal.\nconst tell = (o) => { const n = {}; Object.values(o).forEach((g) => { n[g.verdict] = (n[g.verdict] || 0) + 1 }); return n }\nreturn { judged: Object.keys(last).length, first: tell(first), last: tell(last), lookedAtTwice: right.length }")
open(P+'wf-judges2.js','w').write(s)
for f in ('wf-plans2.js','wf-judges2.js'):
    t=open(P+f).read().replace('export const meta','const meta'); open(P+'check-'+f,'w').write('async function f(args,agent,parallel,phase,log){\n'+t+'\n}')
