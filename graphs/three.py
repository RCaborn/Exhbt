# python3 -I three.py <base file> <ours> <theirs> <first words of a line…>: what each side changed of a long line, word by word
import sys,io,re,difflib
b,o,t=[io.open(p,encoding="utf8").read().splitlines() for p in sys.argv[1:4]]
tok=lambda s:re.findall(r'\w+|\s+|[^\w\s]',s)
def show(a,c,tag):
    A,C=tok(a),tok(c); sm=difflib.SequenceMatcher(None,A,C,autojunk=False)
    for op,i1,i2,j1,j2 in sm.get_opcodes():
        if op!="equal": print(f"   {tag}: …{''.join(A[max(0,i1-8):i1])}[-{''.join(A[i1:i2])}-]{{+{''.join(C[j1:j2])}+}}{''.join(A[i2:i2+6])}…")
def lines(x,base): 
    sm=difflib.SequenceMatcher(None,base,x,autojunk=False); return [(op,i1,i2,j1,j2) for op,i1,i2,j1,j2 in sm.get_opcodes() if op!="equal"]
LO,LT=lines(o,b),lines(t,b)
touch=lambda L:[(i1,max(i2,i1+1)) for _,i1,i2,_,_ in L]
for op,i1,i2,j1,j2 in LO:
    if any(a<max(i2,i1+1) and i1<z for a,z in touch(LT)):
        print(f"== base {i1+1}-{i2}, ours {j1+1}-{j2}")
        B=b[i1:i2]; X=o[j1:j2]
        if len(B)==len(X):
            for p,q in zip(B,X): show(p,q,"OURS")
        else: print("  ours lines",len(B),"->",len(X)); show("\n".join(B),"\n".join(X),"OURS")
for op,i1,i2,j1,j2 in LT:
    if any(a<max(i2,i1+1) and i1<z for a,z in touch(LO)):
        print(f"== base {i1+1}-{i2}, theirs {j1+1}-{j2}")
        B=b[i1:i2]; X=t[j1:j2]
        if len(B)==len(X):
            for p,q in zip(B,X): show(p,q,"THEIRS")
        else: print("  theirs lines",len(B),"->",len(X)); show("\n".join(B),"\n".join(X),"THEIRS")
