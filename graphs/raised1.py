G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
import re
p=open(G+'pdf-tables.ts',encoding='utf8').read()
a=p.index('const HIGH: Record<string, string> = {'); b=p.index('/** The elements whose isotopes are written')
high=p[a:b]
r0=p.index('const RING = /'); r1=p.index('/** Small raised and lowered pieces join the word they stand by')
ring=p[r0:r1]
p=p[:a]+p[b:r0]+p[r1:]
print('uses left in pdf-tables: HIGH',len(re.findall(r'\bHIGH\b',p)),'RING',len(re.findall(r'\bRING\b',p)),'raised',len(re.findall(r'\braised\(',p)))
names=['raised']+(['RING'] if re.search(r'\bRING\b',p) else [])+(['HIGH'] if re.search(r'\bHIGH\b',p) else [])
p=p.replace('import { squash } from "./num";\n','import { squash } from "./num";\nimport { %s } from "./raised";\n'%', '.join(sorted(names)),1)
open(G+'pdf-tables.ts','w',encoding='utf8').write(p)
if 'RING' in names: ring=ring.replace('const RING','export const RING')
if 'HIGH' in names: high=high.replace('const HIGH','export const HIGH')
open(G+'raised.ts','w',encoding='utf8').write('/** What a small raised figure says beside its word: the power of "cm\\u00b3", the star of "0.05*". Used on the pages of a PDF and on the tables of a Word file. */\n'.encode().decode('unicode_escape').encode('utf8').decode('utf8') + high+ring)
s=open(G+'read.ts',encoding='utf8').read()
m=re.search(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>> [0-9a-f]+\n',s,re.S)
s=s[:m.start()]+'import { drawnIn } from "./pdf-drawn";\nimport { raised } from "./raised";\n'+s[m.end():]
x='''  const grids = htmlGrids(html),
    whole = htmlTables(html),
    { rest, captions } = outOfText('''
assert s.count(x)==1
s=s.replace(x,'''  const grids = htmlGrids(html),
    whole = htmlTables(html),
    // Loaded with the first Word file or PDF that is read, and not with a page that only draws.
    { outOfText, numberOf } = await import("./pdf-tables"),
    { rest, captions } = outOfText(''')
y='''    { OPS } = await getResolvedPDFJS(),
    got = await readPages('''
assert s.count(y)==1
s=s.replace(y,'''    { OPS } = await getResolvedPDFJS(),
    { readPages } = await import("./pdf-tables"),
    got = await readPages(''')
open(G+'read.ts','w',encoding='utf8').write(s)
