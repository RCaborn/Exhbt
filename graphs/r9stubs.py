import json,re
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:140]); wr(f,s.replace(a,b))
NEW={
 'clock':'Directions, and anything that comes round again: which way a valley faces, the hour of a day, the month of a year.',
 'build':'From one total to another by the steps between, what moves a result most, and where two totals cross.',
 'thirds':'Three parts that make a whole, each case a dot in a triangle.',
 'quarters':'Named things placed on two scales, on a field divided where the scales are.',
 'field':'A value read at places on a floor, a plan or a plate, or along two scales at once.',
 'path':'Named things with arrows between them, a number on each arrow.',
 'agree':'Two ways of measuring the same thing: how far apart they are, and whether that grows.',
 'placed':'Cases placed by two worked-out numbers, so that like stands by like.',
 'ranked':'Many things in order of how many each has, and how few of them make up most.',
 'events':'Dated events along a line that is true to scale.',
 'control':'Readings from a process in the order they came, against the limits it keeps to.',
 'boxes':'Spreads known only by a few numbers each: the least, the quarters, the most.',
 'volcano':'Thousands of tests at once, and the few that pass both limits.',
}
for id,what in NEW.items():
    wr(f'forms/{id}.ts',f'import {{ stub }} from "./stub";\n\n/** {what} */\nexport const {id} = stub("{id}");\n')
s=rd('recipe.ts'); a='"tree", "path", "cases", "piles", "panels"] as const;'; assert s.count(a)==1
s=s.replace(a,'"tree", "path", "cases", "piles", "panels", "agree", "placed", "ranked", "events", "control", "boxes", "volcano", "quarters"] as const;')
s=re.sub(r'found through forms/index\.ts, which says which five of them have no module yet\.','found through forms/index.ts.',s); wr('recipe.ts',s)
s=rd('forms/index.ts'); s=s.replace('const UNMADE = ["clock", "build", "thirds", "field", "path"];','const UNMADE: readonly string[] = [];'); wr('forms/index.ts',s)
s=rd('forms/all.ts')
imps=''.join(f'import {{ {i} }} from "./{i}";\n' for i in sorted(['cases','curve','grid','net','places','panels','piles','ranges','scale','sift','spans','stay','tree',*NEW]))
i=s.index('import { hold }'); s=imps+s[i:]
s=re.sub(r'export const LIST: readonly Form\[\] = \[[^\]]*\];','export const LIST: readonly Form[] = [ranges, stay, spans, agree, thirds, path, clock, build, control, boxes, volcano, placed, events, ranked, grid, scale, curve, places, sift, net, tree, field, quarters, cases, piles, panels];',s); wr('forms/all.ts',s)
s=rd('forms/one.ts'); more=', '.join(f'{i}: async () => (await import("./{i}")).{i}' for i in NEW)
s=re.sub(r'(const WAYS: [^=]*= \{ )',lambda m:m.group(1)+more+', ',s,1); wr('forms/one.ts',s)
A='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/h3/'
a=json.load(open(A+'a.json'))
for k in ['221','222','223','225','226','229','230','232','233','235']: print(k,a[k]['kind'],'|',a[k]['title'],'|',a[k]['finding'][:200],'|',a[k]['tested'],'|',a[k]['strong'])
