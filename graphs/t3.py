p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/draw/rows.ts'; s=open(p,encoding='utf-8').read()
old='up = side ? Math.max(pitch / 2, tall / 2 + 5, big / 2 + 2, high)'; new='up = side ? Math.max(pitch / 2, tall / 2 + clear(names[i]!.length), big / 2 + (big > tag * LEAD ? 2 : Math.min(2, clear(1))), high)'
print(s.count(old)); assert s.count(old)==1; s=s.replace(old,new); open(p,'w',encoding='utf-8').write(s)
