G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/grid.ts',
('''numbers(t).filter((c) => c !== x.c && c !== y.c && !TOTAL.test(c.name) && !c.unit''','''numbers(t).filter((c) => c !== x.c && c !== y.c && !SUMMED.test(c.name) && !c.unit'''),
('''    v = numbers(t).filter((c) => !TOTAL.test(c.name));
  // Asker''','''    v = numbers(t).filter((c) => !SUMMED.test(c.name));
  // Asker'''),
('''const AGREES = /''','''/** Where each pair has one line, "Count" and "n" are what stands in the cell. Only a sum or an average of a whole row isn't. */
const SUMMED = /^(?:grand |sub ?|row |column )?(?:totals?|sum|overall|all|mean|average|avg|median)\\b/i;
const AGREES = /'''))
