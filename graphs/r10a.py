R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:140]); wr(f,s.replace(a,b))
# 1. three times are three readings of one thing, never three parts of a whole
sub('forms/thirds-read.ts','const RUN = /','/** A moment, or a unit of time with a number: "8am", "13:00", "Week 6", "2019". Three of those are three readings, never three parts of one thing. */\nconst MOMENT = /^(?:(?:at|by|in)\\s+)?(?:\\d{1,2}(?:[:.]\\d{2})?\\s?(?:am|pm|a\\.m\\.|p\\.m\\.)|\\d{1,2}:\\d{2}(?::\\d{2})?|noon|midnight|midday|(?:morning|afternoon|evening|night)s?|(?:time|week|day|month|year|term|round|visit|wave|trial|test|reading|audit|quarter|q|t)\\s?\\d{1,4}|(?:1[5-9]|20)\\d{2}(?:\\s?[-\\u2013\\/]\\s?\\d{2,4})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?)(?:\\s+(?:count|cars|total|n))?$/i;\nconst RUN = /')
sub('forms/thirds-read.ts','q.parts.filter((p) => RUN.test(p)).length > 1) return null;','q.parts.filter((p) => RUN.test(p) || MOMENT.test(p.trim())).length > 1) return null;')
# 2 and 3. a thing's own number is no reading, and two goes at one reading are no curve
sub('forms/curve/line.ts','type Way = { x: Col; ys: Col[]; by?: Col };\n','''type Way = { x: Col; ys: Col[]; by?: Col };
/** A thing's own number, 1, 2, 3 down the page under "Site" or "Sample": it says which one, and is no reading of it. */
const serial = (t: Table, c: Col): boolean => { const v = kept(t).map((i) => c.num![i]!).filter((q) => !Number.isNaN(q)); return c.dp === 0 && !c.unit && /^(?:the\\s)?(?:site|sample|station|stop|point|plot|quadrat|transect|core|pit|hole|tree|house|home|street|ward|patient|participant|person|student|pupil|player|subject|case|record|entry|item|specimen|slide|plate|tube|well|cell|location|place|position|building|room|bed|farm|field|trial|test|run|trap|nest|box|pebble|stone|fossil|find|grave|page)(?:\\s(?:no\\.?|number|id|code|#))?$/i.test(plainName(c.name).trim()) && v.length >= 4 && v.every((q, k) => !k || q === v[k - 1]! + 1); };
/** "Titre 1" and "Titre 2" are two goes at one reading. */
const goes = (a: Col, b: Col): boolean => { const s = (c: Col) => plainName(c.name).toLowerCase().replace(/\\b(?:no\\.?|rep(?:eat|licate)?|run|trial|go|attempt)\\b|\\d+|\\b[a-c]\\b/g, " ").replace(/[^a-z]+/g, " ").trim(); return a !== b && s(a) !== "" && s(a) === s(b) && /\\d|\\b[a-c]\\b/i.test(plainName(a.name)) && /\\d|\\b[a-c]\\b/i.test(plainName(b.name)); };
''')
sub('forms/curve/line.ts','const cs = measures(t); if (cs.length < 2 || kept(t).length < 8) return null; const split','const cs = measures(t).filter((c) => !serial(t, c)); if (cs.length < 2 || kept(t).length < 8) return null; const split')
sub('forms/curve/line.ts','for (const x of cs) for (const y of cs) if (x !== y && x !== split?.col','for (const x of cs) for (const y of cs) if (x !== y && !goes(x, y) && x !== split?.col')
s=rd('test/round9-main.mts'); assert s.rstrip().endswith('end();')
s=s.rstrip()[:-len('end();')]+r'''
/* ---- three times aren't three parts, a site's number is no reading, two goes at one reading are no curve ---- */
const made = async (name: string, rows: (string | number)[][], text = "I measured these.") => (await planOf([file("report.md", `# A project\n\n${text}`), file(name, rows.map((r) => r.join(",")).join("\n"))])).paper.offers ?? [];
const many = (n: number, f: (i: number) => (string | number)[]) => Array.from({ length: n }, (_, i) => f(i));
for (const heads of [["8am", "1pm", "7pm"], ["08:00", "13:00", "19:00"], ["2001", "2011", "2021"], ["Week 1", "Week 6", "Week 12"], ["Monday", "Wednesday", "Friday"]]) is(`${heads.join(", ")} make no triangle`, !(await made("cars.csv", [["Street", ...heads], ...many(14, (i) => [`Street ${i + 1}`, 5 + (i * 7) % 11, 9 + (i * 5) % 13, 14 + (i * 3) % 17])], "I counted the parked cars on 14 streets.")).some((o) => o.form === "thirds"));
is("carbohydrate, protein and fat still do", (await made("diets.csv", [["Person", "Carbohydrate (%)", "Protein (%)", "Fat (%)"], ...many(14, (i) => { const p = 14 + (i * 5) % 12, f = 22 + (i * 7) % 13; return [`P${i + 1}`, 100 - p - f, p, f]; })], "Each person's diet as shares of energy.")).some((o) => o.form === "thirds"));
const path = many(12, (i) => [i + 1, i * 90, (3.6 - i * 0.19).toFixed(2)]);
const walk = await made("path.csv", [["Site", "Distance (m)", "Width (m)"], ...path], "I measured a path's width every 90 m from the car park.");
is("a site's own number is no reading", walk.length > 0 && !walk.some((o) => /^site\b/i.test(o.says)), walk.map((o) => o.says).join(" | "));
is("and the width is what is offered", walk.some((o) => /width along distance/i.test(o.says)), walk.map((o) => o.says).join(" | "));
const twice = await made("titres.csv", [["Day", "Titre 1 (cm3)", "Titre 2 (cm3)"], ...many(12, (i) => [i, (12.4 - i * 0.16).toFixed(2), (12.5 - i * 0.15).toFixed(2)])], "I set titre 1 against titre 2 to see that they agreed, on twelve days.");
is("two goes at one reading are no curve", !twice.some((o) => o.form === "curve" && /titre 1 along titre 2|titre 2 along titre 1/i.test(o.says)), twice.map((o) => o.says).join(" | "));
end();
'''
wr('test/round9-main.mts',s)
