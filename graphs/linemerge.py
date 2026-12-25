# linemerge.py <repo> <file> [--ours FILE]: a three-way merge that first pairs whole lines, then merges inside each pair word by word. Writes the file when nothing overlaps; prints every overlap.
import subprocess,re,sys,difflib
repo,f=sys.argv[1],sys.argv[2]; tok=re.compile(r'[A-Za-z0-9_$]+|[^\S\n]+|[^\sA-Za-z0-9_$]')
side=lambda k: subprocess.run(['git','-C',repo,'show',f':{k}:{f}'],capture_output=True,check=True).stdout.decode()
base,ours,theirs=(side(k).split('\n') for k in (1,2,3))
def ratio(a,b):
    if a==b: return 1.0
    A,B=tok.findall(a),tok.findall(b)
    if not A or not B: return 0.0
    return difflib.SequenceMatcher(None,A,B,autojunk=False).ratio()
def pair(b,n):
    """base index -> new index, and what is inserted before each base index"""
    m={}; ins={}
    for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,b,n,autojunk=False).get_opcodes():
        if tag=='equal':
            for k in range(i2-i1): m[i1+k]=j1+k
        elif tag=='replace':
            I,J=i2-i1,j2-j1; R=[[ratio(b[i1+i],n[j1+j]) for j in range(J)] for i in range(I)]
            S=[[0.0]*(J+1) for _ in range(I+1)]
            for i in range(I-1,-1,-1):
                for j in range(J-1,-1,-1): S[i][j]=max(S[i+1][j],S[i][j+1],(R[i][j]+S[i+1][j+1]) if R[i][j]>0.45 else 0)
            i=j=0
            while i<I and j<J:
                if R[i][j]>0.45 and abs(S[i][j]-(R[i][j]+S[i+1][j+1]))<1e-9: m[i1+i]=j1+j; i+=1; j+=1
                elif S[i][j]==S[i+1][j]: i+=1
                else: j+=1
    used=set(m.values()); last=0; k=0
    order=sorted(m.items()); prev=-1; 
    bounds=[(i,j) for i,j in order]+[(len(b),len(n))]
    pj=-1
    for i,j in bounds:
        extra=n[pj+1:j]
        if extra: ins[i]=extra
        pj=j
    return m,ins
mo,io=pair(base,ours); mt,it=pair(base,theirs); out=[]; notes=[]; clashes=0
def edits(b,n):
    B,N=tok.findall(b),tok.findall(n); return [(i1,i2,''.join(N[j1:j2])) for t,i1,i2,j1,j2 in difflib.SequenceMatcher(None,B,N,autojunk=False).get_opcodes() if t!='equal']
def merge(b,o,t,ln):
    global clashes
    B=tok.findall(b); E=sorted([(a,z,s,'o') for a,z,s in edits(b,o)]+[(a,z,s,'t') for a,z,s in edits(b,t)],key=lambda e:(e[0],e[1],e[3])); res=[]; at=0; k=0
    while k<len(E):
        a,z,s,w=E[k]; grp=[E[k]]; k+=1; end=z
        while k<len(E) and (E[k][0]<end or (E[k][0]==a and E[k][1]==z) or (E[k][0]==end==a)): grp.append(E[k]); end=max(end,E[k][1]); k+=1
        res.append(''.join(B[at:a]))
        ws={g[3] for g in grp}
        if len(grp)==1 or len(ws)==1:
            p=a
            for g in grp: res.append(''.join(B[p:g[0]])); res.append(g[2]); p=g[1]
        elif len(grp)==2 and grp[0][:3]==grp[1][:3]: res.append(grp[0][2])
        elif len(grp)==2 and grp[0][0]==grp[0][1]==grp[1][0]==grp[1][1]:
            o1=[g for g in grp if g[3]=='o'][0][2]; t1=[g for g in grp if g[3]=='t'][0][2]; res.append(o1+t1); notes.append(f'line {ln}: both put words at one spot: OURS «{o1[:300]}» THEIRS «{t1[:300]}» after «{"".join(B[max(0,a-14):a])}»')
        else:
            clashes+=1; full=lambda who: (lambda p,acc: ''.join(acc))(0,[]) 
            def one(who):
                r=[]; p=a
                for g in sorted([g for g in grp if g[3]==who]): r.append(''.join(B[p:g[0]])); r.append(g[2]); p=g[1]
                r.append(''.join(B[p:end])); return ''.join(r)
            notes.append(f'CLASH {clashes} line {ln}: BASE «{"".join(B[a:end])[:500]}»\n   OURS «{one("o")[:900]}»\n   THEIRS «{one("t")[:900]}»\n   after «{"".join(B[max(0,a-14):a])}» before «{"".join(B[end:end+14])}»'); res.append(f'<<CLASH{clashes}>>')
        at=end
    res.append(''.join(B[at:])); return ''.join(res)
for i in range(len(base)+1):
    o,t=io.get(i),it.get(i)
    if o and t:
        if o==t: out+=o
        else: out+=o+t; notes.append(f'both add lines before base line {i+1}: OURS {len(o)} «{o[0][:120]}» THEIRS {len(t)} «{t[0][:120]}»')
    else: out+=(o or t or [])
    if i==len(base): break
    a,b=mo.get(i),mt.get(i)
    if a is None or b is None:
        if a is None and b is None: continue
        keep=ours[a] if a is not None else theirs[b]
        if keep!=base[i]: clashes+=1; notes.append(f'CLASH {clashes}: base line {i+1} taken out by {"ours" if a is None else "theirs"} and changed by the other: «{base[i][:200]}»'); out.append(f'<<CLASH{clashes}>>'+keep)
        continue
    o1,t1=ours[a],theirs[b]
    out.append(o1 if t1==base[i] or o1==t1 else t1 if o1==base[i] else merge(base[i],o1,t1,i+1))
print(f,'overlaps:',clashes); print('\n'.join(notes))
open('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8/lm-'+f.replace('/','_'),'w',encoding='utf8').write('\n'.join(out))
if not clashes: open(repo+'/'+f,'w',encoding='utf8').write('\n'.join(out)); print('written')
