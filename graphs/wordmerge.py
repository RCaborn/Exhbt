# wordmerge.py <repo> <file>: a three-way merge of a file whose lines are long, token by token, from the index of a merge in progress.
import subprocess,re,sys,os,tempfile
repo,f=sys.argv[1],sys.argv[2]
tok=re.compile(r'[A-Za-z0-9_$]+|\n|[^\S\n]+|[^\sA-Za-z0-9_$]')
def side(k): return subprocess.run(['git','-C',repo,'show',f':{k}:{f}'],capture_output=True,check=True).stdout.decode()
def lines(s): return ''.join((t if t!='\n' else '\u23ce')+'\n' for t in tok.findall(s))
d=tempfile.mkdtemp(dir='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8'); P=[]
for k,n in ((2,'ours'),(1,'base'),(3,'theirs')):
    s=side(k); assert ''.join(tok.findall(s))==s,'tokens lose something'
    p=os.path.join(d,n); open(p,'w',encoding='utf8').write(lines(s)); P.append(p)
r=subprocess.run(['git','merge-file','-p','--diff3','--marker-size=30','-L','OURS','-L','BASE','-L','THEIRS',*P],capture_output=True)
out=r.stdout.decode(); n=r.returncode
print(f,'token clashes:',n)
if n:
    # show each clash with a few words round it
    parts=out.split('<'*30+' OURS\n')
    for q in parts[1:]:
        a,rest=q.split('|'*30+' BASE\n',1); b,rest=rest.split('='*30+'\n',1); c,after=rest.split('>'*30+' THEIRS\n',1)
        j=lambda t:''.join(t.split('\n')).replace('\u23ce','\n')
        print('--- clash\nOURS:',j(a)[:1500],'\nBASE:',j(b)[:1500],'\nTHEIRS:',j(c)[:1500],'\nTHEN:',j(after)[:160])
    open(os.path.join('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8','words-'+os.path.basename(f)+'.txt'),'w',encoding='utf8').write(out)
else:
    s=''.join(out.split('\n')).replace('\u23ce','\n'); open(os.path.join(repo,f),'w',encoding='utf8').write(s); print('written',len(s))
