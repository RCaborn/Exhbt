G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/test/'
def sub(f,pairs):
    p=G+f; s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:140])
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
# how many rows a search looks at, over and over: the same on every machine, however busy
sub('round5-times.mts',[
 ('const took: [string, number][] = [];','const took: [string, number, number][] = [];'),
 ('took.push([name + how, ts[2]!]); }','took.push([name + how, ts[2]!, hunt(q, m, Infinity).work / 1e6]); }'),
 ('const worst = [...took].sort((x, y) => y[1] - x[1])[0]!; console.log(`   5,000 rows, 12 columns: ${took.map(([n, t]) => `${n} ${t.toFixed(0)} ms`).join("; ")}`); is(`the slowest search takes ${worst[1].toFixed(0)} ms, under 400`, worst[1] < 400, worst.join(": ")); }',
  '// Counted in rows looked at, which is the same on every machine: a clock reads more on a busy one.\n  const worst = [...took].sort((x, y) => y[2] - x[2])[0]!; console.log(`   5,000 rows, 12 columns: ${took.map(([n, t, k]) => `${n} ${t.toFixed(0)} ms, ${k.toFixed(2)} million rows looked at`).join("; ")}`); is(`the longest search looks at ${worst[2].toFixed(2)} million rows, no more than TIMES`, worst[2] <= TIMES, worst.join(": ")); }'),
])
sub('round5-splits.mts',[
 ('slow: string[] = []; let worst = 0, drew = true;','slow: string[] = []; let worst = 0, far = 0, drew = true;'),
 ('worst = Math.max(worst, mid); slow.push(`${what} ${Math.round(mid)} ms`);','worst = Math.max(worst, mid); const looked = hunt(c1, m, Infinity).work / 1e6; far = Math.max(far, looked); slow.push(`${what} ${Math.round(mid)} ms, ${looked.toFixed(2)} million rows looked at`);'),
 ('is("5,000 rows and 12 columns are searched in under 400 ms of processor time", worst < 400, `${Math.round(worst)} ms`);','is("a search of 5,000 rows and 12 columns looks at no more than SPLITS million", far <= SPLITS, `${far.toFixed(2)} million, ${Math.round(worst)} ms`);'),
])
sub('round5-behind.mts',[
 ('all: number[] = []; for (const how','all: number[] = [], looked: number[] = []; for (const how'),
 ('hunt(c, m); const u = process.cpuUsage();','looked.push(hunt(c, m, Infinity).work / 1e6); const u = process.cpuUsage();'),
 ('is("5,000 rows in under 400 ms", all[all.length - 1]! < 400, all.map((q) => q.toFixed(0)).join(", "));','is("a search of 5,000 rows looks at no more than BEHIND million", Math.max(...looked) <= BEHIND, looked.map((q) => q.toFixed(2)).join(", "));'),
 ('/* 5,000 rows and 12 columns, in processor time: other work on the machine doesn\'t count. */','/* 5,000 rows and 12 columns, counted in rows looked at: the same on every machine. The time is only printed. */'),
])
sub('round5-tables.mts',[
 ('/* ---------------- speed: big files, in processor time as the other tests count it, so that a busy machine doesn\'t fail them ---------------- */','/* ---------------- speed: big files, counted in rows looked at, which is the same on every machine; the time is only printed ---------------- */'),
 ('const BIG: Record<string, [Promise<InFile> | InFile, Copied, number]> = {','const BIG: Record<string, [Promise<InFile> | InFile, Copied, number, /** The most it may look at, in millions of rows. */ number]> = {'),
 ('two(of(all, "North"), of(all, "South")), 5000],','two(of(all, "North"), of(all, "South")), 5000, T1],'),
 ('rowIs: "month", dp: 2 }), 1980],','rowIs: "month", dp: 2 }), 1980, T2],'),
 ('two(mean(wide[0]!), mean(wide[5]!), "Site 1", "Site 6"), 104],','two(mean(wide[0]!), mean(wide[5]!), "Site 1", "Site 6"), 104, T3],'),
 ('rowIs: "ward", dp: 2 }), 4800],','rowIs: "ward", dp: 2 }), 4800, T4],'),
 ('"North", "South", 2), 4800],','"North", "South", 2), 4800, T5],'),
 ('for (const [name, [f, c, n]] of Object.entries(BIG))','for (const [name, [f, c, n, most]] of Object.entries(BIG))'),
 ('ms = Math.max(...t.map((q) => q.ms)); console.log(`speed: ${name}: ${t.map((q) => q.ms.toFixed(0)).join(", ")} ms of processor time,','looked = hunt(c, { ...m }, Infinity).work / 1e6; console.log(`speed: ${name}: ${t.map((q) => q.ms.toFixed(0)).join(", ")} ms of processor time, ${looked.toFixed(3)} million rows looked at,'),
 ('is(`speed: ${name}: under 400 ms`, ms < 400, `${ms.toFixed(0)} ms`); }','is(`speed: ${name}: no more than ${most} million rows looked at`, looked <= most, looked.toFixed(3)); }'),
])
