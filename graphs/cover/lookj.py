# lookj.py <run id> <out.json>: the second look's answers by project, from the run's journal, into a file. Prints only counts.
import sys,json,re
P='/root/.claude/projects/-home-user-Exhbt/8f68944d-9b6a-5167-8a40-0d82c10fe3df/subagents/workflows/'; d={}
for l in open(P+sys.argv[1]+'/journal.jsonl'):
    e=json.loads(l)
    if e.get('type')!='result': continue
    r=e['result']; r=json.loads(r) if isinstance(r,str) else r
    for a in r.get('answers',[]): d[re.search(r'\d{2,3}',a['file']).group()]={'lines':a['lines']}
json.dump(d,open(sys.argv[2],'w'),ensure_ascii=False); print(len(d),'sheets')
