import json,sys,collections
M='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/meaning'
rows=[]
for line in open(sys.argv[1]):
    o=json.loads(line)
    if o.get('type')=='result':
        r=o.get('result'); r=json.loads(r) if isinstance(r,str) else r
        rows+=r['graphs']
T={}
for l in 'bcde':
    for n,k,t in json.load(open(f'{M}/titles-{l}.json')): T.setdefault(l+n.split('-')[0] if not n.startswith(l) else n.split('-')[0],t)
json.dump(rows,open(f'{M}/strangers-1.json','w'),indent=1,ensure_ascii=False)
c=collections.Counter(r['clear'] for r in rows); print(len(rows),dict(c))
for r in sorted(rows,key=lambda r:(r['clear']!='It tells me nothing',r['clear']!='I can only guess',r['id'])):
    if r['clear']!='I can see what was found': print(f"\n{r['id']} [{r['clear']}] TITLE: {T.get(r['id'],'?')}\n  SAW: {r['saw']}\n  PUZZLED: {r['puzzled'][:420]}")
