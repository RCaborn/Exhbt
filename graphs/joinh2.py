import subprocess,re
R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
show=lambda k,f: subprocess.run(['git','-C',R,'show',f':{k}:{f}'],capture_output=True,check=True).stdout.decode()
f='forms/curve/line.ts'; o,t=show(2,f),show(3,f)
i=o.index("/** A thing's own number, 1, 2, 3 down the page"); j=o.index('\n',o.index('const goes = '))+1; block=o[i:j]
after=o[j:o.index('\n',j)+1]; print('after our block:',after[:120]); assert t.count(after)==1; t=t.replace(after,block+after)
def sub(a,b):
    global t
    print(t.count(a),'of',a[:60]); assert t.count(a)==1; t=t.replace(a,b)
sub('const cs = measures(t); if (cs.length < 2 || kept(t).length < 8) return null;','const cs = measures(t).filter((c) => !serial(t, c)); if (cs.length < 2 || kept(t).length < 8) return null;')
sub('if (x !== y && x !== split?.col','if (x !== y && !goes(x, y) && x !== split?.col')
sub('return c !== split?.col && (ALONG','return c !== split?.col && !cs.some((d) => goes(c, d)) && (ALONG')
open(R+f,'w',encoding='utf8').write(t)
f='forms/scale.ts'; t=show(3,f); k=t.index('said1'); print('\nTHEIRS scale:',t[k-420:k+520])
