G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
p=G+'forms/grid.ts'; s=open(p,encoding='utf8').read()
a=s.index("const mixedUp = (x: Col, y: Col, t: Table, m: Material): boolean => {"); b=s.index("const BEFORE = /")
s=s[:a]+'''const mixedUp = (x: Col, y: Col, t: Table, m: Material): "heads" | "words" | null => {
  if (changed(x, y)) return null;
  const [a, b] = [sayCol(t, x.name), sayCol(t, y.name)] as const;
  if (RIGHT.test(a) !== RIGHT.test(b) || ANSWERED.test(a) !== ANSWERED.test(b)) return "heads";
  return MISTAKEN.test(words(t, m)) ? "words" : null;
};
/** What a heading calls the right one, and what it calls the answer. */
const RIGHT = /\\b(?:true|actual|played|shown|real|expert|target|stimulus|correct|reference)\\b/i,
  ANSWERED = /\\b(?:predict\\w*|classif\\w*|guess\\w*|answered|identified|recogni[sz]ed|read as|heard as|sorted as|labell?ed as|taken for|detected)\\b/i;
/** What a write-up says of a mix-up and of nothing else. "Predicted" is in every regression, and "confusing" in every survey. */
const MISTAKEN =
  /\\b(?:mistook|mistaken (?:for|as)|confused? (?:with|for|between)|confusion (?:between|matrix)|mix(?:ed|es|ing)? up|taken for|misread|misheard|heard as|read as|sorted as|labell?ed as|classed as|misclassif\\w+|mislabel\\w+)\\b/i;
'''+s[b:]
def one(x,y):
    global s
    assert s.count(x)==1,(s.count(x),x[:90]); s=s.replace(x,y)
import re
i=s.index("      const mixed = like && mixedUp(x.c, y.c, t, m);"); j=s.index("      if (",s.index("if (like && !mixed && !changed",i)+5)
s=s[:i]+'''      const why = like ? mixedUp(x.c, y.c, t, m) : null,
        two = cs.filter((z) => sameList(z.L, x.L)).length === 2,
        mixed = why === "heads" || (why === "words" && two);
      // Numbers are names only where the headings say that one was read as another: a 4 taken for a 9.
      if ((digits(x.c) || digits(y.c)) && !(why === "heads" && digits(x.c) && digits(y.c))) return;
      // One list twice over is worth crossing where it is what people had and what they went to. Three or more columns with one list are the answers to a survey.
      if (like && !mixed && !changed(x.c, y.c) && !two) return;
'''+s[j:]
open(p,'w',encoding='utf8').write(s)
p=G+'test/who-gave.mts'; s=open(p,encoding='utf8').read()
one('''  ["parents and children", ["Parent travelled by", "Child travels by"], "Children mostly travel as their parents did, by car or by bus."],
''','''  ["parents and children", ["Parent travelled by", "Child travels by"], "Children mostly travel as their parents did, by car or by bus."],
  ["two choices", ["Chosen in year 2", "Chosen in year 3"], "What a person chose in year 2 predicted what they chose in year 3. The question about cost was confusing."],
''')
one('''  is("two questions of one survey aren't crossed with each other", !o.length, JSON.stringify(o));
}
''','''  is("two questions of one survey aren't crossed with each other", !o.length, JSON.stringify(o));
  const codes = await material(
      "codes.csv",
      [["ID", "Q1 gender", "Q2", "Q3"], ...Array.from({ length: 60 }, (_, i) => [`S${i + 1}`, 1 + (i % 4), 1 + ((i * 3) % 4), 1 + ((i * 5 + 2) % 4)])],
      "# Codes\\n\\nAnswers are coded 1 to 4. Two answers to Q2 were mixed up when they were typed in. Q2 predicted Q3.\\n",
    ),
    c = grid.offers(codes.tables[0]! as never, codes as never);
  is("codes for answers are never one digit taken for another", c.every((q) => !q.set?.same), JSON.stringify(c));
}
''')
open(p,'w',encoding='utf8').write(s)
