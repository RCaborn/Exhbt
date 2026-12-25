R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
a='''- note: what a reader can't see for themselves at one point: why it stands out or what happened there, from the write-up, in at most 8 plain words, such as "the night the lid was left off". Its number is printed already, so don't repeat it. Then the name of the row it is on; and for lines or pairs the place in across. Empty strings if there is nothing to add.'''
b='''- note: text: what a reader can't see for themselves at one point: why it stands out or what happened there, from the write-up, in at most 8 plain words, such as "the night the lid was left off". Its number, its row and its place are printed already, so repeat none of them. on: the name of the row it is on. at: for lines or pairs, the place in across. Empty strings if there is nothing to add.'''
for p in ('plan.ts','rules.txt'):
    s=open(R+p,encoding='utf-8').read(); assert s.count(a)==1,p
    open(R+p,'w',encoding='utf-8').write(s.replace(a,b))
