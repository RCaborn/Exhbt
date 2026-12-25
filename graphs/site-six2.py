W='/home/user/Exhbt/.claude/worktrees/graphport/'
p=W+'lib/graph-words.ts'; s=open(p,encoding='utf-8').read()
for i,l in enumerate(s.split('\n'),1):
    if '"gap"' in l or 'r.gap' in l: print(i,l[:220])
s=s.replace('"only" | "gap" | "guide"','"only" | "guide"'); assert s.count('  ["gap", r.gap ?? ""],\n')==1; s=s.replace('  ["gap", r.gap ?? ""],\n','')
open(p,'w',encoding='utf-8').write(s)
for i,l in enumerate(s.split('\n'),1):
    if '"gap"' in l or '.gap' in l: print('left',i,l[:220])
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/test/r14-h-kit.ts'
s=open(E,encoding='utf-8').read(); a='export { drawn, end, is, keeps, material, read, seen };'; assert s.count(a)==1
s=s.replace(a,'export { drawn, keeps, material, read, seen };'); open(E,'w',encoding='utf-8').write(s); print('\n'.join(s.split('\n')[:9]))
