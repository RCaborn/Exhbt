R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def edit(f,pairs):
    s=open(R+f,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:140]); s=s.replace(a,b)
    open(R+f,'w',encoding='utf8').write(s)
# 1. a column by either of its names
edit('worked.ts',[
('const known = (c: Col): string[] => { const all = [...new Set([...(c.alias ? [c.alias.toLowerCase()] : []), ...wordsOf(c.say ?? c.name), ...wordsOf(c.name)])], own = all.filter((w) => !SMALL.test(w)); return (own.length ? own : all.filter((w) => w.length > 2)).map(stem); };',
 'const known = (c: Col): string[] => [...new Set(names(c).flat())];\n/** One list for each of its names, since a sentence uses one of them and not both: "DAP", or "dose area product". */\nconst names = (c: Col): string[][] => [c.alias, c.say, c.name].filter((s): s is string => !!s).map((s) => { const all = [...new Set(s === c.alias ? [s.toLowerCase()] : wordsOf(s))], own = all.filter((w) => !SMALL.test(w)); return (own.length ? own : all.filter((w) => w.length > 2)).map(stem); }).filter((l) => l.length);'),
('of = cols.map((c) => { const k = known(c), at = k.map((q) => (last ? w.lastIndexOf(q) : w.indexOf(q))).filter((i) => i >= 0); return { c, n: c.alias && w.includes(stem(c.alias)) ? 1 : at.length / (k.length || 1), at: at.length ? (last ? Math.max(...at) : -Math.min(...at)) : -99, k: at.length }; }).filter((q) => q.k > 0 && q.n >= 0.5);',
 'of = cols.map((c) => names(c).map((k) => { const at = k.map((q) => (last ? w.lastIndexOf(q) : w.indexOf(q))).filter((i) => i >= 0); return { c, n: at.length / (k.length || 1), at: at.length ? (last ? Math.max(...at) : -Math.min(...at)) : -99, k: at.length }; }).sort((a, b) => b.n - a.n || b.k - a.k)[0] ?? { c, n: 0, at: -99, k: 0 }).filter((q) => q.k > 0 && q.n >= 0.5);'),
])
# 2. a number that its own words name may be rounded further
edit('forms/curve/shared.ts',[
('export const agrees = (v: number, w: { v: number; dp: number }): boolean => {','/** A number as it was printed, where the words beside it already say what it is: "nearly 3 points per hour" for 2.8. */\nexport const near = (v: number, w: { v: number; dp: number }): boolean => Math.abs(Math.abs(v) - Math.abs(w.v)) <= 0.5 * 10 ** -w.dp + 1e-9;\nexport const agrees = (v: number, w: { v: number; dp: number }): boolean => {'),
])
s=open(R+'forms/curve/saidfit.ts',encoding='utf8').read(); assert s.count('import { agrees, type Say } from "./shared";')==1; n=s.count('agrees('); s=s.replace('import { agrees, type Say } from "./shared";','import { near, type Say } from "./shared";').replace('agrees(','near('); print('saidfit calls',n); open(R+'forms/curve/saidfit.ts','w',encoding='utf8').write(s)
# 3. the fitted curve comes first, and the plain ones give way
edit('offers.ts',[
('    for (const v of viewsOf(t).slice(0, 2)) had.push(','    const fits = fittedOf(t, m), lone = (o: Offer): boolean => fits.length > 0 && (o.form === "curve" && o.set?.kind === "line" && !o.set.cuts && !o.set.months || !!o.view && o.view.form === "cloud"); for (const o of had.filter(lone)) had.splice(had.indexOf(o), 1);\n    for (const v of viewsOf(t).slice(0, 2)) if (!(fits.length && v.form === "cloud")) had.push('),
('had.push(...got.filter((o) => !twice(o, had)).slice(0, OFFERS.table)); }\n','had.push(...got.filter((o) => !twice(o, had)).slice(0, OFFERS.table)); }\n    if (fits.length) had.sort((a, b) => Number(isFit(b)) - Number(isFit(a)));\n'),
('export function offersOf(m: Material): Offer[] {','/** A curve the write-up fitted, which gives back its own numbers, is the finding itself: it stands first, and a plain line or cloud through the same readings gives way to it. */\nconst isFit = (o: Offer): boolean => o.form === "curve" && o.set?.kind === "fitted";\nconst fittedOf = (t: Table, m: Material): Offer[] => { try { return formOf("curve")!.offers(t, m).filter((o) => isFit(o) && !ofSerial(t, o)); } catch { return []; } };\n/** An average that only goes into another sum isn\'t what was found: the background of a picture, once the contrast has been worked out from it. */\nconst goesIn = (t: Table, o: Offer): boolean => o.form === "boxes" && !!o.parts.mid && t.cols.some((c) => !!c.work && c.work.sum.toLowerCase().includes(plainName(o.parts.mid!).toLowerCase()));\nexport function offersOf(m: Material): Offer[] {'),
('got = f.offers(t, m).filter((o) => !ofSerial(t, o));','got = f.offers(t, m).filter((o) => !ofSerial(t, o) && !goesIn(t, o));'),
('import { instead, recastOffers, withRecasts } from "./recast";','import { instead, recastOffers, withRecasts } from "./recast";\nimport { plainName } from "./num";'),
])
# 4. the answer's name for a scale, only where it isn't another column's
edit('graph5.ts',[
('    } const g = formed(() => formOf(o.form)!.fromFile(o, told, withRecasts(material)), misses,','    } const g = formed(() => formOf(o.form)!.fromFile(o, anothers(told.measure, o, material) ? { ...told, measure: undefined } : told, withRecasts(material)), misses,'),
('import { withRecasts } from "./recast";','import { withRecasts } from "./recast";\nimport { anothers } from "./anothers";'),
])
# 5. boxes: says of what, and a title that names a set of rows
edit('forms/boxes.ts',[
('says: `each ${/^(?:row|name|id|column \\d+)$/i.test(t.rowName)','says: `${f.heading && !/^(?:value|column \\d+)$/i.test(f.heading) ? `${low(f.heading)}, ` : ""}each ${/^(?:row|name|id|column \\d+)$/i.test(t.rowName)'),
('    const P = pair(g, t, R); if (P && /\\bthan\\b/i.test(t)','    // "Highest at 81 kVp", where three rows are 81 kVp: they stand together by their average.\n    const way = /\\b(?:highest|longest|largest|biggest|heaviest|tallest|greatest)\\b/i.test(t) ? 1 : /\\b(?:lowest|shortest|smallest|lightest)\\b/i.test(t) ? -1 : 0, sets = new Map<string, number[]>(); for (const r of R) { const k = r.name.split(",")[0]!.trim().toLowerCase(); (sets.get(k) ?? sets.set(k, []).get(k)!).push(r.mid); } if (way && !VARY.test(t) && !HEDGE.test(t) && sets.size > 1 && sets.size < R.length) { const M = [...sets].map(([k, v]) => ({ k, v: v.reduce((x, y) => x + y, 0) / v.length })).sort((p, q) => (q.v - p.v) * way), its = M.filter((q) => new RegExp(`(?<![\\\\w.])${q.k.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}(?!\\\\w|\\\\.\\\\d)`, "i").test(t)); if (its.length === 1 && its[0] !== M[0]) bad(`${inside(its[0]!.k)} isn\'t the ${way > 0 ? "highest" : "lowest"}`); }\n    const P = pair(g, t, R); if (P && /\\bthan\\b/i.test(t)'),
])
print('ok')
