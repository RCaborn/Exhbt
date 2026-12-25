R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:140]); wr(f,s.replace(a,b))
sub('forms/steps.ts','''  let lo = 1, hi = top, turned = false''','''  // "From 1, strongly disagree, to 5, strongly agree", and "with 1 being strongly disagree and 5 strongly agree".
  const pair = (n: string, w: string): boolean => { const l = squash(w).split(" "); for (let k = Math.min(4, l.length); k > 0; k--) if (put(Number(n), l.slice(0, k).join(" "))) return true; return false; };
  if (words.size < 2) for (const x of text.matchAll(/(?<![\\d.,%\\u00a3$])(\\d{1,2}),\\s*([a-z][a-z ]{2,30}?),?\\s+(?:to|and|through|up to)\\s+(\\d{1,2}),\\s*([a-z][a-z ]{2,30})/gi)) if (pair(x[1]!, x[2]!) && pair(x[3]!, x[4]!)) break;
  if (words.size === 1) for (const x of text.matchAll(/\\b(?:and|to)\\s+(\\d{1,2})\\s+([a-z][a-z ]{2,30})/gi)) if (!words.has(Number(x[1])) && pair(x[1]!, x[2]!)) break;
  let lo = 1, hi = top, turned = false''')
sub('forms/steps.ts','''const x = /\\bfrom ["\\u201c]?((?:[a-z]+ ){0,3}[a-z]+?)["\\u201d]? to''','''const x = /(?:\\bfrom |[(,:\\u2013\\u2014-]\\s*)["\\u201c]?((?:[a-z]+ ){0,3}[a-z]+?)["\\u201d]? to''')
f='test/round9-main.mts'; s=rd(f); a='end();\n'; assert s.endswith(a)
s=s[:-len(a)]+'''/* ---- a rating in numbers, and the ways a write-up says what they mean ---- */
const CODES = [["Person", "Q1 The room was warm", "Q2 I could hear", "Q3 I would come again"], ...Array.from({ length: 40 }, (_, i) => [`P${i + 1}`, ...[0, 1, 2].map((j) => String(Math.max(1, Math.min(5, 5 - j - ((i * (j + 3)) % 3)))))])].map((r) => r.join(",")).join("\\n");
const scaled = async (how: string) => (await planOf([file("report.md", `# Talks\\n\\nI asked 40 visitors to rate three statements ${how}, after a talk.`), file("answers.csv", CODES)])).paper.offers?.some((o) => o.form === "scale") ?? false;
for (const how of ["from 1, strongly disagree, to 5, strongly agree", "(1 = strongly disagree, 5 = strongly agree)", "1 (strongly disagree) to 5 (strongly agree)", "from 1 for strongly disagree to 5 for strongly agree", "with 1 being strongly disagree and 5 strongly agree", "where 1 is strongly disagree and 5 is strongly agree", "on a five-point Likert scale from strongly disagree to strongly agree", "on a 5-point scale (strongly disagree to strongly agree)", "scored 1 to 5, strongly disagree to strongly agree", "from strongly disagree (1) to strongly agree (5)", "from 1 (never) to 5 (always)"]) is(`"${how}" is read as a scale`, await scaled(how));
for (const how of ["after 1 hour, often at night, and 5 more after that", "from 1 to 5", "and 5 agreed to come back"]) is(`"${how}" isn't`, !(await scaled(how)));
end();
'''; wr(f,s)
