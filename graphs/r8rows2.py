import re
P='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/r8rows.py'
s=open(P,encoding='utf8').read()
a=s.index("one('const x = scale(lo, hi, left, right);'"); b=s.index('\n',a)
s=s[:a]+r'''one('const x = scale(lo, hi, left, right);\n  if (s.words && phone && side && o.span','const x = scale(lo, hi, left, right), /* Where a dot\'s number begins: clear of the dot, and of the line through it. */ out = (d: Dot) => (d.span ? d.side * Math.max(d.side * (x(d.v) + d.side * (rad + GAP)), d.side * (x(d.span[d.side > 0 ? 1 : 0]) + d.side * (GAP + 1))) : x(d.v) + d.side * (rad + GAP));\n  if (s.words && phone && side && o.span')'''+s[b:]
# the two whole lines, from the spreads builder's own file
s=s.replace("open(sys.argv[2],'w'",r'''mine=open(sys.argv[3],encoding='utf8').read().split('\n')
r0=[l for l in mine if l.startswith('  const reach0 = ')]; c0=[l for l in mine if l.startswith("  // Each average's own spread, where the table gives it.")]; assert len(r0)==1 and len(c0)==1
one('  // Whom the recipe draws strong, or else whom the marked number is about.\n  const told = g.leads(), one = topRow(',c0[0]+'\n'+r0[0]+'\n  // Whom the recipe draws strong, or else whom the marked number is about.\n  const told = g.leads(), one = topRow(')
one('  const p = of(main), past = g.value(f?.against)?.value ?? g.lines().at(-1); if (f?.kind === "past" && p && past !== undefined) s.line("finding", `M${r1(x(sign < 0 ? Math.abs(past) : past))}','  if (reach) for (const want of [false, true]) for (const near of [false, true]) whiskers(s, want ? "finding" : "marks", want ? "strong" : "soft", seen.flatMap((q, j) => { const [a, b] = reach(q.i); return hot.has(q.i) === want && T.tight.has(q.k) === near ? [{ at: pts[j]![1], a: x(a), b: x(b) }] : []; }), "along", Math.min(5.5, F.rad) * (near ? CLOSE1 : 1));\n  const p = of(main), past = g.value(f?.against)?.value ?? g.lines().at(-1); if (f?.kind === "past" && p && past !== undefined) s.line("finding", `M${r1(x(sign < 0 ? Math.abs(past) : past))}')
open(sys.argv[2],'w\'''',1) if "mine=" not in s else s
s=s.replace("'w\\''","'w'").replace("print('fourteen edits in; two lines still to place')","print('sixteen edits in')")
open(P,'w',encoding='utf8').write(s)
