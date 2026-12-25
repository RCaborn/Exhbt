p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/parted.ts'; s=open(p,encoding='utf8').read()
def put(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:120]); s=s.replace(a,b)
put('export function parted(t: Table, v: View, s: string, ms: Move[],','/** "Covering kept heights up": they needn\'t have risen, but they can\'t have fallen. By itself it claims no rise, so it counts only beside another half that moves. */\nconst HELD = /\\bke(?:pt|eps?)(?: (?!\\w+ing\\b)[\\w\'\\u2019-]+){1,3} up\\b/gi;\nexport function parted(t: Table, v: View, s: string, moved: Move[],')
put('  const cuts = [0,','  const held = [...s.matchAll(HELD)].filter((q) => !moved.some((m) => m.at >= q.index && m.at < q.index + q[0].length)).map((q) => ({ at: q.index, way: 1, word: q[0], held: true })), ms: (Move & { held?: boolean })[] = moved.length ? [...moved, ...(held as (Move & { held?: boolean })[])] : moved;\n  const cuts = [0,')
put('if (!w) return undefined; if (w !== m.way)','if (!w && !m.held) return undefined; if (m.held ? w < 0 : w !== m.way)')
open(p,'w',encoding='utf8').write(s)
