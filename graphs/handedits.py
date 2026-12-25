"""handedits.py <worktree> <port-lastN>: the copied files that somebody edited in the worktree since that copy was made."""
import json,sys,os,subprocess
w,l=sys.argv[1],sys.argv[2]; n=0
for f in json.load(open(l+'/files.json')):
    a,b=os.path.join(l,f),os.path.join(w,f)
    if not os.path.exists(a): continue
    if not os.path.exists(b): print('GONE',f); continue
    x,y=open(a,'rb').read(),open(b,'rb').read()
    if x!=y:
        d=subprocess.run(['diff','-w','-B',a,b],capture_output=True,text=True).stdout.split('\n'); k=sum(1 for q in d if q[:1] in '<>'); n+=1; print('EDITED',f,k)
print(n)
