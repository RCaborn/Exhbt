G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
import re
p=G+'forms/grid.ts'
s=open(p,encoding='utf8').read()
a=s.index("/**\n * One list crossed with itself is a mix-up only where a name can be right"); b=s.index("/** Two columns of words that a count can cross.")
s=s[:a]+'''/**
 * One list crossed with itself is a mix-up only where one name was the right one and the other an answer: "a 4 read as a 4". The words say so ("mistaken
 * for", "heard as"), or a heading does ("Bird played", "Predicted"). Who asked whom, how people travelled before and after, and what two people made of
 * the same case hold the same names twice as well, and nobody there was taken for anybody.
 */
const mixedUp = (x: Col, y: Col, t: Table, m: Material): boolean => {
  const heads = [sayCol(t, x.name), sayCol(t, y.name)];
  return !changed(x, y) && (heads.some((h) => TRUE.test(h) || ANSWERED.test(h)) || MISTAKEN.test(`${heads.join(" ")}. ${words(t, m)}`));
};
const ANSWERED = /\\b(?:predict\\w*|classif\\w*|guess\\w*|answer(?:ed)?|chosen|chose|identified|recogni[sz]ed|read as|heard as|sorted as|label(?:led)?|said|assigned|detected)\\b/i;
/** Words that only a mix-up has. "Called" and "took" are in every log of who rang whom. */
const MISTAKEN =
  /\\b(?:mistook|mistak\\w+|confus\\w+|mix(?:ed|es|ing)? up|taken for|misread\\w*|mishear\\w*|misheard|heard as|sorted as|read as|labell?ed as|classed as|misclassif\\w+|predicted)\\b/i;
const BEFORE = /^(?:before|from|old|origin|was|start\\w*|left)\\b/i,
  AFTER = /^(?:after|to|new|destination|now|end\\w*|joined)\\b/i;
/** "Before" and "After", "From" and "To": what somebody had and what they went to. */
const changed = (x: Col, y: Col): boolean => {
  const [a, b] = [x, y].map((c) => plainWord(c.name)) as [string, string];
  return (BEFORE.test(a) && AFTER.test(b)) || (BEFORE.test(b) && AFTER.test(a));
};
'''+s[b:]
def one(x,y):
    global s
    assert s.count(x)==1,(s.count(x),x[:90]); s=s.replace(x,y)
one('''      if (like && !mixedUp(x.c, y.c, rows, t, m)) return;
''','''      const mixed = like && mixedUp(x.c, y.c, t, m);
''')
one('''      if (once && N.length !== 1) return;
      if (!once && t.n < 24) return;
''','''      const n = N.length > 1 ? N.filter((c) => COUNTS.test(sayCol(t, c.name))) : N;
      if (mixed ? once && n.length !== 1 : once && N.length > 0) return; // what stands for each pair that isn't a mix-up is `movesOf` or `longOf`
      if ((!once || !mixed) && t.n < 24) return;
''')
one('''      const turned = like ? TRUE.test(y.c.name) && !TRUE.test(x.c.name) : y.L.length > x.L.length;
      out.push({ a: turned ? y.c.name : x.c.name, b: turned ? x.c.name : y.c.name, same: like, n: both, ...(N[0] ? { v: N[0].name } : {}) });
''','''      const turned = mixed ? TRUE.test(y.c.name) && !TRUE.test(x.c.name) : like ? AFTER.test(plainWord(x.c.name)) : y.L.length > x.L.length;
      out.push({ a: turned ? y.c.name : x.c.name, b: turned ? x.c.name : y.c.name, same: mixed, n: both, ...(once && n[0] ? { v: n[0].name } : {}) });
''')
one('''const AGREES = /''','''const COUNTS = /\\b(?:n|no|count|number|times|frequency|freq|answers|responses|people|cases|trials)\\b/i;
const AGREES = /''')
one('''  let from = cs.find((c) => /^(?:before|from|first|old|origin|was|start\\w*|left)\\b/i.test(plainWord(c.name))),
    to = cs.find((c) => c !== from && /^(?:after|to|second|new|destination|now|end\\w*|joined)\\b/i.test(plainWord(c.name))),
''','''  let from = cs.find((c) => BEFORE.test(plainWord(c.name)) || /^first\\b/i.test(plainWord(c.name))),
    to = cs.find((c) => c !== from && (AFTER.test(plainWord(c.name)) || /^second\\b/i.test(plainWord(c.name)))),
''')
open(p,'w',encoding='utf8').write(s)
