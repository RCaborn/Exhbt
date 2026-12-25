E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/'
def sub(f,pairs):
    s=open(E+f,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(f,a[:80],s.count(a)); s=s.replace(a,b)
    open(E+f,'w',encoding='utf-8').write(s)
sub('drawn/laid-over.ts',[('} else if (s.path?.length! > 1) {','} else if ((s.path?.length ?? 0) > 1) {',1)])
sub('drawn/words.ts',[('  let { str, y, x0, fs } = best.l;','  const { x0, fs } = best.l;\n  let { str, y } = best.l;',1)])
s=open(E+'forms/grid.ts',encoding='utf-8').read()
a='''    to = cs.find((c) => c !== from && (AFTER.test(plainWord(c.name)) || /^second\\b/i.test(plainWord(c.name)))),
    v = numbers(t).filter((c) => !SUMMED.test(c.name));'''
assert s.count(a)==1
s=s.replace(a,'''    to = cs.find((c) => c !== from && (AFTER.test(plainWord(c.name)) || /^second\\b/i.test(plainWord(c.name))));
  const v = numbers(t).filter((c) => !SUMMED.test(c.name));'''); open(E+'forms/grid.ts','w',encoding='utf-8').write(s)
sub('picture/ask.ts',[('  const a = structuredClone(raw) as Record<string, any>,','  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- an answer in any shape at all: every field is put right by name below\n  const a = structuredClone(raw) as Record<string, any>,',1),
 ('    list = (v: unknown): any[] => (Array.isArray(v) ? v : []),','    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the same, for its lists\n    list = (v: unknown): any[] => (Array.isArray(v) ? v : []),',1)])
s=open(E+'drawn/signs.ts',encoding='utf-8').read()
i=s.index('—1000,49'); q0=s.rfind('"',0,i); q1=s.index('"',i); lit=s[q0:q1+1]; print(lit[:140])
s=s[:q0]+'`'+lit[1:-1].replace('—','${String.fromCharCode(0x2014)}')+'`'+s[q1+1:]
print(s.count('—')); open(E+'drawn/signs.ts','w',encoding='utf-8').write(s)
s=open(E+'luck-shared.ts',encoding='utf-8').read(); print(s.count('(?! (?:')); s=s.replace('(?! (?:','(?!\\\\s(?:'); open(E+'luck-shared.ts','w',encoding='utf-8').write(s)
