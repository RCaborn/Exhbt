R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:140]); wr(f,s.replace(a,b))
NEW={'pyramid':'Two groups back to back down the same steps: ages, grades, bands of pay.','orbit':'Two measures that move together through a run: which way it goes round, where it settles, where runs part.'}
for id,what in NEW.items(): wr(f'forms/{id}.ts',f'import {{ stub }} from "./stub";\n\n/** {what} */\nexport const {id} = stub("{id}");\n')
sub('recipe.ts','"volcano", "quarters"] as const;','"volcano", "quarters", "pyramid", "orbit"] as const;')
s=rd('forms/all.ts'); i=s.index('import { hold }'); s=s[:i]+'import { orbit } from "./orbit";\nimport { pyramid } from "./pyramid";\n'+s[i:]
a='[ranges, stay, spans, agree, thirds, path, clock,'; assert s.count(a)==1; s=s.replace(a,'[ranges, stay, spans, pyramid, agree, thirds, path, orbit, clock,'); wr('forms/all.ts',s)
sub('forms/one.ts','  path: async () => (await import("./path")).path,\n','  orbit: async () => (await import("./orbit")).orbit,\n  path: async () => (await import("./path")).path,\n')
sub('forms/one.ts','  quarters: async () =>','  pyramid: async () => (await import("./pyramid")).pyramid,\n  quarters: async () =>')
