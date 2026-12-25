G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
def edit(p,*pairs):
    s=open(G+p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(G+p,'w',encoding='utf8').write(s)
edit('forms/grid.ts',
('''    names = new Set(rows.flatMap((i) => (has(x, i) ? [x.lv![i]!] : []))).size;
  return own >= names / 2 || MIXED.test(`${sayCol(t, x.name)} ${sayCol(t, y.name)}. ${words(t, m)}`);
};
''','''    names = new Set(rows.flatMap((i) => (has(x, i) ? [x.lv![i]!] : []))).size;
  return own >= names / 2 || MISTAKEN.test(`${sayCol(t, x.name)} ${sayCol(t, y.name)}. ${words(t, m)}`);
};
/** Words that only a mix-up has. "Called" and "took" are in every log of who rang whom. */
const MISTAKEN =
  /\\b(?:mistook|mistak\\w+|confus\\w+|mix(?:ed|es|ing)? up|taken for|misread\\w*|mishear\\w*|misheard|heard as|sorted as|read as|labell?ed as|classed as|misclassif\\w+|predicted)\\b/i;
'''),
('''    to = cs.find((c) => c !== from && /^(?:after|to|second|new|destination|now|end\\w*|joined)\\b/i.test(plainWord(c.name))),
    v = numbers(t).filter((c) => !TOTAL.test(c.name));
  if (!from || !to || v.length !== 1 || cs.length > 2 || rows.length < 5) return null;
''','''    to = cs.find((c) => c !== from && /^(?:after|to|second|new|destination|now|end\\w*|joined)\\b/i.test(plainWord(c.name))),
    v = numbers(t).filter((c) => !TOTAL.test(c.name));
  // Asker and asked, passer and receiver: no heading says from or to, and the same names stand in both.
  if ((!from || !to) && cs.length === 2 && rows.length >= 8 && sameList(levelsOf(cs[0]!, rows), levelsOf(cs[1]!, rows))) [from, to] = cs;
  if (!from || !to || v.length !== 1 || cs.length > 2 || rows.length < 5) return null;
'''),
('''  const rows = kept(t),
    cs = t.cols.filter((c) => !c.made && (c.type === "group" || c.type === "label") && !c.num && !ticked(c)),
    from = cs.find(''','''  const rows = kept(t),
    cs = t.cols.filter((c) => !c.made && (c.type === "group" || c.type === "label") && !c.num && !ticked(c));
  let from = cs.find('''),
('''      says: `how many went from each ${low(sayCol(t, moves.name))} to each ${low(sayCol(t, moves.across))}, a dot for each`,
''','''      says: moved(t, moves),
'''),
('''const plainWord = (n: string): string =>''','''/** "How many went from each before to each after" for a move, "passes from each passer to each receiver" for what one gave another. */
const moved = (t: Table, q: { name: string; across: string; v: string }): string => {
  const [a, b, v] = [q.name, q.across, q.v].map((c) => low(sayCol(t, c)));
  if (/^(?:from|before|first|was)$/i.test(a!)) return "how many went from each one to each other one, a dot for each";
  return /^(?:n|no|count|number|total|times|people|students|pupils)$/i.test(v!)
    ? `how many went from each ${a} to each ${b}, a dot for each`
    : `${v} from each ${a} to each ${b}, a dot for each`;
};
const plainWord = (n: string): string =>'''))
