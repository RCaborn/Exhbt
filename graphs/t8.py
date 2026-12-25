E='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5t/'
def sub(p,pairs):
    s=open(E+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:170])
        s=s.replace(a,b)
    open(E+p,'w',encoding='utf-8').write(s)
sub('draw/lines.ts',[
 ('''    // One line among its own readings has a short bar at each average. Words keep off it.
    const sideways = steps.length > 1 ? Math.min(...steps.slice(1).map((v, j) => Math.abs(x(v) - x(steps[j]!)))) : 60, bar = Math.min(11, sideways * 0.24);''',
  '''    // One line among its own readings has a short bar at each average. Words keep off it. Where the readings are few enough to count they lie over the bar, and it reaches out past them on both sides.
    const sideways = steps.length > 1 ? Math.min(...steps.slice(1).map((v, j) => Math.abs(x(v) - x(steps[j]!)))) : 60, fine = behind ? radius(behind.readings.length, s.look.dot, s.phone) : 0;
    const spread1 = new Map(behind ? steps.map((v) => { const qs = behind.readings.filter((q) => q.x === v); return [v, clump(qs.map((q) => y(q.v * sign)), 2 * fine + 0.9, Math.min(sideways * 0.36, sidePad + 3))] as const; }) : []);
    const counted = alone && !!behind && Math.max(...[...spread1.values()].map((q) => q.length)) <= FEW, bar = counted ? Math.min(sideways * 0.46, Math.max(11, ...[...spread1.values()].flat().map((q) => Math.abs(q) + fine + 5))) : Math.min(11, sideways * 0.24);''',1),
 ('''dots: { q: Reading; p: Pt }[] = [], fine = behind ? radius(behind.readings.length, s.look.dot, s.phone) : 0;''','''dots: { q: Reading; p: Pt }[] = [];''',1),
 ('''const qs = behind.readings.filter((q) => q.x === v), off = clump(qs.map((q) => y(q.v * sign)), 2 * fine + 0.9, Math.min(sideways * 0.36, sidePad + 3)); qs.forEach(''','''const qs = behind.readings.filter((q) => q.x === v), off = spread1.get(v)!; qs.forEach(''',1),
 ('''s.line(over ? "finding" : "guides", d, "gx-mean-back"); s.line(over ? "finding" : "guides", d, "gx-mid"); } } continue; }''',
  '''if (!counted) s.line(over ? "finding" : "guides", d, "gx-mean-back"); s.line(over ? "finding" : "guides", d, "gx-mid"); } if (counted) { const on = dots.filter((q) => marked.has(q.q.x) === over).map((q) => q.p); s.marks(over ? "finding" : "guides", over ? "strong" : "soft", on, fine * (over ? 1.12 : 1), { sole: true }); } } continue; }''',1),
])
sub('draw/strips.ts',[
 ('''if (q.is.length > 1) s.line(layer, tick, "gx-mean-back"); s.line(layer, tick, `gx-mean${text || tile ? "" : " gx-faded"}`);''',
  '''const counted = q.is.length <= FEW, near = counted ? q.is.filter((i) => Math.abs(at(i)[0] - px) < bold + 3) : []; if (q.is.length > 1 && !counted) s.line(layer, tick, "gx-mean-back"); s.line(layer, tick, `gx-mean${text || tile ? "" : " gx-faded"}`);
    // Few enough to count, every one of them shows: those the tick would hide lie over it.
    for (const on of [false, true]) s.marks(layer, on ? "strong" : "soft", near.filter((i) => hot(i) === on).map(at), on ? bold : rad, { sole: true });''',1),
 ('''Math.min(s.phone ? 18 : 26, (s.tall! - need()) / (sets.length - 1))''','''Math.min(44, (s.tall! - need()) / (sets.length - 1))''',1),
])
sub('draw/marks.ts',[('''/** Radius by how many marks there are:''','''/** The most readings at one place that a reader counts one by one. None of so few is hidden under the bar of their average. */
export const FEW = 12;

/** Radius by how many marks there are:''',1)])
