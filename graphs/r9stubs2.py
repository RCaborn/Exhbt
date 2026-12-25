R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
f=R+'forms/one.ts'; s=open(f).read(); a='Record<string, () => Promise<Form>> = { cases:'; assert s.count(a)==1
NEW=['agree','boxes','build','clock','control','events','field','path','placed','quarters','ranked','thirds','volcano']
s=s.replace(a,'Record<string, () => Promise<Form>> = {\n  '+',\n  '.join(f'{i}: async () => (await import("./{i}")).{i}' for i in NEW)+',\n  cases:'); open(f,'w').write(s)
