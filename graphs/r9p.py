R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:140]); wr(f,s.replace(a,b))
sub('said.ts','''  look(f.rows, "row"); if (f.pts.length) look(f.pts, "pt"); ''','''  look(f.rows, "row"); if (f.pts.length) look(f.pts, "pt");
  // "From 1745", where the places are blocks of years: 1745 is in "1745-49".
  const blocks = f.pts.map((n) => { const x = BLOCK.exec(n.trim()); return x ? [Number(x[1]), Number(x[3]!.length === 4 ? x[3] : `${x[1]!.slice(0, -x[3]!.length)}${x[3]}`)] as const : null; });
  if (blocks.filter(Boolean).length > 1) for (const t of toks) { if (!/^1\\d{3}$|^20\\d\\d$/.test(t.t) || /^\\s?[-\\u2013/]\\s?\\d/.test(raw.slice(t.end)) || /\\d\\s?[-\\u2013/]\\s?$/.test(raw.slice(0, t.at)) || !PLACED.test(raw.slice(0, t.at))) continue; const y = Number(t.t), ks = blocks.flatMap((b, k) => (b && y >= b[0] && y <= b[1] ? [k] : [])); if (ks.length === 1) found.push({ of: "pt", ks, at: t.at, end: t.end, full: 0.9, much: 1 }); }
  ''')
sub('said.ts','''/** Where a sentence names a row or a place across.''','''/** A block of years: "1745-49", "1745\\u20131749". */
const BLOCK = /^(1\\d{3}|20\\d\\d)\\s?(-|\\u2013|to)\\s?(\\d{4}|\\d{2})$/;
/** Where a sentence names a row or a place across.''')
s=rd('forms/scale.ts'); a='noun = told.rowsAre ? low(told.rowsAre) : n ? counted(text, n) : undefined'; assert s.count(a)==1
s=s.replace(a,'''noun = told.rowsAre && !/\\b(?:statement|question|item|prompt|answer|response|row|line|sentence|claim|aspect|theme)s?\\b/i.test(told.rowsAre) ? low(told.rowsAre) : n ? counted(text, n) : undefined'''); wr('forms/scale.ts',s)
