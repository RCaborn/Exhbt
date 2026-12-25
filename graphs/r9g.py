R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
sub('forms/along.ts','''export const nameLines = (s: Scene, t: string, max: number, on: boolean, n = 2): Line[] => fitRows(s, t, max, on ? "b" : "r", n).map((text) => ({ text, weight: on ? "b" as const : "r" as const, ...(on ? {} : { tone: "muted" as const }) }));''','''export const nameLines = (s: Scene, t: string, max: number, on: boolean, n = 2, row = false): Line[] => fitRows(s, t, max, on ? "b" : "r", n).map((text) => ({ text, weight: on ? "b" as const : "r" as const, ...(on ? {} : { tone: "muted" as const }), ...(row ? { row } : {}) }));''')
sub('forms/spans.ts','''nameLines(s, say1(t), nameW, on(k), 3)''','''nameLines(s, say1(t), nameW, on(k), 3, new Set(nm).size <= PLOT_LIMITS.namedRows)''')
sub('forms/spans.ts','''import type { Recipe } from "../recipe";''','''import { PLOT_LIMITS, type Recipe } from "../recipe";''')
sub('draw/rows.ts','''import type { Fact } from "../recipe";''','''import { PLOT_LIMITS, type Fact } from "../recipe";''')
