import os
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/'
a='''  return names.filter((_, k) => { if (full.has(k)) return true; const own = W[k]!.filter((w) => !W.some((o, j) => j !== k && o.some((x) => x.w === w.w))); if (!own.some((w) => T.some((x, i) => !(full.size && used.has(i)) && same(w, x)))) return false; return !full.size || W[k]!.filter((w) => T.some((x) => same(w, x))).length / W[k]!.length >= 0.6; });
}'''
b='''  const part = names.map((_, k) => !full.has(k) && W[k]!.filter((w) => !W.some((o, j) => j !== k && o.some((x) => x.w === w.w))).some((w) => T.some((x, i) => !(full.size && used.has(i)) && same(w, x))) ? W[k]!.filter((w) => T.some((x) => same(w, x))).length / W[k]!.length : 0), sure = names.filter((_, k) => full.has(k) || part[k]! >= 0.6);
  return sure.length ? sure : names.filter((_, k) => part[k]! > 0);
}'''
for f in ('kit-new.ts','engine5r8/forms/kit.ts'):
    s=open(G+f).read(); assert s.count(a)==1,(f,s.count(a)); open(G+f,'w').write(s.replace(a,b))
