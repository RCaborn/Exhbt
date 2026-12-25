p='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/port5.mjs'
s=open(p,encoding='utf-8').read()
i=s.index("  code = code.replace(/(if \\([^()]*\\) )?console\\.log"); j=s.index('.replace(/new URL\\(`files\\/\\$\\{f\\}`',i)
print(s[i:j])
s=s[:i]+"  code = quiet(f, code)"+s[j:]
a='const HELPERS = { ...Object.fromEntries('
assert s.count(a)==1
s=s.replace(a,'''/** The code without what a run prints for its author: each console.log, and an if or a loop that does nothing else. */
function quiet(f, code) {
  const cuts = [], prints = (q) => ts.isExpressionStatement(q) ? ts.isCallExpression(q.expression) && /^console\\.(?:log|error)$/.test(q.expression.expression.getText()) : ts.isBlock(q) ? q.statements.length > 0 && q.statements.every(prints) : ts.isIfStatement(q) ? prints(q.thenStatement) && (!q.elseStatement || prints(q.elseStatement)) : ts.isForOfStatement(q) || ts.isForStatement(q) || ts.isForInStatement(q) ? prints(q.statement) : false;
  const walk = (q) => { if (prints(q) && !ts.isBlock(q)) cuts.push([q.getStart(), q.end]); else ts.forEachChild(q, walk); }; walk(parse(f, code));
  for (const [a, b] of cuts.reverse()) code = code.slice(0, a) + code.slice(b); return code;
}
'''+a)
open(p,'w',encoding='utf-8').write(s)
