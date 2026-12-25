G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/forms/kit.ts'; s=open(G).read()
a='if (!at.length || at.some((i) => i < 0) || new Set(at).size < at.length) continue;'; assert s.count(a)==1
s=s.replace(a,'if (!at.length || at.some((i) => i < 0) || new Set(at).size < at.length || W.some((o, j) => j !== k && o.map((x) => x.w).join() === W[k]!.map((x) => x.w).join()) /* "Runner 1" to "Runner 11": "Runners" is about none of them by itself */) continue;')
open(G,'w').write(s)
