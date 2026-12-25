E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/strips.ts',[
 ('import { BIG, cap, EDGE, fitRows, flank,','import { BIG, cap, EDGE, fitRows, flag, flank,',1),
 # 1 a tile
 ('''by = g.col(r.by), log = !!r.log?.length;
  const rows: number[] = [];''','''by = g.col(r.by), log = !!r.log?.length;
  /** A tile gives the height as well as the width. Its heading says what was found, so only the marks, their names and the scale are drawn, and they share that height. */
  const tile = s.words && !!s.tall && !dated, says = s.words && !tile;
  const rows: number[] = [];''',1),
 # 2 moves
 ('k % 2 === 0 || !s.words || !MOVED.test','k % 2 === 0 || !says || !MOVED.test',1),
 # 3 note
 ('const note0 = g.note(), names0','const note0 = tile ? null : g.note(), names0',1),
 ('const noted = g.noted(), about','const noted = tile ? null : g.noted(), about',1),
 # 4 large
 ('new Set<number>(!mid || !s.words || moved','new Set<number>(!mid || !says || moved',1),
 # 5 printed
 ('const printed = middles.map((v, k) => (v === undefined || (ends && !ends[k]) ? ""','const printed = middles.map((v, k) => (v === undefined || tile || (ends && !ends[k]) ? ""',1),
 # 7 what
 ('let what = mid && !slow && s.words ?','let what = mid && !slow && says ?',1),
 # 8 tick
 (': text ? reach[k]! + 5 : reach[k]! * 0.6 + 3, size',': tile ? reach[k]! + 3 : text ? reach[k]! + 5 : reach[k]! * 0.6 + 3, size',1),
 ('`gx-mean${text ? "" : " gx-faded"}`','`gx-mean${text || tile ? "" : " gx-faded"}`',1),
 # 11 dots may change size
 ('''  const bold = rad * (tail || dated ? 1.15 : 1.12);
  const piles = sets.map((q) => pile(q.is.map((i) => x(V[i]!)), d, roomy, up));
  const reach = piles.map((p) => Math.max(rad + 2, ...p.map(Math.abs)) + rad);''','''  let bold = rad * (tail || dated ? 1.15 : 1.12);
  const piled = () => sets.map((q) => pile(q.is.map((i) => x(V[i]!)), d, roomy, up)), reached = () => piles.map((p) => Math.max(rad + 2, ...p.map(Math.abs)) + rad);
  let piles = piled(), reach = reached();''',1),
 # 10 the line's name
 ('''  const guided = ((!side && sets.length > 1) || (s.phone && sets.length === 1)) && s.words && r.guide?.kind === "level" ? s.tag * LEAD + 9 : 0;''','''  // A line's name stands beside its head: in one row where either side has room for it, or else in more, or over it.
  const lineAt = r.guide?.kind === "level" && s.words ? g.lines().filter((v) => v >= lo && v <= hi).map(x).at(-1) : undefined, lineSaid = lineAt === undefined ? "" : (show && r.guide!.name) || g.limit() || g.value(r.guide!.at)!.text;
  const hung = lineAt !== undefined && (tile || s.m(lineSaid, s.tag, "r") + 10 > Math.max(lineAt, s.w - EDGE - lineAt)) ? flag(s, lineSaid, lineAt) : null;
  const guided = (tile || (!side && sets.length > 1) || (s.phone && sets.length === 1)) && s.words && r.guide?.kind === "level" ? (hung?.h ?? s.tag * LEAD) + 9 : 0;''',1),
 # 9 the rows
 ('''  sets.forEach((q, k) => {
    if (fold && k && k % m2 === 0) y += s.phone ? 16 : 14; if (moves[k])''','''  if (tile) {
    // What a row needs over and under the line its marks lie on. A name beside them may be taller than they are.
    const nameH = (k: number) => (sets[k]!.name ? nameOf[k]!.length * line : 0), headH = (k: number) => heads[k]!.length * line, own2 = (k: number) => reach[k]! + stub + 2;
    const over2 = (k: number) => (side ? Math.max(own2(k), headH(k) + nameH(k) / 2) : headH(k) + nameH(k) + (nameH(k) ? 4 : 0) + own2(k)), below2 = (k: number) => (side ? Math.max(up ? rad + 2 : own2(k), nameH(k) / 2) : up ? rad + 2 : own2(k));
    const between = (k: number) => (fold && k && k % m2 === 0 ? 8 : 0), foot2 = 13 + z * (1.4 + 1.24 * (dated ? 0 : wrap(g.title(vn), right, z, "r", s.m).length)), need = () => y + sets.reduce((a, _, k) => a + over2(k) + below2(k) + between(k), 0) + foot2;
    // The dots are as large as the height lets them be, and what is left over stands between the rows.
    while (need() + 4 * (sets.length - 1) > s.tall! && d > 1.9) { d *= 0.94; rad = Math.max(0.6, (d - (rows.length > 700 ? 0.6 : 1)) / 2); bold = rad * (tail ? 1.15 : 1.12); piles = piled(); reach = reached(); }
    const air = sets.length > 1 ? Math.max(3, Math.min(s.phone ? 18 : 26, (s.tall! - need()) / (sets.length - 1))) : 0;
    sets.forEach((_, k) => { if (k) y += air + between(k); tops.push(side ? y : y + headH(k) + (headH(k) ? 1 : 0)); y += over2(k); base.push(y); y += below2(k); });
  } else sets.forEach((q, k) => {
    if (fold && k && k % m2 === 0) y += s.phone ? 16 : 14; if (moves[k])''',1),
 # heads beside
 ('inset, side ? tops[k]! : tops[k]! - heads[k]!.length * line - 1,','inset, side ? tops[k]! : tops[k]! - heads[k]!.length * line - 1,',1),
 # 10 the name itself
 ('''  if (r.guide?.kind === "level" && s.words && aims.length) {
    const text =''','''  if (hung) s.write("guides", hung.lines, hung.x, head + 2, hung.anchor, { halo: true });
  else if (r.guide?.kind === "level" && s.words && aims.length) {
    const text =''',1),
])
