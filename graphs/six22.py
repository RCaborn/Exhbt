W='/home/user/Exhbt/.claude/worktrees/graphsix/'
p=W+'e2e/tiles-draw.spec.ts'; s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:120]); s=s.replace(a,b)
rep('''/** How many pixels one of a drawing's own units is, on the wall it is drawn for. */
''','''/** How many pixels one of a drawing's own units is, on a phone's wall for "s" and a laptop's 1,200 pixels for "xl": the two walls a tile's room is worked out for. */
''')
rep('''        const px = pixels(tile, place, v).px * Math.min(...[...v.svg.matchAll(/font-size="([\\d.]+)"/g)].map((m) => Number(m[1])), 13);
        smallest.push(px);
        is(`${at}: words of 9 pixels at the least`, px >= 9, px.toFixed(1));
''','''        if (v.at !== "s" && v.at !== "xl") continue;
        const px = pixels(tile, place, v).px * Math.min(...[...v.svg.matchAll(/font-size="([\\d.]+)"/g)].map((m) => Number(m[1])), 13);
        smallest.push(px);
        is(`${at}: words of 10 pixels at the least`, px >= 10, px.toFixed(1));
''')
rep('''  // Most are far larger: only a long table comes near it.
  smallest.sort((a, b) => a - b);
  expect(smallest.length).toBeGreaterThan(100);
  expect(smallest[Math.floor(smallest.length / 4)]!).toBeGreaterThan(11);
''','''  // Only a long table comes near it.
  smallest.sort((a, b) => a - b);
  expect(smallest.length).toBeGreaterThan(100);
  expect(smallest[Math.floor(smallest.length / 4)]!).toBeGreaterThanOrEqual(13);
''')
open(p,'w',encoding='utf-8').write(s)
