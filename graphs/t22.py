import io
p="test/break6.mts"; s=io.open(p,encoding="utf8").read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
sub(" * On the engine before round six (commit aed8a1e) 14 of the 36 read \"mended\", so round six brought those. The other 22 have never been seen to pass: if one won't, look at the check too.\n",
    " * On the engine before round six (commit aed8a1e) 14 of the 36 read \"mended\", so round six brought those. Three of the checks (M2, N1 and O2, T1) were written again once the drawings had changed: they had looked for\n * something the rules don't ask.\n")
sub('''const pics = new Map<string, Pic>(), bad: string[] = [];''','''const pics = new Map<string, Pic>(), shows = new Map<string, string>(), bad: string[] = [];''')
sub('''const { d } = await run(c); if (only)''','''const { d } = await run(c); shows.set(c.id, d.show); if (only)''')
sub('''  ["a title about both lines makes neither the story (M2: the gap)", () => !p("M2 plain").dark.some((t) => /^Men\\b/.test(t))],''',
    '''  ["a title about both lines makes neither the story (M2: the gap; both ends are printed the same way)", () => { const q = p("M2 plain"), drawnAs = (t: string) => new RegExp(`<text\\\\b([^>]*)>(?:<[^>]+>)*${t.replace(/[.£]/g, "\\\\$&")}<`).exec(q.html)?.[1]?.match(/class="([^"]*)"/)?.[1]; return !!drawnAs("£15.80") && drawnAs("£15.80") === drawnAs("£15.40") && !!drawnAs("Men") && drawnAs("Men") === drawnAs("Women"); }],''')
sub('''() => { const q = p("O2 every"), places = new Set([...q.html.matchAll(/<circle\\b[^>]*\\bcx="([\\d.]+)"[^>]*\\bcy="([\\d.]+)"/g)].map((m) => `${m[1]},${m[2]}`)); return places.size >= 18 || /\\b(?:same|share|more than one|on top)\\b/.test(`${sees(q)} ${q.press.join(" ")}`); }],''',
    '''() => ([["N1 plain", 15], ["O2 every", 18]] as const).every(([k, n]) => [720, 340].every((w) => { const h = layout(p(k).g, w).hits; return h.x.length === n && new Set(h.x.map((x, i) => `${x.toFixed(1)},${h.y[i]!.toFixed(1)}`)).size === n; }))],''')
sub('''  ["one wild reading doesn't leave the picture that comes first empty (T1)", () => { const q = p("T1 every"), x = [...q.html.matchAll(/<circle\\b[^>]*\\bcx="([\\d.]+)"/g)].map((m) => Number(m[1])).sort((a, b) => a - b); return x.length > 40 && x.at(-2)! - x[0]! > 200; }],''',
    '''  ["one wild reading doesn't leave the picture that comes first empty (T1: the averages come first, or the readings spread over a third of it)", () => { const x = [...layout(p("T1 every").g, 720).hits.x].sort((a, b) => a - b); return shows.get("T1") === "plain" || x.length > 40 && x.at(-2)! - x[0]! > 200; }],''')
io.open(p,"w",encoding="utf8").write(s)
