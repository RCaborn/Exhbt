import subprocess
repo='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8'; f='graph5.ts'
show=lambda r: subprocess.run(['git','-C',repo,'show',r],capture_output=True,check=True).stdout.decode()
s=show(':2:'+f); d=show('round11-d:'+f); b=show('f698a48:'+f)
D=d.split('\n'); B=b.split('\n')
def put(a,c,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:120]); s=s.replace(a,c)
def block(first,last):
    i=[k for k,l in enumerate(D) if l.startswith(first)]; assert len(i)==1,(first,len(i)); i=i[0]
    j=[k for k in range(i,len(D)) if D[k].startswith(last)][0]; return '\n'.join(D[i:j+1])
# A imports
print('denies in ours:', [l for l in s.split('\n') if '"./denies"' in l])
put('import { isOffer, named } from "./offers";\n','import { isOffer, named } from "./offers";\nimport { denied, othersOf } from "./denies";\nimport { behindLong, crossed, entire, lessMost, ofOne, ofTwo } from "./entire";\n')
# B byReading
blk=block('/** Twenty readings at seven distances','}'); nxt=B[216]; print('after wholeRun:',repr(nxt[:80]),repr(B[215][:60]))
anchor=B[215]+'\n'+B[216]; assert s.count(anchor)==1,(s.count(anchor))
s=s.replace(anchor,B[215]+'\n'+blk+'\n'+B[216])
# C
put('if (!g || seen.meant?.answer !== "false") return d;','if (!g || seen.meant?.answer !== "false" || d.swap) return d;')
# D, E
old=[l for l in s.split('\n') if l.startswith('  const b = safe(misses, "the search"')]; assert len(old)==1; old=old[0]; bo=[l for l in B if l.startswith('  const b = safe(misses, "the search"')][0]; assert old==bo
i=[k for k,l in enumerate(D) if l.startswith('  let b = safe(misses, "the search"')][0]; j=[k for k in range(i,len(D)) if D[k].startswith('  const is = safe(misses, "the averages"')][0]
put(old,'\n'.join(D[i:j+1]))
# F
new=[l for l in D if l.startswith('  const drawRows = ')][0]; a=new.index('plain(as, paper, '); c=new.index('), null); if (!rows) return null;'); put('plain(as, paper, look), null); if (!rows) return null;',new[a:c]+'), null); if (!rows) return null;')
# G
i=[k for k,l in enumerate(D) if l.startswith('  // Two things that swap places')][0]; blk='\n'.join(D[i:i+3]); prev=D[i-1]; after=D[i+3]; print('G prev:',prev[:120]); print('G after:',after[:120])
assert s.count(prev+'\n'+after)==1,(s.count(prev),s.count(after)); s=s.replace(prev+'\n'+after,prev+'\n'+blk+'\n'+after)
# H
put('"every reading", { ...door, title: undefined }) : undefined; if (d) misses.push(','"every reading", { ...door, title: undefined }) : undefined; if (every) byReading(every); if (d) misses.push(')
# I
put('const line = form ?? w1 ?? (flat && !wholeFlat','const line = form ?? w1 ?? (flat && !got!.q.swap && !wholeFlat')
# J
put('paper, undefined, look?.title, look?.shown, look?.tested).asks','paper, undefined, read?.title, read?.shown, read?.tested).asks')
# K
put('const show = every && !wholeFlat && (d!.show','const show = every && !wholeFlat && got?.q.swap ? "plain" : every && !wholeFlat && (d!.show')
put('return { ...both, show, ...(b ? { behind: b } : {}),','return { ...both, show, ...(got?.q.swap && show === "plain" ? { swap: true as const } : {}), ...(b ? { behind: b } : {}),')
open(repo+'/'+f,'w',encoding='utf8').write(s); print('written',len(s))
