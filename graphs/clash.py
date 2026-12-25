# python3 -I clash.py <file>: each clash, and within it the lines only one side has, with where the two long lines first differ
import re,sys,io,difflib
for p in sys.argv[1:]:
    s=io.open(p,encoding="utf8").read()
    for n,m in enumerate(re.finditer(r'<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n',s,re.S)):
        a,b=m.group(1).splitlines(),m.group(2).splitlines()
        print(f"######## {p} clash {n+1} at line {s[:m.start()].count(chr(10))+1}: ours {len(a)} lines, theirs {len(b)}")
        sm=difflib.SequenceMatcher(None,a,b,autojunk=False)
        for t,i1,i2,j1,j2 in sm.get_opcodes():
            if t=="equal": continue
            for x in a[i1:i2]: print("  OURS  ",x[:2400])
            for x in b[j1:j2]: print("  THEIRS",x[:2400])
