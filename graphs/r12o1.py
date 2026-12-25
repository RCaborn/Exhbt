p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/test/orbit-tables.ts'; s=open(p,encoding='utf8').read()
a='''  loopbus: of("bus.csv",'''
assert s.count(a)==1
new='''  // One person's tries and then the next person's: each new person starts again at the first try, and nobody goes back through them.
  tries: of("tries.csv", [["team", "rule", "player", "try", "tokens"], ...["A1", "A2", "A3", "B1", "B2", "B3"].flatMap((g, j) => ["p", "q", "r", "s"].flatMap((p, i) => Array.from({ length: 10 }, (_, k): Row => [g, g[0] === "A" ? "Alone" : "Shared", `${g}-${p}`, k + 1, Math.round(11 + (j < 3 ? -0.7 : 0.4) * k + ((k * 7 + i * 5 + j * 3) % 9) - 4)])))], "# Does sharing hold up?\\n\\nTwenty-four players made ten tries each, in teams of four. Tokens put in fell from 11 to 5 for those alone. They went round again after a break."),
  shifts: of("shifts.csv", [["ward", "nurse", "hour", "steps"], ...["North", "South", "East"].flatMap((w, j) => ["a", "b", "c"].flatMap((n, i) => Array.from({ length: 8 }, (_, k): Row => [w, `${w} ${n}`, k + 1, 900 - k * 40 + ((k * 11 + i * 7 + j * 5) % 13) * 9])))], "# When do nurses walk most?\\n\\nNine nurses wore a counter for a shift of eight hours. Steps fell through the shift as they came back to the desk."),
'''
s=s.replace(a,new+a); open(p,'w',encoding='utf8').write(s)
