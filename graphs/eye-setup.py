import json,os,shutil,random,glob
N='/tmp/claude-0/s/707838359436/scratchpad/night'; C=N+'/graphs/cover'; E=N+'/graphs/eye'
os.makedirs(E,exist_ok=True)
items=[]
f8=json.load(open(C+'/f8/verdicts.json'))['last']; s8=json.load(open(C+'/f8/shown.json')); a8=json.load(open(C+'/f8/a3.json'))
f15=json.load(open(C+'/f15/verdicts.json')); s15=json.load(open(C+'/f15/judge-args.json'))['shown']; a15=json.load(open(C+'/f15/a2.json'))
def last(a): return a[-1] if isinstance(a,list) else a
for (v,s,a,pics,samples) in ((f8,s8,a8,C+'/f8/final',N+'/fresh8/samples'),(f15,s15,a15,C+'/f15/w3',N+'/unseen/samples')):
    for k,p in s.items():
        if not p: continue
        png=f'{pics}/{p}.png'; rep=glob.glob(f'{samples}/{k}-*/report.md')
        assert os.path.exists(png) and rep,(k,png,rep)
        items.append({'id':k,'verdict':v[k]['verdict'],'mainFinding':v[k]['mainFinding'],'numbersRight':v[k]['numbersRight'],'png':png,'report':rep[0],'finding':last(a[k]).get('finding') or last(a[k]).get('title')})
random.Random(7).shuffle(items)
key={}
for i,q in enumerate(items):
    e=f'e{i+1:02d}'; d=f'{E}/{e}'; os.makedirs(d,exist_ok=True)
    shutil.copy(q['png'],d+'/graph.png'); shutil.copy(q['report'],d+'/report.md'); open(d+'/finding.txt','w').write(q['finding'])
    key[e]={k:q[k] for k in ('id','verdict','mainFinding','numbersRight')}
json.dump(key,open(N+'/graphs/eye-key.json','w'),indent=1)
import collections; print(len(items),collections.Counter(q['verdict'] for q in items))
