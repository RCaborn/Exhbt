import { about, cap, colOf, finish, groups, has, headed, kept, list, low, made, median, namesOf, number, numbers, squash, titleOf } from "./kit";
import { placeIn, placeSets, plainName, setOf, SUMS, type Place, type PlaceSet } from "./maps";
import { countSquares, darkOnes, dpOf, drawSquares, factsSquares, fewest, groupsOf, known, lead, ownSquares, measured, named as namedIn, per, pressSquares, speakSquares, tableSquares, tileSquares, together, told as asTold } from "./squares";
import type { Fault, Form, Graph, Made, Material, Offer, Table, Told } from "./types";

/**
 * Maps. A column of names or codes that all belong to one known set of places ("Tower Hamlets", "LB Tower Hamlets", "E09000030") becomes squares set out like
 * that map (maps.ts, squares.ts); a pair of coordinates becomes a dot at each place, true to scale (ground.ts).
 *
 * How many of something there are in a place follows how many people live there, so wherever the file has the people the map shows so many for each so many.
 */
const PEOPLE = /\b(?:population|residents?|inhabitants|people|persons|pop(?:n|ulation)?|headcount|mid[- ]?year estimate)\b/i, RATE = /%|\b(?:per|rate|share|percent\w*|proportion|average|mean|median|index|score|ratio|density|price|age|expectancy|income|pay|cost|level|temperature|gdp|turnout|change)\b/i, NOT = /\b(?:rank|ranking|code|id|fips|lat\w*|lon\w*|lng|easting|northing|year|x|y|order|area|hectares|km2|sq)\b/i;
type Col = Table["cols"][number];
type Hit = { col: Col; set: PlaceSet; at: Map<number, Place>; sums: number[]; lost: number[]; once: boolean };

