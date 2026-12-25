# layers.py <index.html…>: for each figure's first drawing, how many marks each layer holds, by form.
import re,sys,collections
rows=[]
import json,os,glob
FORM={}
for f in sys.argv[1:]:
    d=os.path.dirname(f)
    for q in glob.glob(d+'/*.txt'):
        b=os.path.basename(q)[:-4]
        if not b.isdigit(): continue
        m=re.search(r"Shown first: (?:\w+, )?(\w+)",open(q,encoding="utf-8",errors="replace").read())
        if m: FORM[b]=m.group(1)
for f in sys.argv[1:]:
    t=open(f,encoding='utf-8').read()
    for m in re.finditer(r'<figure[^>]*class="gx-figure[^"]*"[^>]*>.*?</figure>',t,re.S):
        h=m.group(0); head=h[:600]
        nn=(re.search(r'id="laptop(\d+)-(?:deep|plain)"',head) or [None,''])[1]
        if not nn: continue
        form=FORM.get(nn,'?')
        svg=re.search(r'<svg class="gx".*?</svg>',h,re.S)
        if not svg: continue
        s=svg.group(0); n={}
        parts=re.split(r'<g data-layer="(ground|marks|groups|guides|finding)">',s)
        for i in range(1,len(parts),2):
            body=parts[i+1]; n[parts[i]]=len(re.findall(r'<(?:path|line|circle|rect|text|use|polyline|polygon)\b',body))
        rows.append((form,tuple(n.get(k,0) for k in('ground','marks','groups','guides','finding')), 'gx-till-groups' in s, 'gx-till-finding' in s))
by=collections.defaultdict(list)
for r in rows: by[r[0]].append(r)
print('form n | ground marks groups guides finding (median) | has till-groups, till-finding')
for k,v in sorted(by.items()):
    med=[sorted(x[1][i] for x in v)[len(v)//2] for i in range(5)]
    none=[sum(1 for x in v if x[1][i]==0) for i in range(5)]
    print(f'{k:9} {len(v):3} | '+' '.join(f'{m:4}' for m in med)+' | empty in: '+' '.join(f'{a}' for a in none)+f' | {sum(x[2] for x in v)} {sum(x[3] for x in v)}')
