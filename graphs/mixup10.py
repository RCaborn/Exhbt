G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
p=G+'forms/grid.ts'; s=open(p,encoding='utf8').read()
def one(x,y):
    global s
    assert s.count(x)==1,(s.count(x),x[:90]); s=s.replace(x,y)
one('''      // Numbers are names only where the same ones stand on both sides and the words say one was read as another: a 4 taken for a 9.
      if (
        (digits(x.c) || digits(y.c)) &&
        !(like && digits(x.c) && digits(y.c) && MIXED.test(`${sayCol(t, x.c.name)} ${sayCol(t, y.c.name)}. ${words(t, m)}`))
      )
        return;
''','''      const mixed = like && mixedUp(x.c, y.c, t, m);
      // Numbers are names only where the same ones stand on both sides and one was read as another: a 4 taken for a 9.
      if ((digits(x.c) || digits(y.c)) && !(mixed && digits(x.c) && digits(y.c))) return;
      // One list twice over is worth crossing where it is what people had and what they went to. Three or more columns with one list are the answers to a survey.
      if (like && !mixed && !changed(x.c, y.c) && cs.filter((z) => sameList(z.L, x.L)).length !== 2) return;
''')
one('''        return;
      const mixed = like && mixedUp(x.c, y.c, t, m);
      // A line for each pair''','''        return;
      // A line for each pair''')
open(p,'w',encoding='utf8').write(s)
p=G+'test/who-gave.mts'; s=open(p,encoding='utf8').read()
one('''/* ---------------- a whole number for each pair that is no count ---------------- */
''','''/* ---------------- answers to a survey, all with one list ---------------- */
{
  const SAID = ["Never", "Rarely", "Sometimes", "Often"],
    m = await material(
      "sleep.csv",
      [["ID", "Tired", "Late", "Naps"], ...Array.from({ length: 60 }, (_, i) => [`S${i + 1}`, SAID[i % 4]!, SAID[(i * 3 + 1) % 4]!, SAID[(i * 5 + 2) % 4]!])],
      "# Sleep\\n\\nSixty students said how often they were tired, went to bed late and took naps, from never to often.\\n",
    ),
    o = grid.offers(m.tables[0]! as never, m as never);
  is("two questions of one survey aren't crossed with each other", !o.length, JSON.stringify(o));
}

/* ---------------- a whole number for each pair that is no count ---------------- */
''')
open(p,'w',encoding='utf8').write(s)
