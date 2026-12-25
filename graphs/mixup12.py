G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
p=G+'forms/grid.ts'; s=open(p,encoding='utf8').read()
def one(x,y):
    global s
    assert s.count(x)==1,(s.count(x),x[:90]); s=s.replace(x,y)
one('''      .filter((q) => q.L.length > 2 && q.L.length <= 24 && rows.length >= q.L.length * (t.n < 24 ? 2 : 3)),
''','''      .filter((q) => q.L.length > 2 && q.L.length <= 24 && rows.length >= q.L.length * (t.n < 24 ? 2 : 3))
      .filter((q) => !agreedOn(t, q.c)),
''')
one('''/** Two columns of words that a count can cross.''','''/** "Role A" and "Role B" where the file also has "Role agreed": two people read each row and settled it, and what they settled is what there is to count. */
const SETTLED = /[ _-]*\\b(?:agreed|final|consensus|resolved|settled)$/i;
const agreedOn = (t: Table, c: Col): boolean => {
  const n = plainWord(c.name),
    stem = n.replace(/[ -]*\\b(?:[a-c]|[1-3]|coder \\w+|rater \\w+)$/i, "").toLowerCase();
  return !SETTLED.test(n) && stem !== n.toLowerCase() && t.cols.some((q) => SETTLED.test(plainWord(q.name)) && plainWord(q.name).replace(SETTLED, "").toLowerCase() === stem);
};
/** Two columns of words that a count can cross.''')
open(p,'w',encoding='utf8').write(s)
p=G+'test/who-gave.mts'; s=open(p,encoding='utf8').read()
one('''/* ---------------- a whole number for each pair that is no count ---------------- */
''','''/* ---------------- two people read each row and then settled it ---------------- */
{
  const R = ["expert", "user", "host"],
    K = ["phone", "food", "car", "bank"],
    m = await material(
      "coding.csv",
      [
        ["ad", "role_A", "role_B", "role_agreed", "product"],
        ...Array.from({ length: 72 }, (_, i) => [`ad${i + 1}`, R[i % 3]!, R[(i % 7 ? i : i + 1) % 3]!, R[i % 3]!, K[(i * 5 + (i % 3)) % 4]!]),
      ],
      "# Voices in adverts\\n\\nTwo of us coded each advert and then agreed. Food adverts used a host, and bank adverts an expert.\\n",
    ),
    o = grid.offers(m.tables[0]! as never, m as never);
  is(
    "what the two agreed is counted, and neither one's own reading",
    o.length > 0 && o.every((q) => ![q.parts.name, q.parts.across].some((c) => c === "role_A" || c === "role_B") && !q.set?.same),
    JSON.stringify(o),
  );
}

/* ---------------- a whole number for each pair that is no count ---------------- */
''')
open(p,'w',encoding='utf8').write(s)