/** The column that names places, and the known set its names belong to: every name in the set but for a few, and enough of the set there to make a map. */
function placed(t: Table): Hit | null {
  let best: { hit: Hit; score: number } | null = null; const rows = Array.from({ length: t.n }, (_, i) => i);
  for (const col of t.cols) {
    if (col.made || col.num && !col.levels || col.type === "date" || col.type === "number") continue; const words = [...new Set(col.raw.map((r) => squash(r ?? "")).filter(Boolean))]; if (words.length < 4 || words.length > 400 || words.slice(0, 40).every((w) => !placeSets().some((s) => placeIn(s.id, w)))) continue;
    for (const set of placeSets()) {
      const of = new Map(words.map((w) => [w, placeIn(set.id, w)] as const)), found = new Set([...of.values()].filter((p): p is Place => !!p)), none = words.filter((w) => !of.get(w)), sums = none.filter((w) => SUMS.test(plainName(w)) || set.parts && Object.keys(set.parts).some((k) => plainName(k) === plainName(w))), lost = none.length - sums.length;
      const room = roomFor(set, found), share = found.size / room.length; if (found.size < 4 || share < (set.places.length > 100 ? 0.5 : 0.34) || lost > (set.id === "world" ? words.length * 0.3 : Math.max(set.places.length > 100 ? 4 : 1, words.length * 0.06))) continue;
      const score = found.size * 10 + share * 6 - (set.id === "england-2019" ? 0.5 : 0) - lost * 5; if (best && score <= best.score) continue; const at = new Map<number, Place>(); for (const i of rows) { const p = of.get(squash(col.raw[i] ?? "")); if (p) at.set(i, p); }
      best = { score, hit: { col, set, at, sums: rows.filter((i) => sums.includes(squash(col.raw[i] ?? ""))), lost: rows.filter((i) => none.includes(squash(col.raw[i] ?? "")) && !sums.includes(squash(col.raw[i] ?? ""))), once: new Set([...at.values()]).size === at.size } };
    }
  }
  return best?.hit ?? null;
}
/** The squares that are drawn: all of a set, or only the parts of it that a file is about, such as Africa. */
function roomFor(set: PlaceSet, found: ReadonlySet<Place>): Place[] {
  if (!set.parts) return set.places; const parts = [...new Set([...found].map((p) => p.part!))], some = set.places.filter((p) => parts.includes(p.part!)); return parts.length <= Math.max(1, Object.keys(set.parts).length / 3) ? some : set.places;
}
/** What is counted and among whom, or what is given as it is. Best first. */
type Value = { v?: Col; n?: Col; people?: Col };
function values(t: Table, h: Hit): Value[] {
  const cs = numbers(t, 4).filter((c) => (PEOPLE.test(c.name) || !NOT.test(c.name)) && c !== h.col), people = headed(cs.filter((c) => c.dp === 0), PEOPLE) ?? headed(cs, PEOPLE), many = people && Math.max(...people.num!.filter((v) => !Number.isNaN(v))) >= 100 && !RATE.test(people.name) ? people : undefined, rest = cs.filter((c) => c !== many);
  const counts = (c: Col) => c.dp === 0 && !c.unit && !RATE.test(`${c.name} ${c.say ?? ""}`) && kept(t).every((i) => !has(c, i) || c.num![i]! >= 0), rates = rest.filter((c) => !counts(c)), made = many ? rest.filter(counts).map((n) => ({ n, people: many })) : rest.filter(counts).map((v) => ({ v }));
  // A rate the file has worked out already is the student's own, so it goes before one of ours.
  return [...rates.filter((c) => /\bper\b|\brate\b/i.test(c.name)).map((v) => ({ v })), ...made, ...rates.filter((c) => !/\bper\b|\brate\b/i.test(c.name)).map((v) => ({ v })), ...(!made.length && !rates.length && many ? [{ v: many }] : [])];
}
/** For every how many people: what the write-up says, or else what gives numbers a person can picture. */
function perWhat(t: Table, h: Hit, q: Value, text: string): number {
  if (/\bper (?:head|person|capita|resident)\b/i.test(text) && !/\bper [\d,]{3,}/i.test(text)) { const r = rate(t, h, q, 1); if (median(r) >= 1) return 1; } const typed = /\b(?:per|for every|for each|in every)\s+(1[\d,]*0|(?:a |one )?(?:hundred thousand|thousand|million))\b/i.exec(text)?.[1]?.toLowerCase(), k = typed ? (/^1/.test(typed) ? Number(typed.replace(/,/g, "")) : /hundred thousand/.test(typed) ? 1e5 : /million/.test(typed) ? 1e6 : 1e3) : 0; if (k >= 100) return k;
  return [1, 100, 1000, 1e4, 1e5, 1e6].find((p) => median(rate(t, h, q, p)) >= 3) ?? 1e6;
}
const rate = (t: Table, h: Hit, q: Value, k: number): number[] => [...h.at.keys()].filter((i) => t.keep[i] !== 0 && has(q.n!, i) && has(q.people!, i) && q.people!.num![i]! > 0).map((i) => (q.n!.num![i]! / q.people!.num![i]!) * k);
/** A column that sorts the places: inner and outer, regions, who runs the council. */
const sorts = (t: Table, h: Hit): Col | undefined => t.cols.find((c) => { if (c === h.col || c.made || c.type !== "group" || !c.levels || c.num || c.levels.length > 9 || c.levels.length < 2) return false; return c.levels.filter((l) => placeIn(h.set.id, l)).length < c.levels.length / 2; });
/** In a file with a row for each place and each year, the last year there is. */
function lastOf(t: Table, h: Hit): { col: Col; is: string } | null {
  for (const c of t.cols) { if (c === h.col || c.made || !/\b(?:year|date|period|quarter|month|wave)\b/i.test(c.name)) continue; const seen = new Set<string>(); let ok = true; for (const [i, p] of h.at) { const k = `${p.id}|${squash(c.raw[i] ?? "")}`; if (seen.has(k)) { ok = false; break; } seen.add(k); } if (!ok) continue; const words = [...new Set([...h.at.keys()].map((i) => squash(c.raw[i] ?? "")).filter(Boolean))]; if (words.length < 2) continue; const last = c.num ? squash(c.raw[[...h.at.keys()].sort((a, b) => c.num![b]! - c.num![a]!)[0]!]!) : words.sort().at(-1)!; return { col: c, is: last }; } return null;
}

