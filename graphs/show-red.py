import re,sys
t=open(sys.argv[1]).read()
print("\n".join(sorted(set(re.sub(r"\x1b\[\d+m","",l)[:int(sys.argv[2]) if len(sys.argv)>2 else 300] for l in re.findall(r"Error: (.*(?:\n(?!\n).*)?)",t)))))
print(t.splitlines()[-6:])
