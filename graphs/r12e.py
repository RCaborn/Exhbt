import subprocess
repo='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8'; f='draw/figure.ts'
s=subprocess.run(['git','-C',repo,'show',':2:'+f],capture_output=True,check=True).stdout.decode()
def put(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
put('once(own1, fill(r.title, r), scale)','once(own1, r.chance ? `${fill(r.title, r)}, maybe by chance` : fill(r.title, r), scale)')
put('chance = saysChance(fill(r.title, r)) ? ""','chance = r.chance || saysChance(fill(r.title, r)) ? ""')
i=s.index('must = countWords(chance)'); print(repr(s[i:i+140]))
put('must = countWords(chance);','must = countWords(chance), /* The doubt has a line of its own under the title. */ doubt = r.chance ? `<p class="gx-each" data-doubt>${esc(stop(r.chance))}</p>` : "";')
put('countWords(`${title} ${r.minis.map','countWords(`${title} ${doubt} ${r.minis.map')
i=s.index('> PLOT_LIMITS.seenWords || crowd'); print(repr(s[i-120:i+40]))
put('&& rest + countWords(least) > PLOT_LIMITS.seenWords || crowd',"&& /* The doubt's own line doesn't cost a row its name. */ rest - countWords(doubt) + countWords(least) > PLOT_LIMITS.seenWords || crowd") if s.count('&& rest + countWords(least) > PLOT_LIMITS.seenWords || crowd')==1 else put('(rest + countWords(least) > PLOT_LIMITS.seenWords || crowd',"(/* The doubt's own line doesn't cost a row its name. */ rest - countWords(doubt) + countWords(least) > PLOT_LIMITS.seenWords || crowd")
put('Math.max(0, rest + countWords(least)','Math.max(0, rest - countWords(doubt) + countWords(least)')
put('doubted = chance || drawings.slice(0,','doubted = chance || !!r.chance || drawings.slice(0,')
put('</h3>${over}','</h3>${doubt}${over}')
# The doubt's line isn't counted against the forty by the pass that gives words up either.
put('besideNames(html.replace(/<ul>[\\s\\S]*?<\\/ul>/g, " ")','besideNames(html.replace(/<ul>[\\s\\S]*?<\\/ul>/g, " ").replace(/<p class="gx-each" data-doubt>[^<]*<\\/p>/g, " ")')
open(repo+'/'+f,'w',encoding='utf8').write(s); print('written')
