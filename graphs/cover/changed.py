"""changed.py <folder of questions before> <folder now> [lines to show]: whose question differs, and how"""
import os,sys,difflib
a,b=sys.argv[1:3]; n=int(sys.argv[3]) if len(sys.argv)>3 else 6
sysdiff=0; ch=[]; new=[]
for f in sorted(os.listdir(b)):
    if not f.endswith('.prompt.txt'): continue
    k=f.split('.')[0]; p=os.path.join(a,f)
    if not os.path.exists(p): new.append(k); continue
    x=open(p,encoding='utf8').read(); y=open(os.path.join(b,f),encoding='utf8').read()
    xs,xu=x.split('===== USER =====',1); ys,yu=y.split('===== USER =====',1)
    if xs!=ys: sysdiff+=1
    if xu!=yu:
        d=[l for l in difflib.unified_diff(xu.split('\n'),yu.split('\n'),lineterm='',n=0) if l[:1] in '+-' and l[:3] not in ('+++','---')]
        ch.append(k); print(k,len(d)); [print('    ',l[:230]) for l in d[:n]]
print('the rules differ in',sysdiff); print('changed',len(ch),','.join(ch)); print('new',len(new),','.join(new))