function offers(t: Table, m: Material): Offer[] {
  const out: Offer[] = [], h = t.n > 3 ? placed(t) : null; if (!h) return out; const where = `on a map of ${mapName(h)}`, base = { form: "places" as const, table: t.id };
  if (!h.once) { const last = lastOf(t, h); if (last) { for (const q of values(t, h).filter((v) => ![v.v, v.n].includes(last.col)).slice(0, 2)) out.push(offer(q, { when: last.is, whenIn: last.col.name })); return out; }
    if (h.at.size >= 1.5 * new Set(h.at.values()).size) out.push({ ...base, parts: { name: h.col.name }, set: { map: "squares", rows: true }, says: `how many rows there are for each ${h.set.one}, ${where}` }); return out; }
  for (const q of values(t, h).slice(0, 3)) out.push(offer(q)); return out;
  function offer(q: Value, more: Record<string, string> = {}): Offer {
    const k = q.n ? perWhat(t, h!, q, m.wrote ?? m.text) : 0, sort = sorts(t, h!), what = low(((q.n ?? q.v)!.say ?? (q.n ?? q.v)!.name).split(/\s+/).slice(0, 5).join(" "));
    return { ...base, parts: { name: h!.col.name, ...(q.n ? { n: q.n.name, people: q.people!.name } : { v: q.v!.name }), ...(sort ? { group: sort.name } : {}) }, set: { map: "squares", ...(k ? { per: k } : {}), ...more }, says: `${what}${k ? ` for every ${k === 1 ? "person" : `${number(k)} people`}` : ""}, ${where}${more.when ? ` in ${more.when}` : ""}` };
  }
}
const mapName = (h: Hit): string => { const r = roomFor(h.set, new Set(h.at.values())), parts = h.set.parts ? [...new Set(r.map((p) => p.part!))] : []; return h.set.parts && r.length < h.set.places.length ? list(parts.map((p) => (/^(?:North|South|East|West) [A-Z]|^Yorkshire|^(?:Mid|North|South)/.test(p) && h.set.id !== "world" ? `the ${p}` : p))) : h.set.of; };

