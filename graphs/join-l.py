import re,io
D="/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/"
def solve(f,rules):
    s=io.open(D+f,encoding="utf8").read(); parts=re.split(r'(<<<<<<< [^\n]*\n.*?>>>>>>> [^\n]*\n)',s,flags=re.S); hs=[i for i,x in enumerate(parts) if x.startswith("<<<<<<<")]; assert len(hs)==len(rules),(f,len(hs))
    for i,r in zip(hs,rules):
        a,b=re.match(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',parts[i],re.S).groups(); parts[i]=r(a,b)
    io.open(D+f,"w",encoding="utf8").write("".join(parts))
def once(s,a,b): assert s.count(a)==1,(s.count(a),a); return s.replace(a,b)
solve("draw/lines.ts",[
  lambda a,b: once(b,'"lost 13%" is a line','"lost 9%" is a line'),
  lambda a,b: once(a,'(strong1(q) ? "strong" as const','(strong1(q) && !(given && leads.length) ? "strong" as const'),
])
solve("draw/scene.ts",[
  lambda a,b: once(a,"brief, date, dateShow","brief, date, dated, dateShow"),
  lambda a,b: b.split("\n")[0]+"\n"+a.split("\n")[1]+"\n",
])
