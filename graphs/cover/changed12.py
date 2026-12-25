import os,sys,difflib
C='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/'
J=C+'f12/each/out-joined/'
def base(k):
    for d in ('f10/asks/','f10/asks35/','k1/'):
        p=C+d+k+'.prompt.txt'
        if os.path.exists(p): return p
sysdiff=0; ch=[]
for f in sorted(os.listdir(J)):
    k=f[:3]; b=base(k)
    if not b: print(k,'no base'); continue
    x=open(b,encoding='utf8').read(); y=open(J+f,encoding='utf8').read()
    xs,xu=x.split('===== USER =====',1); ys,yu=y.split('===== USER =====',1)
    if xs!=ys: sysdiff+=1
    if xu!=yu:
        d=[l for l in difflib.unified_diff(xu.split('\n'),yu.split('\n'),lineterm='',n=0) if l[:1] in '+-' and l[:3] not in ('+++','---')]
        ch.append(k); print(k,len(d)); [print('    ',l[:230]) for l in d[:int(sys.argv[1]) if len(sys.argv)>1 else 6]]
print('system part differs in',sysdiff); print(len(ch),','.join(ch))
