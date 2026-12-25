R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
sub('test/round8-drawn.mts','import { figure } from "../draw/figure";','import { besideNames, countWords, figure } from "../draw/figure";')
s=rd('test/round8-drawn.mts'); i=s.index('if (short11) for'); j=s.index('\n',i)
s=s[:i]+'''if (short11) for (const w of [340, 720]) { const p = page(short11, w), html = figure(short11, [w]).html.replace(/<ul>[\\s\\S]*?<\\/ul>/g, " ").replace(/<div class="gx-sr">[\\s\\S]*$/, " ").replace(/ aria-label="[^"]*"/g, ""); is(`${w}: a list of eleven names every row, whatever else the page says`, PLACES.slice(0, 11).every((q) => written(p.svg).includes(q)) && !/\\d+ more\\b/.test(p.shown), p.shown); is(`${w}: and what else it says keeps to forty words`, besideNames(html) <= 40, `${besideNames(html)} beside the names, ${countWords(html)} in all`); }'''+s[j:]
wr('test/round8-drawn.mts',s)
