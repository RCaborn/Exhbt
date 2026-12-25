import subprocess,re
repo='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8'; f='forms/curve/line.ts'
show=lambda r: subprocess.run(['git','-C',repo,'show',r],capture_output=True,check=True).stdout.decode()
s=show(':2:'+f); c=show('round11-c:'+f); C=c.split('\n')
def put(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:140]); s=s.replace(a,b)
def cl(start):
    l=[x for x in C if x.startswith(start)]; assert len(l)==1,(start,len(l)); return l[0]
put('import type { Col } from "../../table";\n','import type { Col } from "../../table";\nimport { centreSaid } from "../../centre";\n')
put('type Curve = { k: number; name: string; rows: number[]; X: number[]; Y: number[] };','type Curve = { k: number; name: string; rows: number[]; X: number[]; Y: number[]; /** Its line joins the middle reading at each place, because the write-up does. */ mid?: boolean };')
put('.map((name, k) => ({ k, name, rows: [], X: [], Y: [] }));','.map((name, k) => ({ k, name, rows: [], X: [], Y: [], ...(set(g, "mid", false) ? { mid: true } : {}) }));')
put('/** Readings taken twice at one place count as their average there, so that a curve is one line. */',cl('const middle = (v: readonly number[])')+'\n/** Readings taken twice at one place count as their average there, or as their median where the write-up\'s own numbers are medians, so that a curve is one line. */')
put('.map(([x, ks]) => ({ x, y: mean(ks.map((k) => c.Y[k]!)), i: c.rows[ks[0]!]! })); THROUGH.set(c, res); return res; }','.map(([x, ks]) => ({ x, y: (c.mid ? middle : mean)(ks.map((k) => c.Y[k]!)), i: c.rows[ks[0]!]! })); THROUGH.set(c, res); return res; }')
put('/\\b(?:lowest|min\\w*|smallest|least|fell to|dropped to|down to)\\b/i','/\\b(?:lowest|min(?:im\\w+)?|smallest|least|fell to|dropped to|down to)\\b/i')
put('/\\b(?:lowest|min\\w*|dip\\w*|trough|least)\\b/i','/\\b(?:lowest|min(?:im\\w+)?|dip\\w*|trough|least)\\b/i')
# the two helpers go before "brief"
i=[k for k,l in enumerate(C) if l.startswith('/** A curve that only falls has its lowest reading')][0]; blk='\n'.join(C[i:i+4]); print(C[i+4][:80]); assert C[i+3].startswith('const cutPins')
put('/** A reading the file gives in three figures or fewer is printed as the file has it',blk+'\n/** A reading the file gives in three figures or fewer is printed as the file has it')
put('at = a; return p && fits(cue.axis === "x" ? p.x : p.y, w, { ...cue, at: a }, q); }));','at = a; return p && !(cue.axis === "x" && ["max", "min"].includes(cue.kind) && atEdge(q, p.x)) && fits(cue.axis === "x" ? p.x : p.y, w, { ...cue, at: a }, q); }));')
i=[k for k,l in enumerate(C) if l.startswith('  // "At step 4 it is 12.5 while the other')][0]; j=[k for k in range(i,len(C)) if C[k].startswith('  if (both.length) out.splice')][0]; blk='\n'.join(C[i:j+1]); prev,after=C[i-1],C[j+1]; print('both sits between:\n ',prev[:140],'\n ',after[:140],'\n in ours:',s.count(after))
assert s.count(after)==1; s=s.replace(after,blk+'\n'+after)
put('rows = all.filter((i) => has(y, i)); X = rows.map((i) => x.num![i]!); Y = rows.map((i) => y.num![i]!); dpy = y.dp;','rows = all.filter((i) => has(y, i)); if (o.set?.runs) rows.sort((p, q) => x.num![p]! - x.num![q]!); X = rows.map((i) => x.num![i]!); Y = rows.map((i) => y.num![i]!); dpy = y.dp;')
b0='    const base = { kind: "line", ...(area ? { bar: true } : {}), '
assert s.count(b0)==1; s=s.replace(b0,cl('    /* Three readings or more at one place')+'\n'+b0+'...(o.set?.runs ? { runs: true } : {}), ')
put('...(total > X.length ? { total } : {}) } as Record<string, string | number | boolean | string[] | number[]>;','...(total > X.length ? { total } : {}), ...(again && centreSaid(t, colOf(t, o.parts.y)!, [x, colOf(t, o.parts.name)], m.said, m.sentences) === "median" ? { mid: true } : {}) } as Record<string, string | number | boolean | string[] | number[]>;')
put('    const g0 = probe(base), pins = pinsFor(g0, m,',cl('    const runs = colOf(t, o.parts.y)?.work?.runs;')+'\n    const g0 = probe(base), pins = o.set?.runs && runs ? cutPins(runs) : pinsFor(g0, m,')
put('${all ? ` of ${number(all, 0)}` : ""} readings, one dot each`; if (brief) return `${dots}.${many}`;','${all ? ` of ${number(all, 0)}` : ""} ${set(g, "runs", false) ? g.r.names.rows ?? "readings" : "readings"}, one dot each`; const joins = C.some((c) => through(c).length < c.rows.length * 0.5) ? ` ${C.length > 1 ? "Lines join" : "The line joins"} the ${set(g, "mid", false) ? "medians" : "averages"}.` : ""; if (brief) return `${dots}.${many || joins}`;')
put('${C.length > 6 ? ` ${C.length} in all.` : ""}` : `${dots}${bar ? ", from the first pull to the break" : ""}.`;','${C.length > 6 ? ` ${C.length} in all.` : joins}` : `${dots}${bar ? ", from the first pull to the break" : ""}.${joins}`;')
open(repo+'/'+f,'w',encoding='utf8').write(s); print('written',len(s))
