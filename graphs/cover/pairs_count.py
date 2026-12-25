# Read only: which test projects came out as two dots joined by a line, and what the two dots stand for.
import re,json
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/round5/'
ans={'a':'fair/answers-6.json','b':'../engine5/test/haiku48.json','c':'sealed/answers-9.json','d':'sealed/answers-13.json'}
ids={}; pair={}
for s in 'abcd':
    for l in open(f'{R}r12t1-{s}/table.txt'):
        m=re.match(r'\s*(\d+) \| (.*)',l)
        if not m: continue
        ids.setdefault(m[1],set()).add(s)
        if 'pair' in l: pair.setdefault(m[1],[]).append(s)
print(len(ids),'projects in all;',len(pair),'drawn this way')
D={s:json.load(open(R+f)) for s,f in ans.items()}
for k in sorted(pair):
    v=D[pair[k][-1]].get(k); v=v[-1] if isinstance(v,list) and v else v
    v=v if isinstance(v,dict) else {}
    print(k,''.join(pair[k]),v.get('across'),'|',v.get('rowIs'),'|',(v.get('measure') or '')[:60])
