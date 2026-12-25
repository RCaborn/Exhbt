# wordmerge2.py <repo> <file> [--write]: as wordmerge.py, but first gives base and theirs the renaming that ours already has: plainName(x.name) -> wordsFor(x).
import subprocess,re,sys,os,tempfile
repo,f=sys.argv[1],sys.argv[2]
tok=re.compile(r'[A-Za-z0-9_$]+|\n|[^\S\n]+|[^\sA-Za-z0-9_$]')
def side(k): return subprocess.run(['git','-C',repo,'show',f':{k}:{f}'],capture_output=True,check=True).stdout.decode()
def sub(s): 
    s=re.sub(r'plainName\((\w+)\.name\)',r'wordsFor(\1)',s)
    return s
def lines(s): return ''.join((t if t!='\n' else '\u23ce')+'\n' for t in tok.findall(s))
ours=side(2); print('ours still has plainName(x.name):',re.findall(r'.{30}plainName\(\w+\.name\).{10}',ours)[:12])
d=tempfile.mkdtemp(dir='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8'); P=[]
for s,n in ((ours,'ours'),(sub(side(1)),'base'),(sub(side(3)),'theirs')):
    assert ''.join(tok.findall(s))==s; p=os.path.join(d,n); open(p,'w',encoding='utf8').write(lines(s)); P.append(p)
r=subprocess.run(['git','merge-file','-p','--diff3','--marker-size=30','-L','OURS','-L','BASE','-L','THEIRS',*P],capture_output=True); out=r.stdout.decode(); n=r.returncode
print(f,'token clashes:',n)
if n:
    for q in out.split('<'*30+' OURS\n')[1:]:
        a,rest=q.split('|'*30+' BASE\n',1); b,rest=rest.split('='*30+'\n',1); c,after=rest.split('>'*30+' THEIRS\n',1); j=lambda t:''.join(t.split('\n')).replace('\u23ce','\n')
        print('--- clash\nOURS:',j(a)[:1500],'\nBASE:',j(b)[:1500],'\nTHEIRS:',j(c)[:1500],'\nTHEN:',j(after)[:160])
    open(os.path.join('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8','words-'+os.path.basename(f)+'.txt'),'w',encoding='utf8').write(out)
else:
    s=''.join(out.split('\n')).replace('\u23ce','\n'); open(os.path.join(repo,f),'w',encoding='utf8').write(s); print('written',len(s))
