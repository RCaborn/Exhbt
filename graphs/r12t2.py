import re
p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/test/round12.mts'; s=open(p,encoding='utf8').read()
i=s.index('/* ---- 5.'); j=s.index('/* ---- 6.')
new='''/* ---- 5. "Highest at 81": three rows are 81, and they stand together by their average. */
{
  const rows: Cells = [["Kiln", "Strength mean (MPa)", "Strength SD (MPa)", "n"], ["900C, a", 31.2, 2.1, 12], ["900C, b", 30.4, 1.9, 12], ["1000C, a", 38.9, 2.6, 12], ["1000C, b", 40.1, 2.2, 12], ["1100C, a", 41.0, 4.4, 12], ["1100C, b", 33.0, 4.0, 12]], report = "# How hot should the kiln be?\\n\\nTwelve tiles from each of two firings at each temperature were broken. The table has their average strength and standard deviation.\\n", m = await material("kilns.csv", rows, report);
  for (const [title, stands] of [["The highest average strength came at 1000C", true], ["The highest average strength came at 1100C", false], ["The lowest average strength came at 900C", true], ["The lowest average strength came at 1100C", false], ["Nearly the highest average strength came at 1100C", true], ["Strength at 1100C varied most", true]] as [string, boolean][]) { const g = drawn("boxes", m, { title, measure: "Strength", rowIs: "firing", rowsAre: "firings", strong: [] }); is(`"${title}" ${stands ? "stands" : "gives way"}`, !!g && (g.recipe.origin !== "code") === stands, g ? `${fill(g.recipe.title, g.recipe)} | ${g.recipe.misses?.join("; ")}` : "nothing drawn"); }
}

'''
s=s[:i]+new+s[j:]
open(p,'w',encoding='utf8').write(s)
