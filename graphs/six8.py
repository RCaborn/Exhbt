G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
p=G+'test/round6-rows.mts'; s=open(p,encoding='utf-8').read()
a='''  is("the hidden table gives each half's share under its own name", hidden(year()).includes('''
assert s.count(a)==1
b='''  {
    // The same months read from a file: 14 late of 120 parcels is one month's reading, not two, so the graph is of 12 months and says no other count.
    const csv = file("parcels.csv", ["month,late,parcels", ...months.map((m, i) => `${m},${A[i]},${B[i]}`)].join("\\n")), at = [[0, 6], [6, 12]].map(([i, j]) => [sum(A, i!, j!), sum(B, i!, j!)] as const), said = at.map(([p, q]) => `${pc(p, q).toFixed(1)}%`);
    const g = await graph([file("report.md", `# Did the new van help?\\n\\nWe counted late parcels each month for a year. The new van came in July.\\n\\nFrom January to June ${at[0]![0]} of ${at[0]![1]} parcels were late, which is ${said[0]}. From July to December ${at[1]![0]} of ${at[1]![1]} were late, which is ${said[1]}.\\n`), csv], { kind: "shares", rowIs: "period", rowsAre: "periods", measure: "Late parcels", across: ["Late", "Parcels"], rows: [{ name: "Before the new van", values: [`${at[0]![0]}`, `${at[0]![1]}`] }, { name: "With the new van", values: [`${at[1]![0]}`, `${at[1]![1]}`] }], title: `Late parcels fell from ${said[0]} to ${said[1]} with the new van` });
    is("twelve months from a file are drawn, each as one reading", !!g.every && g.every.data!.rows === 12 && g.every.recipe.form === "shares" && g.every.recipe.names.row === "month" && g.every.recipe.holds === undefined, [g.show, g.every?.recipe.form, g.every?.recipe.names, g.every?.recipe.holds, g.misses]);
  }
'''
s=s.replace(a,b+a); open(p,'w',encoding='utf-8').write(s)
