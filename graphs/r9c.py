R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def sub(f,a,b,n=1):
    s=open(R+f).read(); assert s.count(a)==n,(f,s.count(a),a[:120]); open(R+f,'w').write(s.replace(a,b))
sub('draw/scene.ts','''  /** How many labels asked. */
  asks = 0;''','''  /** How many labels asked. */
  asks = 0;
  /** The limit's name takes its place before the averages take theirs. */
  nameFirst = false;''')
sub('draw/index.ts','''  let keys = false;
  const at = (''','''  let keys = false, nameFirst = false;
  const at = (''')
sub('draw/index.ts','''s.hopes = G.hopes; s.keys = keys;''','''s.hopes = G.hopes; s.keys = keys; s.nameFirst = nameFirst;''')
sub('draw/index.ts','''    return s.want ? at(best.head, true) : s;
  };''','''    if (!s.want) return s;
    // Before a limit's name goes under the graph it is tried once more at each height, this time ahead of the averages' own names, which have more places to stand at.
    if (r.guide?.kind === "level" && !o.height && !nameFirst) { nameFirst = true; for (const head of new Set([best.head, 0, best.head + STEP, best.head + 2 * STEP])) { s = at(head, false); if (!s.asks) return s; } nameFirst = false; }
    return at(best.head, true);
  };''')
sub('draw/run.ts','''  const waits = nameLine?.(true) === false; label?.(); if (waits) nameLine!();''','''  const waits = s.nameFirst ? (nameLine?.(), false) : nameLine?.(true) === false; label?.(); if (waits) nameLine!();''')
