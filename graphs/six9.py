G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
p=G+'test/round6-rows.mts'; s=open(p,encoding='utf-8').read()
i=s.index('    const g = await graph([file("report.md", `# Did the new van help?'); j=s.index('\n',i)
s=s[:i]+'''    const names2 = ["January to June", "July to December"], g = await graph([file("report.md", `# Did the new van help?\\n\\nWe counted late parcels each month for a year. The new van came in July.\\n\\n| Period | Late | Parcels |\\n|---|---|---|\\n${names2.map((n, k) => `| ${n} | ${at[k]![0]} | ${at[k]![1]} |`).join("\\n")}\\n\\nFrom January to June ${said[0]} of parcels were late. From July to December it was ${said[1]}.\\n`), csv], { kind: "shares", rowIs: "period", rowsAre: "periods", measure: "Late parcels", across: ["Late", "Parcels"], rows: names2.map((name, k) => ({ name, values: at[k]!.map(String) })), title: `Late parcels fell from ${said[0]} to ${said[1]} with the new van` });'''+s[j:]
open(p,'w',encoding='utf-8').write(s)
