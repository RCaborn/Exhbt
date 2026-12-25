# One-off: the six places in the site's own files that named what the engine has changed.
W='/home/user/Exhbt/.claude/worktrees/graphport/'
def sub(f,pairs):
    s=open(W+f,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,a[:80],s.count(a)); s=s.replace(a,b)
    open(W+f,'w',encoding='utf-8').write(s)
sub('components/exhbt-editor/figures/graph/edit.ts',[
 ('people: "Each person" };','''people: "Each person", course: "In the order they came", sets: "In several sets at once", levels: "Step by step", within: "Shares within each group", tracks: "Strips side by side", skyline: "Every test at its place", funnel: "Each study by how exact it was", spots: "Where each one happened", round: "All the way round", stars: "Colour and brightness", vowels: "Vowels by where they are made", family: "A curve for each", asked: "As it was planned" };
/** A graph drawn as the plan asked for it goes by its shape. */
const ASKED_LOOK: Record<string, string> = { lines: "Lines", dots: "A dot for each", pairs: "Two dots joined", sides: "Groups side by side", whole: "The whole, split up", shares: "Shares", cloud: "One against the other", dates: "Along a time line" };'''),
 ('export const lookName = (r: Recipe): string => LOOK[r.small ?? r.form]!;','export const lookName = (r: Recipe): string => (r.form === "asked" ? ASKED_LOOK[String(r.set?.shape)] : undefined) ?? LOOK[r.small ?? r.form]!;'),
])
sub('components/exhbt-editor/figures/graph/from-files.ts',[('"holds", "gap", "chance", "unclear"','"holds", "chance", "unclear"')])
sub('components/graphs/drawn.ts',[('type Checked, type Laid, type Layer } from "./draw";','type Checked, type Laid, type Step } from "./draw";'),('theme: PortfolioTheme, upTo: Layer, small = false)','theme: PortfolioTheme, upTo: Step, small = false)')])
s=open(W+'components/graphs/Graph.tsx',encoding='utf-8').read(); import re
print([l[:160] for l in s.split('\n') if 'Layer' in l])
s=re.sub(r'(?<!\w)Layer(?!\w)','Step',s); open(W+'components/graphs/Graph.tsx','w',encoding='utf-8').write(s)
sub('lib/graph-words.ts',[('"only" | "gap" | "guide"','"only" | "guide"'),('  ["gap", r.gap ?? ""],\n','')])
E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine15/test/r14-h-kit.ts'
s=open(E,encoding='utf-8').read(); assert s.count('export { drawn, end, is, keeps, material, read, seen };')==1
s=s.replace('export { drawn, end, is, keeps, material, read, seen };','export { drawn, keeps, material, read, seen };'); open(E,'w',encoding='utf-8').write(s)
print(s[:700])
