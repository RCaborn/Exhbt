"""How Haiku's eye agrees with the judges: python3 -I eye-read.py <run id> [-v]"""
import json,sys,collections
run=sys.argv[1]; key=json.load(open('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/eye-key.json'))
got={}
for l in open(f'/root/.claude/projects/-home-user-Exhbt/8f68944d-9b6a-5167-8a40-0d82c10fe3df/subagents/workflows/{run}/journal.jsonl',encoding='utf-8'):
    r=json.loads(l)
    if r.get('type')=='result' and isinstance(r.get('result'),dict):
        for g in r['result'].get('graphs',[]): got[g['id']]=g
t=collections.Counter()
for e,g in got.items(): t[(key[e]['verdict'],g['keep'],g['shows'])]+=1
bad=[e for e in got if key[e]['verdict']=='wrong']; ok=[e for e in got if key[e]['verdict']!='wrong']
def rate(f): return f"{sum(f(got[e]) for e in bad)} of {len(bad)} wrong ones caught, {sum(f(got[e]) for e in ok)} of {len(ok)} others refused"
print(len(got),'answered'); print('not keep      ',rate(lambda g: not g['keep'])); print("shows = no    ",rate(lambda g: g['shows']=='no')); print("shows != yes  ",rate(lambda g: g['shows']!='yes')); print("untrue any    ",rate(lambda g: bool(g['untrue']))); print("no or untrue  ",rate(lambda g: g['shows']=='no' or bool(g['untrue'])))
nm=[e for e in got if not key[e]['mainFinding']]; print('not the main finding by the judges:',len(nm),'| Haiku said no:',sum(got[e]['shows']=='no' for e in nm),'partly:',sum(got[e]['shows']=='partly' for e in nm),'yes:',sum(got[e]['shows']=='yes' for e in nm))
if '-v' in sys.argv:
    for e in sorted(got,key=lambda e:(key[e]['verdict'],key[e]['id'])):
        g=got[e]; print(key[e]['id'],key[e]['verdict'],'| keep' if g['keep'] else '| REFUSE',g['shows'],'|',g['why'][:120],'| untrue:',[u[:90] for u in g['untrue']][:2])
