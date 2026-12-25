G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def edit(f,pairs):
    s=open(G+f).read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:80]); s=s.replace(a,b)
    open(G+f,'w').write(s)
edit('forms/kit.ts',[('''  const T = content(title), own = names.map((n) => content(n).filter((w) => !names.some((o) => o !== n && content(o).some((x) => x.w === w.w)))); return names.filter((_, k) => own[k]!.some((w) => T.some((x) => x.w === w.w || w.w.length > 3 && x.w.length > 3 && sameWord(x, w) >= 0.8))).slice(0, 2);
}''','''  return namesIn(names, title).slice(0, 2);
}
/**
 * The names a title says. One said in full comes before one that only shares a word with it: "Food sales and wages" is about those two, although "Drinks sales" is a row as
 * well, and "Not enough supervisor time was the commonest placement theme" isn't about the row "Placement not ready".
 */
export function namesIn(names: readonly string[], title: string): string[] {
  const T = content(title), same = (a: ReturnType<typeof content>[number], b: ReturnType<typeof content>[number]) => a.w === b.w || a.w.length > 3 && b.w.length > 3 && sameWord(b, a) >= 0.8, W = names.map((n) => content(n)), used = new Set<number>(), full = new Set<number>();
  for (const k of names.map((_, k) => k).sort((a, b) => W[b]!.length - W[a]!.length)) { const at = W[k]!.map((w) => T.findIndex((x, i) => !used.has(i) && same(w, x))); if (!at.length || at.some((i) => i < 0) || new Set(at).size < at.length) continue; at.forEach((i) => used.add(i)); full.add(k); }
  return names.filter((_, k) => { if (full.has(k)) return true; const own = W[k]!.filter((w) => !W.some((o, j) => j !== k && o.some((x) => x.w === w.w))); if (!own.some((w) => T.some((x, i) => !(full.size && used.has(i)) && same(w, x)))) return false; return !full.size || W[k]!.filter((w) => T.some((x) => same(w, x))).length / W[k]!.length >= 0.6; });
}''')])
edit('forms/ranked.ts',[('/^(?:few|top:|kinds:rest|rest)/.test(k)) && !keys.some((k) => /^(?:n|share):/.test(k) && dark(g).length > 0)','/^(?:few|top%?:|kinds:rest|rest)/.test(k)) && !keys.some((k) => /^(?:n|share):/.test(k) && dark(g).includes(k.slice(k.indexOf(":") + 1)))'),
 ('put("few", q.few, `${K} make up most, first, commonest, just ${wordOf(q.few)}`','put("few", q.few, `${of(g, 1)} ${K}, kinds, types, sorts make made up most, first, commonest, just ${wordOf(q.few)}`'),
 ('const all = said(names, told.title).map((q) => names[q.k]!); return all.length > 2','const sure = namesIn(names, told.title), all = said(names, told.title).map((q) => names[q.k]!).filter((n) => sure.includes(n)); return all.length > 2')])
