import re
R = '/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine13/'
BLOCK = re.compile(r'<<<<<<< ours\n(.*?)\|\|\|\|\|\|\| base\n(.*?)=======\n(.*?)>>>>>>> theirs\n', re.S)

def settle(name, answers):
    s = open(R + name, encoding='utf-8').read()
    found = BLOCK.findall(s)
    assert len(found) == len(answers), (name, len(found), len(answers))
    it = iter(answers)
    def put(m):
        a = next(it)
        return a(m.group(1), m.group(2), m.group(3)) if callable(a) else a
    s = BLOCK.sub(put, s)
    assert '<<<<<<<' not in s and '>>>>>>>' not in s, name
    open(R + name, 'w', encoding='utf-8').write(s)
    print(name, len(found), 'settled')

def drop_paper(ours, base, theirs):
    i = theirs.index('/** What Haiku is sent to plan a graph from'); j = theirs.index('/** Words that speak of a scale')
    return theirs[:i] + theirs[j:]

settle('asked-draw.ts', [
    'import type { Paper } from "./paper";\nimport type { RawTable } from "./read";\n',
    drop_paper,
    lambda o, b, t: o + t[t.index('  const tens = '):],
    lambda o, b, t: 'export ' + o,
])
settle('draw/asked/cloud.ts', [
    'import { darkRows, downLine, frameOf, isLog, limitOf, marksOf, names, noteAt, noted, shade, yearSaid } from "./marks";\nimport { axisKind, limitSaid, roomy, spread } from "./lines";\n',
])

def said_marks(o, b, t):
    return o.replace('plain(v, dp, isLog(g))', 'plain(v, dp, isLog(g) || setting<string>(g, "upIs", "") === "tens")')

def place_marks(o, b, t):
    return o.replace('stepValues(g).indexOf(at)', '(stepIn(g).get(at) ?? -1)')

s = open(R + 'draw/asked/marks.ts', encoding='utf-8').read()
n = len(BLOCK.findall(s)); print('marks blocks', n)
settle('draw/asked/marks.ts', [said_marks, place_marks, lambda o, b, t: o + '\n' + t][:n] if n == 3 else [said_marks, lambda o, b, t: o])
settle('forms/asked.ts', [lambda o, b, t: t + o])

def imports(o, b, t):
    t = t.replace('  type One,\n} from "./marks";', '  type One,\n  yearSaid,\n} from "./marks";')
    return 'import { cutSaid, footNames, logSaid } from "./foot";\n' + t

settle('draw/asked/lines.ts', [
    imports,
    lambda o, b, t: t,
    lambda o, b, t: t,
    lambda o, b, t: t.replace('  if (lim) limitName(s, g, { x, y, left, right, top, foot });\n', '') + o,
])
s = open(R + 'draw/asked/lines.ts', encoding='utf-8').read()
for m in re.finditer(r'.*\blevel\b.*', s): print('level still:', m.group(0)[:200])
