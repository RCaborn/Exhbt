# For each known project shown "plain": how many records its own files hold, and whether a second picture of every record exists.
import glob,os,re,csv,sys,json
S="/tmp/claude-0/s/707838359436/scratchpad/night"
roots=[l.strip() for l in open(S+"/graphs/round5/folders.txt").read().replace(","," ").split()]+[S+"/fresh5/samples",S+"/fresh6/samples",S+"/graphs/cover/samples"]
import openpyxl
def rows(p):
    try:
        if p.endswith((".csv",".tsv",".txt")):
            t=open(p,encoding="utf-8",errors="replace").read().splitlines()
            d="\t" if p.endswith(".tsv") else ","
            return sum(1 for r in csv.reader(t,delimiter=d) if sum(1 for c in r if c.strip())>1)
        if p.endswith(".xlsx"):
            wb=openpyxl.load_workbook(p,read_only=True,data_only=True)
            return max((sum(1 for r in ws.iter_rows(values_only=True) if sum(1 for c in r if c not in (None,""))>1) for ws in wb.worksheets),default=0)
    except Exception as e: return -1
    return 0
where={}
for r in roots:
    r=r if r.startswith("/") else os.path.normpath(S+"/graphs/round5/"+r)
    for d in sorted(glob.glob(r+"/[0-9]*")):
        if os.path.isdir(d): where.setdefault(os.path.basename(d).split("-")[0],d)
out=[]
for k in "abcd":
    for f in sorted(glob.glob(f"s1-{k}/[0-9]*.txt")):
        if ".look." in f: continue
        n=os.path.basename(f)[:-4]; t=open(f).read()
        m=re.search(r"Shown first: (\w+)",t); first=m.group(1) if m else "?"
        both=("Every" in t.split("Asked")[0].split("Shown first")[-1][20:]) if m else False
        d=where.get(n); best=0; name=""
        if d:
            for p in glob.glob(d+"/**/*",recursive=True):
                if os.path.isfile(p) and "truth" not in p and "build" not in p:
                    q=rows(p) or 0
                    if q>best: best,name=q,os.path.basename(p)
        out.append((n,k,first,best,name,both))
seen=set()
print("plain first, own files hold 20 records or more:")
for n,k,first,best,name,both in sorted(out,key=lambda q:-q[3]):
    if first=="plain" and best>=20 and n not in seen: seen.add(n); print(f"  {n:>4} {k} {best:>6} rows  {name[:40]:40} {'(every record is the second picture)' if both else ''}")
ev={n for n,k,f,*_ in out if f=="every"}; pl={n for n,k,f,*_ in out if f=="plain"}
print(len(ev),"projects shown from every record;",len(pl-ev),"only plain;",len(seen-ev),"of those with 20 records or more")
