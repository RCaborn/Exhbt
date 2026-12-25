import re
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def solve(f, new):
    s=open(R+f,encoding='utf8').read(); m=re.search(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>> round9-h\n',s,re.S); assert m and s.count('<<<<<<<')==1,f
    s=s[:m.start()]+new(m.group(1),m.group(2))+s[m.end():]; open(R+f,'w',encoding='utf8').write(s); print(f,'done')
def lst(a,b):
    # ours holds pyramid and orbit, theirs prices, classes, band and evens after volcano
    assert 'volcano, placed' in a; return a.replace('volcano, placed','volcano, prices, classes, band, evens, placed')
solve('forms/all.ts',lst)
solve('forms/one.ts',lambda a,b:b+a)
def rec(a,b):
    assert '"volcano", "quarters", "pyramid", "orbit"' in a; return a.replace('"volcano", "quarters", "pyramid", "orbit"','"volcano", "prices", "classes", "band", "evens", "quarters", "pyramid", "orbit"')
solve('recipe.ts',rec)
