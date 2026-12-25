import re
D='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def split(s):
    a=s.index('<<<<<<< HEAD\n'); m=s.index('=======\n',a); b=s.index('>>>>>>> ',m); e=s.index('\n',b)+1
    return s[:a], s[a+len('<<<<<<< HEAD\n'):m], s[m+len('=======\n'):b], s[e:]
def one(s,old,new):
    assert s.count(old)==1,(s.count(old),old[:80]); return s.replace(old,new)
# forms/kit.ts
p=D+'forms/kit.ts'; s=open(p,encoding='utf8').read(); pre,ours,theirs,post=split(s)
ours_after=re.search(r' const after = .*?continue;(?= if \(of !== undefined)',ours).group(0)
t=one(theirs,'// "Week 26" names a place in the picture,','// "Week 26" and "55 and over" name a place in the picture,')
t=one(t,' const step = spelt ? 1 : stepOf(typed, w.v), hold =',ours_after+' const step = spelt ? 1 : stepOf(typed, w.v), hold =')
s=pre+t+post; assert '<<<<<<<' not in s; open(p,'w',encoding='utf8').write(s)
# table.ts
p=D+'table.ts'; s=open(p,encoding='utf8').read(); pre,ours,theirs,post=split(s)
t=one(theirs,'cols.push(col);\n','cols.push(col); at.push(c);\n')
sums=re.search(r', \.\.\.\(sums\.length \? .*?: \{\}\) \};',ours).group(0)
t=one(t,', confirm: raw.confirm, more: raw.more };',', confirm: raw.confirm, more: raw.more'+sums)
s=pre+t+post; assert '<<<<<<<' not in s; open(p,'w',encoding='utf8').write(s)
