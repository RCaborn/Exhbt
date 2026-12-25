# pipes.py: in md2/<n>/report.md a table typed with gaps between its columns becomes a real table, as it would be in the student's own Word file.
import os,re
C='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/fmt/'
split=lambda l:[c.strip() for c in re.split(r'\t+| {2,}',l.strip())]
n=0
for d in sorted(os.listdir(C+'md')):
    p=C+'md/'+d+'/report.md'
    if not os.path.exists(p): continue
    L=open(p,encoding='utf8').read().split('\n'); out=[]; i=0
    while i<len(L):
        j=i
        while j<len(L) and L[j].strip() and not L[j].lstrip().startswith(('|','#','-','*','>')) and len(split(L[j]))>=2: j+=1
        rows=[split(l) for l in L[i:j]]
        if j-i>=3 and max(map(len,rows))-min(map(len,rows))<=1:
            w=max(map(len,rows)); rows=[(['']*(w-len(r))+r if k==0 else r+['']*(w-len(r))) for k,r in enumerate(rows)]; esc=lambda r:'| '+' | '.join(c.replace('|','/') for c in r)+' |'
            if out and out[-1].strip(): out.append('')
            out+= [esc(rows[0]),'|'+'---|'*w]+[esc(r) for r in rows[1:]]+['']; n+=1; i=j; continue
        out.append(L[i]); i+=1
    os.makedirs(C+'mdt/'+d,exist_ok=True); open(C+'mdt/'+d+'/report.md','w',encoding='utf8').write('\n'.join(out))
print(n,'tables made real')
