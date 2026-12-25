R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
pairs=[
(''' subject, verb, result, such as "Only the lidded mug kept tea hot for an hour". If something was changed''',
 ''' subject, verb, result, such as "Only the lidded mug kept tea hot for an hour". Name what was counted or measured, so that nobody has to guess what went up: "More bikes passed the brake check", not "Brakes rose from 12 to 31". Say what a word of the trade means instead of using it: "pages that opened in a second", not "good LCP". If something was changed'''),
('''no change where it says there was none. If a rise or fall didn't last, say so.''',
 '''no change where it says there was none. If it says the result could be chance, so does the title: "Beans grew taller under red light, maybe by chance". If a rise or fall didn't last, say so.'''),
('''- tested: at most 12 words on how it was tested, from the write-up: how many were measured, compared with what. Count only what is in rows. One plain phrase, no list.''',
 '''- tested: at most 12 words on how much was measured, from the write-up, as you would say it aloud: "40 sailings in winter and 38 in summer". Count only what is in rows. One plain phrase, no list.'''),
('''such as "Oat milk" for a 2 in the file or for "Recipe B".''',
 '''such as "Oat milk" for a 2 in the file or for "Recipe B", and "March, before the lids" for "Round 1".'''),
]
for p in ('plan.ts','rules.txt'):
    s=open(R+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:70]); s=s.replace(a,b)
    open(R+p,'w',encoding='utf-8').write(s)
p='look5.ts'; s=open(R+p,encoding='utf-8').read()
a='''what was changed, what a number stands for, who took part and how it was tested needn't be in the graph.'''
b='''what was changed, what a number stands for, who took part, how it was tested, and a doubt such as "maybe by chance", needn't be in the graph.'''
assert s.count(a)==1; open(R+p,'w',encoding='utf-8').write(s.replace(a,b))
