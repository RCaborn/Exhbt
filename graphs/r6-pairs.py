R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
pairs=[
('''  "pairs": two numbers in one unit for each thing: before and after, one version and the next, two groups.
''','''  "pairs": two numbers in one unit for each thing: before and after, one version and the next, two groups. If the source lists every person or thing that was measured both ways, give each its own row, not the two averages.
'''),
('No questions, no labels.','No questions, no labels, no colon.'),
]
for p in ('plan.ts','rules.txt'):
    s=open(R+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,a[:60]); s=s.replace(a,b)
    open(R+p,'w',encoding='utf-8').write(s)
