W='/home/user/Exhbt/.claude/worktrees/graphsix/'; G='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
def sub(p,pairs):
    s=open(p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:120])
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
sub(W+'lib/graphs/recheck.ts',[('''    // One cell of a small table: its slice must leave exactly one row.
    case "value": {''','''    // What the rows of one group add up to.
    case "sum": {
      const v = isNumber(g, a) ? of(rows, a) : [];
      return v.length ? [v.reduce((p, q) => p + q, 0)] : null;
    }
    // One cell of a small table: its slice must leave exactly one row.
    case "value": {''')])
sub(W+'components/graphs/numbers.ts',[('''  mean: "Average",
  min: "Smallest",''','''  mean: "Average",
  sum: "Total",
  min: "Smallest",''')])
sub(W+'components/exhbt-editor/figures/graph/edit.ts',[('''    case "min":
    case "max":
      return `${{ mean: "Average", median: "Middle", min: "Smallest", max: "Largest" }[f.kind]} of''','''    case "sum":
    case "min":
    case "max":
      return `${{ mean: "Average", median: "Middle", sum: "Total", min: "Smallest", max: "Largest" }[f.kind]} of'''),
 ('''    case "rows":
      return [(d) => ({ value: d.rows })];''','''    case "sum":
      return [(d) => ({ value: sum(d, f.cols[0], on(d)) })];
    case "rows":
      return [(d) => ({ value: d.rows })];''')])
sub(G+'test/printed.mts',[('''    case "mean": return num(a) ? [mean(v(a!))] : null;''','''    case "mean": return num(a) ? [mean(v(a!))] : null;
    case "sum": return num(a) ? [sum(v(a!))] : null;''')])
s=open(G+'test/round6-lines.mts',encoding='utf-8').read(); a='/<text([^>]*)>(.*?)<\\/text>/gs'; assert s.count(a)==1,s.count(a); s=s.replace(a,'/<text([^>]*)>([\\s\\S]*?)<\\/text>/g'); open(G+'test/round6-lines.mts','w',encoding='utf-8').write(s)
