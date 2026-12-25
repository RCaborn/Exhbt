import re,io
D="/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/"
def solve(f,rules):
    s=io.open(D+f,encoding="utf8").read(); parts=re.split(r'(<<<<<<< [^\n]*\n.*?>>>>>>> [^\n]*\n)',s,flags=re.S); hs=[i for i,x in enumerate(parts) if x.startswith("<<<<<<<")]; assert len(hs)==len(rules),(f,len(hs))
    for i,r in zip(hs,rules):
        a,b=re.match(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',parts[i],re.S).groups(); parts[i]=r(a,b)
    io.open(D+f,"w",encoding="utf8").write("".join(parts))
def once(s,a,b): assert s.count(a)==1,(s.count(a),a); return s.replace(a,b)
solve("draw/index.ts",[lambda a,b: once(b,"import { asYears,","import { cell, asYears,")])
solve("draw/scene.ts",[lambda a,b: once(a,"lineIs, number, plural","lineIs, number, own, plural")])
def g5(a,b):
    ours=re.search(r', 0, f\) \?\? \(\(\) => \{.*?\}\)\(\)',a).group(0)
    x="f.tested, 0)"; print(b.count(x), ours[:120])
    return once(b,x,"f.tested"+ours)
solve("graph5.ts",[g5])
