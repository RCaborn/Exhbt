# the same test with the old and the new way of picking names, saying where they differ
G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'; s=open(G+'forms/kit.ts').read()
a='  return namesIn(names, title).slice(0, 2);\n}'; assert s.count(a)==1
old='''  const T0 = content(title), own0 = names.map((n) => content(n).filter((w) => !names.some((o) => o !== n && content(o).some((x) => x.w === w.w)))), was = names.filter((_, k) => own0[k]!.some((w) => T0.some((x) => x.w === w.w || w.w.length > 3 && x.w.length > 3 && sameWord(x, w) >= 0.8))).slice(0, 2), now = namesIn(names, title).slice(0, 2);
  if (was.join() !== now.join()) console.log("DIFF", JSON.stringify({ title, names: names.slice(0, 12), was, now })); return now;
}'''
open(G+'forms/kit.ts','w').write(s.replace(a,old))
