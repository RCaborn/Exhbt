import re,io
p="/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/recount.ts"
s=io.open(p,encoding="utf8").read()
parts=re.split(r'(<<<<<<< HEAD\n.*?>>>>>>> [^\n]*\n)',s,flags=re.S)
hs=[i for i,x in enumerate(parts) if x.startswith("<<<<<<<")]
assert len(hs)==2
parts[hs[0]]='import { date, number, sized, unit as withUnit } from "./draw/text";\nimport type { Fact, PlotData } from "./recipe";\nimport { between } from "./num";\n'
h=parts[hs[1]]; a,b=re.match(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>>',h,re.S).groups()
print("OURS  ",a); print("THEIRS",b)
x="text = c.unit && !t.includes(c.unit) ?"; assert a.count(x)==1
parts[hs[1]]=a.replace(x,"text = c.unit && !(c.say?.[i] && sized(c.unit)) && !t.includes(c.unit) ?")
io.open(p,"w",encoding="utf8").write("".join(parts))
