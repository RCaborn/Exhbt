import re,glob
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/'
p=E+'forms/family/standings.ts'; s=open(p,encoding='utf-8').read()
a='    for (const o of ords) mine.includes(o) ? yes++ : no++;'; assert s.count(a)==1
s=s.replace(a,'    for (const o of ords)\n      if (mine.includes(o)) yes++;\n      else no++;')
a='      if (who.i >= 0) w.Y[who.k]!.includes(Number(h[1])) ? yes++ : no++;'; assert s.count(a)==1
s=s.replace(a,'      if (who.i < 0) continue;\n      if (w.Y[who.k]!.includes(Number(h[1]))) yes++;\n      else no++;')
open(p,'w',encoding='utf-8').write(s)
i=s.index('if (who.i < 0) continue;'); print(s[i-500:i+140])
for f in sorted(glob.glob(E+'test/r14-h-*.mts')):
    s=open(f,encoding='utf-8').read()
    m=re.search(r'import \{([^}]*)\} from "\./r14-h-kit";',s); assert m,f
    names=[n.strip() for n in m.group(1).split(',') if n.strip()]
    own=[n for n in names if n in('is','end')]; rest=[n for n in names if n not in('is','end')]
    s=s.replace(m.group(0),f'import {{ {", ".join(rest)} }} from "./r14-h-kit";\nimport {{ {", ".join(sorted(own))} }} from "./ok";')
    open(f,'w',encoding='utf-8').write(s); print(f.split('/')[-1],own,len(rest))
