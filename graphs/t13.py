E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/marks.ts',[('''/** How tall a mark stands, in its own radii, with the weight of its line. */
export const tallOf = (s: Shape): number => (paintOf(s) === "line" ? 2.92 : paintOf(s) === "fill" ? 2.1 : 2);
''','''/** How tall a mark stands, in its own radii, with the weight of its line. */
export const tallOf = (s: Shape): number => (paintOf(s) === "line" ? 2.92 : paintOf(s) === "fill" ? 2.1 : 2);
/** How much larger a light mark is drawn where a dark one lies on it, so that both show. A stroke only grows longer. */
export const behindOf = (s: Shape): number => (paintOf(s) === "line" ? 1.35 : 1.7);
''',1)])
sub('draw/rows.ts',[
 ('''  // In a tile the rows close up, and a mark is never taller than its row: a cross or a slanted stroke is half as tall again as a dot.
  const tag = s.tag, z = tickSize(s), rad = s.tall ? Math.min(R(s), (Math.max(17, (s.tall - 56) / rows.length) - 3) / Math.max(tallOf(s.look.soft), tallOf(s.look.strong))) : R(s), all = [''',
  '''  const n = rows.length, phone = s.phone, close = s.tall ? Math.max(17, (s.tall - 56) / n) : phone ? (n <= 8 ? 38 : n <= 14 ? 33 : 28) : n <= 8 ? 42 : n <= 14 ? 36 : n <= 22 ? 31 : 27;
  // No mark reaches into the next row: a cross or a slanted stroke is half as tall again as a dot, and the light one of a pair is drawn larger where the dark one lies on it.
  const rad = Math.min(R(s), (close - 3) / Math.max(tallOf(s.look.soft) * (rows.some((r) => r.dots.length > 1) ? behindOf(s.look.soft) : 1), tallOf(s.look.strong)));
  const tag = s.tag, z = tickSize(s), all = [''',1),
 (''' ...o.limits], phone = s.phone, n = rows.length, bold = (r: Row)''',''' ...o.limits], bold = (r: Row)''',1),
 ('rad * 1.7)','rad * behindOf(s.look.soft))',1),
])
