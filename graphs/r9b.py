R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def sub(f,a,b,n=1):
    s=open(R+f).read(); assert s.count(a)==n,(f,s.count(a),a[:120]); open(R+f,'w').write(s.replace(a,b))

# 2. the rescue
sub('graph5.ts','''  // A picture code offered to draw: the one that was named, or another of the same table that can stand under these very words.
  const took = offerIn(second, paper) ?? offerIn(answer, paper); if (took) {
    const { a: f, list } = took, sure =''','''  /** The pictures code offered, in turn, under an answer's own words. `free`: where none bears them out, the first may stand under a title of code's own. */
  const under = (f: NonNullable<ReturnType<typeof mend>>, list: ReturnType<typeof named>, free: boolean, last: Door): Drawn | null => {
    const sure =''')
sub('graph5.ts','''misses, `${o.id}, ${o.form}`, { ...door, title: f.title, finding: f.finding, measure: f.measure }), code = g?.recipe.origin === "code"; if (g && !(code && o !== list[0])) return''','''misses, `${o.id}, ${o.form}`, { ...last, title: f.title, finding: f.finding, measure: f.measure }), code = g?.recipe.origin === "code"; if (g && !(code && (!free || o !== list[0]))) return''')
s=open(R+'graph5.ts').read()
a='''...(sure?.asks ? { first: sure.asks } : {}), misses }; }
  }
  let { best, many } = better(paper, answer, second, misses);'''
assert s.count(a)==1
s=s.replace(a,'''...(sure?.asks ? { first: sure.asks } : {}), misses }; }
    return null;
  };
  // The one that was named, or another of the same table that can stand under these very words.
  const took = offerIn(second, paper) ?? offerIn(answer, paper), named1 = took && under(took.a, took.list, true, door); if (named1) return named1;
  /** What an answer gave can't be drawn: every other picture code can draw of these files is held against its words, and only one that bears the title out is taken. Then code's own choice. */
  const last = (): Drawn => {
    const left = (paper?.offers ?? []).filter((o) => !took?.list.includes(o)); if (left.length) for (const a of [second, answer]) { const f = a === undefined ? null : safe<ReturnType<typeof mend>>(misses, "the answer", () => mend(a), null), d = f?.title && f.kind !== "none" ? under(f, left, false, { ...door, kept: { failed: false, faults: [] } }) : null; if (d) { misses.push({ id: "offer", what: "what the answer gave can't be drawn, and a picture of the files bears its title out" }); return d; } }
    return own();
  };
  let { best, many } = better(paper, answer, second, misses);''')
i=s.index('let { best, many } = better(paper, answer, second, misses);'); head,tail=s[:i],s[i:]
j=tail.index('\n}\n'); body,rest=tail[:j],tail[j:]
print('own() calls after it:',body.count('return own();'))
body=body.replace('return own();','return last();')
open(R+'graph5.ts','w').write(head+body+rest)

