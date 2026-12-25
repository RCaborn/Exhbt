R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
sub('test/forms.mts','''/* ratios with their ranges */''','''/* shares said in words */
const W = [{ key: "kept", value: 61.4, dp: 1, unit: "%", says: "still members at week 26" }, { key: "agree", value: 31, dp: 0, unit: "%", says: "agreed they had time to get skills signed off" }, { key: "no", value: 49.6, dp: 1, unit: "%", says: "disagreed they had time to get skills signed off" }, { key: "links", value: 15, dp: 0, of: 20, says: "links between the offices held by one adviser" }] as Parameters<typeof bind>[1], p = (t: string, text = "") => bind(t, W, text), pk = (t: string, text = "") => p(t, text).facts.map((f) => f.key).join(), same = (t: string) => fill(p(t).words, p(t)) === t;
for (const [t, k] of [["Half of them disagreed they had time for skills", "no"], ["Nearly a third agreed they had time to get skills signed off", "agree"], ["Three in ten agreed they had time for skills", "agree"], ["Three quarters of the links between the offices were one adviser\\u2019s", "links"], ["One adviser held three in four links between the offices", "links"], ["Six in ten were still members at week 26", "kept"], ["About three fifths were still members at week 26", "kept"]] as const) is(`"${t}" is tied to its number, and reads as it was typed`, pk(t) === k && same(t), `${pk(t)} | ${JSON.stringify(p(t))}`);
for (const t of ["Members fell by half over the year", "Time for skills came in the first half of the placement", "They agreed half an hour of skills was enough", "Skills took half as long", "The third week had most members", "Half the price, and still members"]) is(`"${t}" gives no share`, !pk(t) && !p(t).loose.length, JSON.stringify(p(t)));
is("a share no number bears out is loose", p("Two thirds of nurses agreed they had time for skills").loose.join() === "Two thirds", JSON.stringify(p("Two thirds of nurses agreed they had time for skills")));
{ const f = W[1]!, at = (v: number) => ({ ...f, value: v }); is("after an edit the words stay while they hold", portionAgain("a third", at(34), true) === "a third"); is("then the number takes their place before \\u201cof\\u201d", portionAgain("A third", at(58), true) === "58%"); is("and elsewhere the title has to go", portionAgain("a third", at(58), false) === null); is("a number in figures is no share in words", portionAgain("31%", at(58), true) === undefined); }

/* ratios with their ranges */''')
sub('test/forms.mts','import { bind } from "../forms/kit";','import { bind, portionAgain } from "../forms/kit";')
