import re,sys
C='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/fmt/'
def load(k):
    out={}; cur=None
    for l in open(C+k+'.txt',encoding='utf8'):
        m=re.match(r'^(\d+) \d+ ms(.*)',l)
        if m: cur=m.group(1); out.setdefault(cur,[]); continue
        m=re.match(r'^   (O\d+) (\S+) (\S+): (.*)$',l.rstrip('\n'))
        if m and cur: out[cur].append((m.group(2),re.sub(r'report\.(md|docx|pdf)','report',m.group(4))))
    return out
base=load(sys.argv[1])
for k in sys.argv[2:]:
    o=load(k); lost={n:[x for x in base[n] if x not in o.get(n,[])] for n in base}; got={n:[x for x in o.get(n,[]) if x not in base[n]] for n in base}
    ch=[n for n in base if lost[n] or got[n]]; print('==',k,'the same',len(base)-len(ch),'of',len(base))
    for n in ch:
        print(' ',n,' | '.join('lost '+a+': '+b[:88] for a,b in lost[n][:2]),'||',' | '.join('got '+a+': '+b[:88] for a,b in got[n][:2]))