# 3. a share said in words
sub('forms/kit.ts','''export class Ties {''','''/* ---------------- a share said in words ---------------- */

const COUNTS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 }, PIECE: Record<string, number> = { half: 50, third: 33.3, quarter: 25, fifth: 20, tenth: 10 }, N = Object.keys(COUNTS).join("|");
const PORTION = new RegExp(`\\\\b(?:(nearly|almost|just under|not quite|under|less than|just over|over|more than|about|around|roughly|only|exactly)\\\\s)?(?:(?:(a|one|two|three|four)\\\\s)?(half|third|quarter|fifth|tenth)(s)?|(${N})\\\\sin\\\\s(?:every\\\\s)?(${N}))\\\\b`, "gi");
/** "Cut by half" is a change, "the first half" a stretch of time and "half the price" a ratio: none of them is a part of a whole. */
const NO_PART = /(?:\\b(?:first|second|third|last|other|each|every|per|and a|top|bottom|next|final|by|in|to|times|twice)|\\d)\\s$/i, NOT_OF = /^(?:-|\\s(?:way|an?\\b|hour|past|day|term|time|mile|year|marathon|dozen|century|as\\b|the (?:price|size|time|speed|cost|number|rate|amount|length|height|weight|distance|usual|normal)\\b|to\\b|later|longer|higher|lower|less|fewer|faster|slower|again|that|hearted|place|finisher))/i;
export type Portion = { at: number; end: number; text: string; /** Whether a share, in percent, is what the words say. */ holds: (share: number) => boolean };
/** "Nearly half", "two thirds", "nine in ten", wherever words give a part of a whole. */
export function portions(words: string): Portion[] {
  return [...words.matchAll(PORTION)].flatMap((q) => {
    const at = q.index, end = at + q[0].length, how = (q[1] ?? "").toLowerCase(), n = COUNTS[(q[2] ?? "").toLowerCase()] ?? 1, piece = (q[3] ?? "").toLowerCase(), many = COUNTS[(q[6] ?? "").toLowerCase()]; if (NO_PART.test(words.slice(0, at)) || NOT_OF.test(words.slice(end))) return [];
    if (piece ? (piece === "half" ? n > 1 || !!q[4] : !q[2] || (n > 1) !== !!q[4]) : COUNTS[q[5]!.toLowerCase()]! >= many!) return []; const p = piece ? Math.round(PIECE[piece]! * n * 10) / 10 : (100 * COUNTS[q[5]!.toLowerCase()]!) / many!, off = piece ? { half: 4, third: 4, quarter: 3, fifth: 2.5, tenth: 1.7 }[piece]! : Math.min(4, 100 / many! / 3);
    const holds = /^(?:nearly|almost|just under|not quite)$/.test(how) ? (x: number) => x < p + 0.5 && x > p - 8 : /^(?:under|less than)$/.test(how) ? (x: number) => x < p + 0.5 && x > p - 12 : /^(?:just over|over|more than)$/.test(how) ? (x: number) => x > p - 0.5 && x < p + (how === "just over" ? 8 : 12) : (x: number) => Math.abs(x - p) <= (/^(?:about|around|roughly)$/.test(how) ? off + 1 : off);
    return [{ at, end, text: q[0], holds }];
  });
}
/** What a number is as a share, in percent: one already, or a count out of its whole. */
const shareOf = (f: Vouched): number | null => (f.unit === "%" ? Math.abs(f.value) : f.of ? (100 * Math.abs(f.value)) / f.of : null);
/** A share in words after an edit: as it was while it still holds, the number where the words go on with "of", and nothing where they can't be put right. */
export function portionAgain(text: string, f: Vouched, of: boolean): string | null | undefined {
  const [q] = portions(text); if (!q || q.text !== text) return undefined; const now = shareOf(f); return now === null ? null : q.holds(now) ? text : of ? `${Math.round(now)}%` : null;
}

export class Ties {''')
sub('forms/kit.ts','''    const loose: string[] = []; let out = "", from = 0, of: number | undefined, whole: string | undefined;
    for (const w of written(words)) {''','''    const loose: string[] = []; let out = "", from = 0, of: number | undefined, whole: string | undefined;
    const parts = portions(words).flatMap((q) => {
      const f = this.vouched.flatMap((v, k) => { const s = shareOf(v); return s !== null && q.holds(s) ? [{ v, k, n: this.near(words, q.at, q.end, v.says) }] : []; }).sort((a, b) => b.n - a.n || a.k - b.k)[0]; if (f && f.n > 0) return [{ ...q, f: f.v }];
      if (/^\\sof\\b/.test(words.slice(q.end)) && this.vouched.some((v) => shareOf(v) !== null) && !written(this.text).some((w) => w.unit === "%" && q.holds(Math.abs(w.v)))) loose.push(q.text); return [];
    }), said = (to: number) => { while (parts.length && parts[0]!.at <= to) { const q = parts.shift()!, had = this.facts.find((x) => x.key === q.f.key && x.text === q.text), id = had?.id ?? `F${this.facts.length + 1}`; if (!had) this.facts.push({ id, kind: "value", table: this.table, cols: [], value: q.f.value, text: q.text, from: "all", key: q.f.key }); out += `${words.slice(from, q.at)}{${id}}`; from = q.end; } };
    for (const w of written(words)) {
      said(w.at);''')
sub('forms/kit.ts','''    return { words: out + words.slice(from), loose };
  }''','''    said(words.length); return { words: out + words.slice(from), loose };
  }''')
sub('recount.ts','''!v || near(v.value, x.value) ? x : { ...x, value: v.value, text: again(x.text, v.value, x.value) }; })''','''!v || near(v.value, x.value) ? x : (() => { const part = portionAgain(x.text, v, g.recipe.title.includes(`{${x.id}} of `)); if (part === null) gone = gone || g.recipe.title.includes(`{${x.id}}`); return { ...x, value: v.value, text: part ?? again(x.text, v.value, x.value) }; })(); })''')
s=open(R+'recount.ts').read(); import re
m=re.search(r'import \{([^}]*)\} from "\./forms/kit";',s); print(m and m.group(0))
