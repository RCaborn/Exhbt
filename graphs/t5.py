p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/port5.mjs'; s=open(p,encoding='utf-8').read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:140]); s=s.replace(a,b)
sub('''  if (/import\\.meta/.test(code)) wrong.push(`test/${f} reads a file this script doesn't know`);''',
'''  if (/new URL\\("\\.\\.\\/draw\\//.test(code)) { code = code.replace(/new URL\\("\\.\\.\\/draw\\/(\\w+)\\.ts", import\\.meta\\.url\\)/g, 'join(process.cwd(), "components/graphs/draw/$1.ts")'); take("node:path", ["join"]); }
  if (/import\\.meta/.test(code)) wrong.push(`test/${f} reads a file this script doesn't know`);''')
sub('''  "round5-splits": "every reading either side of a line somebody named, and no line nobody did",
''','''  "round5-splits": "every reading either side of a line somebody named, and no line nobody did",
  "round6-left": "a worked-out number stands on the picture, a doubt is said once, and marks go by their shape",
  "round6-tiles": "a graph in a tile: rows, circles and names in the height it is given",
''')
open(p,'w',encoding='utf-8').write(s)
