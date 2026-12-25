# journal.py <run id> <out.json> [first.json]: a run's answers by project number, from its journal, into a file. Prints only counts. With first.json the file holds [first, second].
import sys,json,glob
P='/root/.claude/projects/-home-user-Exhbt/8f68944d-9b6a-5167-8a40-0d82c10fe3df/subagents/workflows/'
run,out=sys.argv[1:3]; got={}
for l in open(P+run+'/journal.jsonl'):
    e=json.loads(l)
    if e.get('type')!='result': continue
    r=e.get('result'); r=json.loads(r) if isinstance(r,str) and r.lstrip().startswith('{') else r
    for p in (r or {}).get('plans',[]) if isinstance(r,dict) else []: got[str(p['id'])]=p['plan']
if len(sys.argv)>3:
    first=json.load(open(sys.argv[3])); got={k:([first[k],got[k]] if k in got else first[k]) for k in first}
json.dump(got,open(out,'w')); kinds={}
for v in got.values():
    q=v[-1] if isinstance(v,list) else v; k=q['kind']; kinds[k]=kinds.get(k,0)+1
print(len(got),'answers',kinds)
