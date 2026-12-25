R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
# two judgements of one case need words for answers, or a column that says it is the truth
sub('forms/cases.ts','''    const truth = S.find((c) => c !== a && c !== b && !alike(c.name, a.name) &&''','''    // Three questions answered from 1 to 5 share their answers too, and none of them is the right one.
    const truth = S.find((c) => c !== a && c !== b && !alike(c.name, a.name) && (TRUTH.test(c.name.replace(/[_.]+/g, " ")) || [...all].some((l) => /[a-z]{2}/i.test(l))) &&''')
sub('forms/cases.ts','''/** Two columns of a table that answer the same question of the same row, and which cases count as yes in each. */''','''const TRUTH = /\\b(?:truth|true|label|labels|actual|correct|right|gold|answer|expected|expert|reference|real|target|key|class|diagnosis)\\b/i;
/** Two columns of a table that answer the same question of the same row, and which cases count as yes in each. */''')
# two measures in one line of words
sub('scales.ts''','''[across[1]!, across[0]!] : null) : null;
''','''[across[1]!, across[0]!] : null) : asked.length === 2 && !across.length ? halves(a.measure ?? "", asked) : null;
''')
sub('scales.ts','''  const asked = [file.x, ...file.y]''','''  /** "Jump height, cm, and sprint time, s": both measures in one line of words, each known by its unit. */
  const halves = (all: string, [h0, h1]: string[]) => { for (const q of all.matchAll(/,?\\s+(?:and|against|versus|vs\\.?|with|by)\\s+(?:the |their )?/gi)) { const [l, r] = [all.slice(0, q.index), all.slice(q.index + q[0].length)].map((n) => measured(n)); for (const [m, n] of [[l, r], [r, l]] as const) if (m?.name && n?.name && (m.unit || n.unit) && agrees(m, h0!) && agrees(n, h1!)) return [m, n]; } return null; };
  const asked = [file.x, ...file.y]''')
# a picture nobody asked for has to bear the title out
sub('means.ts','''function ofForm(f: Form, g: Checked, a: Around): Fault[] {''','''/** Every word on the picture of a form: what it counts, its names and headings, its rows, and what its numbers are of ("proof stress"). `not`: words that are the answer's own. */
const onIt = (f: Form, q: Graph, names: Record<string, string>, not: (s: string) => boolean = () => false) => { const t = f.table(q); return content([f.count(q, false), ...[...Object.values(names), ...t.heads].filter((s) => !not(s)), ...t.rows.slice(0, 60).flat(), ...f.facts(q).map((v) => v.says)].join(" ")); };
/** Whether a picture the answer didn't name shows what its title says: a number of the picture's own stands in the title, or most of what the title is about can be read off it. */
export function bears(g: Checked, title: string): boolean {
  const f = formOf(g.recipe.form); if (!f) return false; const shown = onIt(f, read(g), g.recipe.names), about = content(title), n = about.filter((w) => shown.some((x) => same(x, w))).length; return n >= Math.max(1, about.length * (/\\{F\\d+\\}/.test(g.recipe.title) ? 0.25 : 0.6));
}
function ofForm(f: Form, g: Checked, a: Around): Fault[] {''')
s=rd('means.ts'); i=s.index('  const t = f.table(q), shown = content([f.count(q, false)'); j=s.index(', about = content(`${a.title} ${a.finding ?? ""}`)',i); print(s[i:j][:400]); s=s[:i]+'  const shown = onIt(f, q, g.recipe.names, theirs)'+s[j:]; wr('means.ts',s)
sub('graph5.ts','''under(f, left, false, { ...door, kept: { failed: false, faults: [] } }) : null; if (d) {''','''under(f, left, false, { ...door, kept: { failed: false, faults: [] } }) : null; if (d?.every && bears(d.every, f!.title)) {''')