function squaresFrom(o: Offer, told: Told, m: Material, t: Table): Made {
  const h = placed(t); if (!h) return { miss: "the places aren't there" }; const S = h.set, when = typeof o.set?.when === "string" ? { col: colOf(t, String(o.set.whenIn))!, is: String(o.set.when) } : null, counted = o.set?.rows === true;
  const room = roomFor(S, new Set(h.at.values())), x0 = Math.min(...room.map((p) => p.x)), y0 = Math.min(...room.map((p) => p.y)), rowOf = new Map<Place, number>(), many = new Map<Place, number>(); for (const [i, p] of h.at) { if (when && squash(when.col.raw[i] ?? "") !== when.is) continue; if (counted && t.keep[i] === 0) continue; many.set(p, (many.get(p) ?? 0) + 1); if (!rowOf.has(p)) rowOf.set(p, i); }
  // The file's places in the file's order, and after them those it doesn't have, each an empty square.
  const Q = [...[...rowOf.keys()].filter((p) => room.includes(p)), ...room.filter((p) => !rowOf.has(p))], num = (part: string) => { const c = colOf(t, o.parts[part]); return c && { c, v: Q.map((p) => { const i = rowOf.get(p); return i === undefined || !has(c, i) ? null : c.num![i]!; }) }; }, v = counted ? null : num("v"), n = num("n"), people = num("people"), k = typeof o.set?.per === "number" ? o.set.per : 0, main = k ? n! : v;
  const text = m.wrote ?? m.text, aside = setAside(Q, text), gone = Q.map((p, j) => { const i = rowOf.get(p); return i !== undefined && (t.keep[i] === 0 || aside.has(p)) ? "left out" : counted ? "" : i === undefined || main!.v[j] === null || k && !people!.v[j] ? "no figure" : ""; }), group = colOf(t, o.parts.group), words = group ? Q.map((p) => { const i = rowOf.get(p); return i === undefined ? null : squash(group.levels && group.lv ? group.levels[group.lv[i]!] ?? "" : group.raw[i] ?? "") || null; }) : S.parts ? Q.map((p) => p.part ?? null) : null;
  const measure = counted ? cap(told.rowsAre && !new RegExp(S.many).test(told.rowsAre) ? told.rowsAre : "Rows") : "", N = { ...namesOf(t, o.parts), ...(counted ? { v: measure } : {}), ...(k || counted ? {} : { v: cap(told.measure?.split(",")[0] || namesOf(t, o.parts).v!) }), row: S.one, rows: S.many, ...(words && !group ? { group: S.id === "world" ? "Continent" : "Region" } : {}) }, L = words ? [...new Set(words.filter((w): w is string => !!w))] : [], cols = [groups("name", Q.map((p) => p.name)), groups("short", Q.map((p) => p.short)), made("x", Q.map((p) => p.x - x0)), made("y", Q.map((p) => p.y - y0)), ...(words && L.length > 1 ? [groups("group", words)] : []), ...(k ? [made("n", n!.v, n!.c.dp), made("people", people!.v, people!.c.dp)] : counted ? [made("v", Q.map((p) => many.get(p) ?? 0))] : [made("v", v!.v, v!.c.dp, v!.c.unit)]), groups("gone", gone.map((w) => w || null), ["left out", "no figure"])];
  const spoken = (told.title + " " + told.strong.join(" ")).toLowerCase(), named = Q.filter((p, j) => !gone[j] && [p.name, ...p.also.filter((a) => a.length > 3)].some((a) => spoken.includes(a.toLowerCase()))).map((p) => p.name), names1 = (l: string) => told.strong.some((s) => plainName(s) === plainName(l)) || new RegExp(`\\b${esc(plainName(l))}${S.parts && !group ? "" : "\\b"}`).test(plainName(told.title)), sure = !!group || L.some(names1), about1 = sure && L.length > 1 ? L.filter(names1) : [], leads = about1.length === L.length && L.length > 1 ? about1.sort((a, b) => plainName(told.title).indexOf(plainName(a)) - plainName(told.title).indexOf(plainName(b))).slice(0, 1) : about1.slice(0, 2);
  const lost = h.lost.map((i) => squash(h.col.raw[i] ?? "")), left = t.left.filter((l) => h.at.has(l.row)), notes = [...(lost.length ? [`${lost.length <= 4 ? list(lost) : `${number(lost.length)} other names`} ${lost.length === 1 ? "has" : "have"} no square on this map.`] : []), ...(k ? [`Each number is ${low(N.n!)} over ${low(N.people!)}, for every ${k === 1 ? "person" : `${number(k)} people`}.`] : []), ...(aside.size ? [...aside.values()].slice(0, 2) : left[0]?.why ? [cap(left[0].why)] : []), "The squares are one size, so a large place doesn't look like more."];
  return finish(places, { t, data: { rows: Q.length, cols }, names: N, by: "name", y: [k ? "n" : "v"], notes, set: { map: "squares", w: Math.max(...room.map((p) => p.x)) - x0 + 1, h: Math.max(...room.map((p) => p.y)) - y0 + 1, of: mapName(h), ...(S.coded ? { coded: true } : {}), ...(named.length ? { picked: named.slice(0, 3) } : {}), ...(k ? { per: k } : {}), ...(leads.length ? { about: leads } : {}), ...(counted || !k && v?.c.dp === 0 && !v.c.unit && !RATE.test(v.c.name) ? { adds: true } : {}), ...(when ? { when: when.is } : {}) } }, told, text);
}
/** The places the write-up says it left out, each with what it says of them next: "I left the City of London out of the comparison. It has 14 fountains and 8,600 residents, so its rate tells you nothing." */
function setAside(Q: readonly Place[], text: string): Map<Place, string> {
  const S = squash(text).split(/(?<=[.!?])\s+/), out = new Map<Place, string>(); S.forEach((s, j) => { if (!/\b(?:left|leave|leaves|leaving|leav\w*|took|taken|dropped)\b[^.]*\bout\b|\b(?:exclud\w+|omitted|omits?|not included?|did(?:n't| not) include|removed)\b/i.test(s)) return; for (const p of Q) if ([p.name, ...p.also].some((a) => a.length > 4 && new RegExp(`(?<![\\p{L}])${esc(a)}(?![\\p{L}])`, "iu").test(s)) && !Q.some((o) => o !== p && o.name.length > p.name.length && o.name.includes(p.name) && s.includes(o.name))) out.set(p, /^(?:It|Its|There|They|Their|With|That|This)\b/.test(S[j + 1] ?? "") ? S[j + 1]! : s); }); return out.size <= Math.max(2, Q.length / 8) ? out : new Map();
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What is wrong with a map of squares under its title. */
function wrong(g: Graph, title: string): Fault[] {
  const K = known(g); if (K.length < 4) return [{ rule: "M7", what: "fewer than four places have a number", ask: "What is the number for each place?" }]; const by = [...K].sort((a, b) => b.v - a.v), hot = K.filter((q) => darkOnes(g).has(q.i)), L = lead(g), low1 = fewest(title), high = /\b(?:most|highest|largest|biggest|top|longest)\b|\bthan (?:any|every|all)\b/i.test(title) && !low1, named = K.filter((q) => namedIn(g).includes(q.i));
  if (by[0]!.v === by.at(-1)!.v) return [{ rule: "M11", what: "every place has the same number" }];
  if (named.length === 1 && !L.length && (high || low1) && !/\b(?:second|third|among|one of|almost|nearly|mostly|most (?:places|areas|of))\b/i.test(title)) { const end = high ? by[0]! : by.at(-1)!; if (named[0]!.v !== end.v) return [{ rule: "M11", what: `the title says ${named[0]!.name} has the ${high ? "most" : "least"}, and ${end.name} does` }]; }
  if (L.length === 1) { const rest = groupsOf(g).filter((n) => n !== L[0]), mine = together(g, K.filter((q) => q.group === L[0])), other = together(g, K.filter((q) => rest.length && q.group && q.group !== L[0])), more = /\b(?:more|higher|times|double|twice|most|greater|better|longer|above)\b/i.test(title), less = /\b(?:fewer|less|lower|least|fewest|worse|shorter|half|below|lowest)\b/i.test(title), first = plainName(title).search(new RegExp(`\\b${esc(plainName(L[0]!))}\\b`)); if (more !== less && first >= 0 && first < 14 && (more ? mine < other : mine > other)) return [{ rule: "M11", what: `the title says ${L[0]} has ${more ? "more" : "less"}, and it hasn't` }]; }
  return hot.length ? [] : [{ rule: "M5", what: "nothing the title names is on the map" }];
}

export const places: Form = {
  id: "places",
  offers,
  fromFile(o, told, m) { const t = m.tables.find((q) => q.id === o.table); return !t ? { miss: "no such table" } : squaresFrom(o, told, m, t); },
  facts: (g) => factsSquares(g), draw: (s, g) => drawSquares(s, places, g), tile: (s, g) => tileSquares(s, places, g), count: (g, brief) => countSquares(g, brief), speak: (g) => speakSquares(g), table: (g) => tableSquares(g), press: (g, k) => pressSquares(g, k),
  own: (g) => ownSquares(g),
  means: (g, a) => wrong(g, a.title ?? titleOf(g)),
};
void about; void measured; void per; void dpOf; void setOf;
