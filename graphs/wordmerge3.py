# wordmerge3.py <repo> <file> [--write] [--show]: as wordmerge.py, trying each way git can line two files up and keeping the one with the fewest clashes.
import subprocess,re,sys,os,tempfile
repo,f=sys.argv[1],sys.argv[2]; tok=re.compile(r'[A-Za-z0-9_$]+|\n|[^\S\n]+|[^\sA-Za-z0-9_$]')
def side(k): return subprocess.run(['git','-C',repo,'show',f':{k}:{f}'],capture_output=True,check=True).stdout.decode()
def lines(s): return ''.join((t if t!='\n' else '\u23ce')+'\n' for t in tok.findall(s))
d=tempfile.mkdtemp(dir='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8'); P=[]
for k,n in ((2,'ours'),(1,'base'),(3,'theirs')):
    s=side(k); assert ''.join(tok.findall(s))==s; p=os.path.join(d,n); open(p,'w',encoding='utf8').write(lines(s)); P.append(p)
best=None
for alg in ('myers','minimal','patience','histogram'):
    r=subprocess.run(['git','merge-file','-p','--diff3','--marker-size=30','--diff-algorithm='+alg,'-L','OURS','-L','BASE','-L','THEIRS',*P],capture_output=True)
    n=r.returncode if r.returncode<128 else 999; print(alg,n,r.stderr.decode()[:80])
    if best is None or n<best[0]: best=(n,alg,r.stdout.decode())
n,alg,out=best; print(f,'fewest clashes:',n,'by',alg)
if n and '--show' in sys.argv:
    for q in out.split('<'*30+' OURS\n')[1:]:
        a,rest=q.split('|'*30+' BASE\n',1); b,rest=rest.split('='*30+'\n',1); c,after=rest.split('>'*30+' THEIRS\n',1); j=lambda t:''.join(t.split('\n')).replace('\u23ce','\n')
        print('--- clash\nOURS:',j(a)[:900],'\nBASE:',j(b)[:900],'\nTHEIRS:',j(c)[:900],'\nTHEN:',j(after)[:120])
open(os.path.join('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8','words-'+os.path.basename(f)+'.txt'),'w',encoding='utf8').write(out)
if n==0: open(os.path.join(repo,f),'w',encoding='utf8').write(''.join(out.split('\n')).replace('\u23ce','\n')); print('written')
