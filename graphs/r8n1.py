D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def one(p,old,new):
    s=open(D+p,encoding='utf8').read(); assert s.count(old)==1,(p,s.count(old),old[:80]); open(D+p,'w',encoding='utf8').write(s.replace(old,new))
one('forms/kit.ts','''y = q.y ?? q.data.cols.filter((c) => c.type === "number").slice(0, 1).map((c) => c.name), misses: string[] = [];
''','''y = q.y ?? q.data.cols.filter((c) => c.type === "number").slice(0, 1).map((c) => c.name), misses: string[] = [];
  const notes = [...new Set([...q.t.notes.filter((n) => /\\bleft out\\b/.test(n)) /* rows the file's own reader dropped, by the write-up's word */, ...(q.notes ?? [])])].slice(0, 8);
''')
one('forms/kit.ts','misses, ...(q.notes?.length ? { notes: q.notes } : {}) };','misses, ...(notes.length ? { notes } : {}) };')
one('test/left-far.mts','is("25:90 is no time", parseDay("02/03/2026 25:90")?.grain === "day");','is("25:90 is no time, so the cell is no date", !parseDay("02/03/2026 25:90"));')
