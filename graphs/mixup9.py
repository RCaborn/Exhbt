G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6/'
p=G+'test/who-gave.mts'; s=open(p,encoding='utf8').read()
x='''/* ---------------- one line for each answer, as before ---------------- */
'''
assert s.count(x)==1
s=s.replace(x,'''/* ---------------- the same names twice, a row where they are the same, and nobody taken for anybody ---------------- */

const WAYS = ["Car", "Bus", "Bike", "Walk"];
for (const [what, heads, words] of [
  ["before and after", ["Before", "After"], "I asked staff how they got to work before and after the new tram. Many who had driven moved to the bus."],
  ["two years", ["Travel 2019", "Travel 2024"], "The same people were asked in 2019 and again in 2024. Many who had driven went by bus five years later."],
  ["two coders", ["Coder A", "Coder B"], "Two of us coded each interview for how the person travelled, car or bus, and agreed on most."],
  ["parents and children", ["Parent travelled by", "Child travels by"], "Children mostly travel as their parents did, by car or by bus."],
] as const) {
  const each = WAYS.flatMap((a, i) => WAYS.map((b, j): [string, string, number] => [a, b, i === j ? 9 : ((i * 3 + j) % 4) + 1])),
    many = each.flatMap(([a, b, n]) => Array.from({ length: n }, (): [string, string] => [a, b]));
  for (const [how, rows, cols] of [
    ["a line for each person", many, [...heads]],
    ["a line for each pair", each, [...heads, "People"]],
  ] as const) {
    const m = await material("ways.csv", [[...cols], ...rows.map((r) => [...r])], `# How people travel\\n\\n${words}\\n`),
      o = grid.offers(m.tables[0]! as never, m as never);
    is(`${what}, ${how}: no mix-up`, o.every((q) => !q.set?.same && !/taken for/.test(q.says)), JSON.stringify(o));
    const g = o.length ? drawn("grid", m, { title: "Many who had driven went by bus", strong: ["Car", "Bus"], measure: "People" }) : null;
    is(`${what}, ${how}: nothing on the picture says who was right`, !g || !/taken for|diagonal|\\bright\\b/i.test(seen(g)), g ? seen(g) : "");
  }
}

/* ---------------- a whole number for each pair that is no count ---------------- */
{
  const m = await material(
      "marks.csv",
      [["School", "Subject", "Mark"], ...["Ash", "Beck", "Cove", "Dale", "Elm", "Firth"].flatMap((a, i) => ["Maths", "Art", "Latin", "Music", "French"].map((b, j) => [a, b, 50 + ((i * 7 + j * 11) % 30)]))],
      "# Marks\\n\\nAsh did best in Maths and Beck in Art. Each number is the average mark of one school in one subject.\\n",
    ),
    o = grid.offers(m.tables[0]! as never, m as never);
  is("an average mark is never drawn as so many dots", o.every((q) => q.set?.kind !== "count"), JSON.stringify(o));
}

'''+x)
open(p,'w',encoding='utf8').write(s)
