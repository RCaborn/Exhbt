"""The judges' last word on each project, from a run's journal: python3 -I verdicts.py <run id> <out.json> [wrong|small mend|…]"""
import json,sys,collections
run,out=sys.argv[1:3]; want=sys.argv[3:] 
j=f'/root/.claude/projects/-home-user-Exhbt/8f68944d-9b6a-5167-8a40-0d82c10fe3df/subagents/workflows/{run}/journal.jsonl'
last={}
for l in open(j,encoding='utf-8'):
    r=json.loads(l)
    if r.get('type')!='result' or not isinstance(r.get('result'),dict): continue
    for g in r['result'].get('graphs',[]):
        was=last.get(g['id']); last[g['id']]={**g,**({'was':was['verdict'],'wasFaults':was['faults']} if was else {})}
json.dump(last,open(out,'w'),ensure_ascii=False,indent=1)
print(collections.Counter(g['verdict'] for g in last.values()),'main finding shown:',sum(g['mainFinding'] for g in last.values()),'numbers right:',sum(g['numbersRight'] for g in last.values()))
for k in sorted(last):
    g=last[k]
    if want and g['verdict'] not in want: continue
    print(f"\n## {k} {g['verdict'].upper()} | main finding {'yes' if g['mainFinding'] else 'NO'} | numbers {'right' if g['numbersRight'] else 'WRONG'}")
    for f in g['faults']: print('-',f)
    if g['best']: print('BEST:',g['best'])
