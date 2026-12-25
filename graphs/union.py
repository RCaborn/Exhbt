# Settle clashes where each side only adds: keep both sides, ours first. python3 -I union.py <file> [which clashes, from 1; all]
import re,sys
f=sys.argv[1]; which=set(map(int,sys.argv[2].split(','))) if len(sys.argv)>2 else None; s=open(f,encoding='utf-8').read(); n=0
def both(m):
    global n; n+=1
    return m[0] if which and n not in which else m[1]+m[2]
s=re.sub(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',both,s,flags=re.S); open(f,'w',encoding='utf-8').write(s); print(f,n,'clashes; left',s.count('<<<<<<<'))
