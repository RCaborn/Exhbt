import re,io
D="/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/"
def put(f,pairs):
    s=io.open(D+f,encoding="utf8").read()
    for a,b,n in pairs: assert s.count(a)==n,(f,s.count(a),a); s=s.replace(a,b)
    io.open(D+f,"w",encoding="utf8").write(s)
# Part S's "is this a day in the years 1 to 9999" gets a name of its own; Part L's dated() is a cell's date as it was typed.
put("draw/text.ts",[("export const dated = (d: number): boolean","export const isDay = (d: number): boolean",1),("  if (!dated(d)) return \"no value\";","  if (!isDay(d)) return \"no value\";",1)])
s=io.open(D+"draw/scale.ts",encoding="utf8").read(); print(re.findall(r'^import .*text.*$',s,re.M)); s=re.sub(r'\bdated\b(?=\(lo|\(hi)','isDay',s); s=re.sub(r'(^import \{[^}]*)\bdated\b([^}]*\} from "\./text";)',r'\1isDay\2',s,flags=re.M); io.open(D+"draw/scale.ts","w",encoding="utf8").write(s)
s=io.open(D+"draw/index.ts",encoding="utf8").read(); assert s.count("!dated(v)")==1; s=s.replace("!dated(v)","!isDay(v)"); s=re.sub(r'(^import \{[^}]*)\bdated\b([^}]*\} from "\./text";)',r'\1isDay\2',s,flags=re.M); io.open(D+"draw/index.ts","w",encoding="utf8").write(s)
