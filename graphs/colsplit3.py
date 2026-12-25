import re
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
rd=lambda p:open(G+p,encoding='utf8').read()
def wr(p,s): open(G+p,'w',encoding='utf8').write(s)
# one hour of a day
t=rd('times.ts'); i=t.index('/** The hour of the day a cell or a name gives:'); j=t.index('/** "06:00", "6 to 7 am", "Before 9:00"'); body=t[i:j]
t=t[:i]+t[j:]; a='import { clocked, type Clock } from "./written";\n'; assert t.count(a)==1
t=t.replace(a,'import { hourOf } from "./hour";\n'+a); wr('times.ts',t)
wr('hour.ts','import { squash } from "./num";\n\n'+body.rstrip()+'\n')
for p in ['runs.ts','splits.ts']:
    s=rd(p); m=re.search(r'import \{ hourOf, ([^}]*) \} from "\./times";\n',s); assert m,p
    s=s.replace(m.group(0),'import { hourOf } from "./hour";\nimport { '+m.group(1)+' } from "./times";\n'); wr(p,s)
s=rd('forms/clock-read.ts'); a='import { hourOf } from "../times";\n'; assert s.count(a)==1; wr('forms/clock-read.ts',s.replace(a,'import { hourOf } from "../hour";\n'))
# whose row it is
g=rd('gone.ts'); i=g.index('/** A column that says whose row it is, in any subject that measures people. */'); j=g.index("/** Headings that hold a person's name or code as often as"); body=g[i:j]; g=g[:i]+g[j:]
print('PERSON used in gone', len(re.findall(r'\bPERSON\b',g)), 'THINGS', len(re.findall(r'\bTHINGS\b',g)))
a='import { wordNumber } from "./written";\n'; assert g.count(a)==1; g=g.replace(a,a+'import { PERSON, personLike } from "./person.ts";\n'.replace('.ts"','"')); 
b='import { has, type Col, type Table } from "./table";\n'; assert g.count(b)==1; g=g.replace(b,'import { has } from "./col";\nimport type { Col, Table } from "./table";\n'); wr('gone.ts',g)
wr('person.ts',body.rstrip()+'\n')
s=rd('forms/people-read.ts'); a='import { personLike } from "../gone";\n'; assert s.count(a)==1; wr('forms/people-read.ts',s.replace(a,'import { personLike } from "../person";\n'))
c=rd('centre.ts'); assert c.count(b)==1; wr('centre.ts',c.replace(b,'import { has } from "./col";\nimport type { Col, Table } from "./table";\n'))
