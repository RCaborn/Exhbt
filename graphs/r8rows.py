# r8rows.py <the polish builder's rows.ts> <where to write>: puts the spreads builder's edits onto it, each exactly once.
import sys
s=open(sys.argv[1],encoding='utf8').read()
def one(old,new,n=1):
    global s
    assert s.count(old)==n,(s.count(old),old[:140]); s=s.replace(old,new)
i=s.index('\n',s.rindex('import '))+1 if False else None
lines=s.split('\n'); k=max(j for j,l in enumerate(lines[:30]) if l.startswith('import ')); 
if './whisker' not in s: lines.insert(k+1,'import { reachOf, shows, whiskers, withSpread } from "./whisker";'); s='\n'.join(lines)
one('type Dot = { v: number; /** Which side of it its number stands. */','type Dot = { v: number; /** Where its spread starts and ends: a thin line through it, which its number stands clear of. */ span?: [number, number]; /** Which side of it its number stands. */')
one('all = [...rows.flatMap((r) => r.dots.map((d) => d.v)), ...o.limits]','all = [...rows.flatMap((r) => r.dots.flatMap((d) => [d.v, ...(d.span ?? [])])), ...o.limits]')
one('tails = s.words ? rows.flatMap((r) => r.dots.map((d) => ({ p: (d.v - lo) / (hi - lo), side: d.side, w: rad + GAP + 1 + long(d.label) }))) : [];','tails = s.words ? rows.flatMap((r) => r.dots.flatMap((d) => [{ p: (d.v - lo) / (hi - lo), side: d.side, w: rad + GAP + 1 + long(d.label) }, ...(d.span ? [{ p: (d.span[d.side > 0 ? 1 : 0] - lo) / (hi - lo), side: d.side, w: GAP + 2 + long(d.label) }] : [])])) : [];')
one('const x = scale(lo, hi, left, right);\n  if (s.words && phone && side && o.span','const x = scale(lo, hi, left, right), /* Where a dot\'s number begins: clear of the dot, and of the line through it. */ out = (d: Dot) => (d.span ? d.side * Math.max(d.side * (x(d.v) + d.side * (rad + GAP)), d.side * (x(d.span[d.side > 0 ? 1 : 0]) + d.side * (GAP + 1))) : x(d.v) + d.side * (rad + GAP));\n  if (s.words && phone && side && o.span')
one('d.side > 0 && x(d.v) + rad + GAP + long(d.label) > right + 2','d.side > 0 && out(d) + long(d.label) > right + 2')
one('from = c + d.side * (rad + GAP)','from = out(d)')
one('past = upon.some((q) => Math.abs(q - c) >= 1.5','past = !d.span && upon.some((q) => Math.abs(q - c) >= 1.5')
one('Number.isNaN(at.x) ? x(d.v) + d.side * (rad + GAP) : at.x','Number.isNaN(at.x) ? out(d) : at.x')
one('const xs = r.dots.map((d) => x(d.v)); s.room.hold({ x: Math.min(...xs) - rad, y: c - rad, w: Math.max(...xs) - Math.min(...xs) + 2 * rad, h: 2 * rad }, "mark");','const xs = r.dots.flatMap((d) => [x(d.v) - rad, x(d.v) + rad, ...(d.span ?? []).map((v) => x(v))]); s.room.hold({ x: Math.min(...xs), y: c - rad, w: Math.max(...xs) - Math.min(...xs), h: 2 * rad }, "mark");')
one('dots: [{ v: V[i]!, side: V[i]! < 0 ? -1 : 1, label: { text: textOf(i)','dots: [{ v: V[i]!, ...(reach ? { span: reach(i) } : {}), side: V[i]! < 0 ? -1 : 1, label: { text: textOf(i)')
one('const { x, mid, rad } = F, zero = F.cut || own?.[0] ? undefined : x(even ?? 0)','const { x, mid } = F, rad = reach ? F.rad * 0.82 : F.rad, zero = F.cut || own?.[0] ? undefined : x(even ?? 0)')
one('if (zero === undefined && !own) for (const y of mid) level(s, "ground", y, F.left - rad, F.right + rad, "gx-grid"); else if (zero !== undefined) { const soft = stem(false), strong = stem(true);','/* The one line in a row\'s shade is its spread: a rule in the page\'s own grey says how far it is from nothing. */ if (reach && zero !== undefined) { if (!own) s.line("ground", seen.map((q, j) => `M${r1(zero)} ${r1(pts[j]![1])}H${r1(pts[j]![0])}`).join(""), "gx-grid"); } else if (zero === undefined && !own) for (const y of mid) level(s, "ground", y, F.left - rad, F.right + rad, "gx-grid"); else if (zero !== undefined) { const soft = stem(false), strong = stem(true);')
one('read: (j) => ({ title: g.typed(yn, seen[j]!.i), rows: [{ text: called(seen[j]!.i) }] }) };','read: (j) => ({ title: withSpread(g, yn, seen[j]!.i), rows: [{ text: called(seen[j]!.i) }] }) };')
mine=open(sys.argv[3],encoding='utf8').read().split('\n')
r0=[l for l in mine if l.startswith('  const reach0 = ')]; c0=[l for l in mine if l.startswith("  // Each average's own spread, where the table gives it.")]; assert len(r0)==1 and len(c0)==1
one('  // Whom the recipe draws strong, or else whom the marked number is about.\n  const told = g.leads(), one = topRow(',c0[0]+'\n'+r0[0]+'\n  // Whom the recipe draws strong, or else whom the marked number is about.\n  const told = g.leads(), one = topRow(')
one('  const p = of(main), past = g.value(f?.against)?.value ?? g.lines().at(-1); if (f?.kind === "past" && p && past !== undefined) s.line("finding", `M${r1(x(sign < 0 ? Math.abs(past) : past))}','  if (reach) for (const want of [false, true]) for (const near of [false, true]) whiskers(s, want ? "finding" : "marks", want ? "strong" : "soft", seen.flatMap((q, j) => { const [a, b] = reach(q.i); return hot.has(q.i) === want && T.tight.has(q.k) === near ? [{ at: pts[j]![1], a: x(a), b: x(b) }] : []; }), "along", Math.min(5.5, F.rad) * (near ? CLOSE1 : 1));\n  const p = of(main), past = g.value(f?.against)?.value ?? g.lines().at(-1); if (f?.kind === "past" && p && past !== undefined) s.line("finding", `M${r1(x(sign < 0 ? Math.abs(past) : past))}')
open(sys.argv[2],'w',encoding='utf8').write(s); print('sixteen edits in')
