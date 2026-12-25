R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5r8/'
def rd(f): return open(R+f).read()
def wr(f,s): open(R+f,'w').write(s)
def sub(f,a,b,n=1):
    s=rd(f); assert s.count(a)==n,(f,s.count(a),a[:120]); wr(f,s.replace(a,b))
sub('forms/kit.ts','''parts = portions(words).flatMap((q) => {''','''parts = portions(words).flatMap((q) => {
      // "Half had failed by day 540": the half is what the day is of, and no share the picture could give.
      if (this.vouched.some((v) => ` ${v.says.toLowerCase()} `.includes(` ${q.text.toLowerCase().replace(/^\\S+ (?=half)/, "")} `))) return [];''')
# the test's long list: eleven names stay now, twenty say how many wait
s=rd('test/round8-drawn.mts'); i=s.index('/* ---- a long list ---- */'); j=s.index('if (lamps) for (const w of [340, 720])'); k=s.index('\n',j)
new='''/* ---- a long list ---- */
const PLACES = ["The market square in town", "A side road by the school", "The bus station at night", "A lane behind the bakery", "The path along the canal", "A bridge over the ring road", "The steps down to the beach", "A car park near the stadium", "The gate of the old mill", "A crossing by the hospital", "The corner of the park", "An alley off the high street", "The yard at the depot", "A bend in the river path", "The front of the library", "A lay-by on the hill", "The taxi rank by the hotel", "A gate into the allotments", "The underpass to the station", "A verge near the roundabout"], LUX = PLACES.map((_, i) => [40 + ((i * 7) % 11), 61 + ((i * 5) % 13)]);
const lampsOf = async (n: number) => (await both(`I measured the light at ${n} places before and after the new lamps.\\n\\n${prose(PLACES.slice(0, n), LUX.slice(0, n), ["Before", "After"])}\\n`, { finding: "The path along the canal gained most light from the new lamps.", kind: "pairs", measure: "Light at the ground, lux", across: ["Before", "After"], rows: list(PLACES.slice(0, n), LUX.slice(0, n)), rowIs: "place", rowsAre: "places", strong: ["The path along the canal"], title: "The path along the canal gained light from the new lamps", tested: `${n} places, each measured on two dry nights in November with the same meter` })).plain;
const short11 = await lampsOf(11), lamps = await lampsOf(20), written = (svg: string) => svg.replace(/<\\/text>\\s*<text[^>]*>|<[^>]+>/g, " ").replace(/\\s+/g, " ");
is("lists of eleven and of twenty long names are drawn", !!lamps && !!short11);
if (short11) for (const w of [340, 720]) { const p = page(short11, w); is(`${w}: a list of eleven names every row, whatever else the page says`, PLACES.slice(0, 11).every((q) => written(p.svg).includes(q)) && !/\\d+ more\\b/.test(p.shown), p.shown); is(`${w}: and what else it says keeps to forty words`, besideNames(p.svg) + countWords(p.shown) - countWords(p.svg) <= 40, `${besideNames(p.svg)} on it, ${countWords(p.shown)} in all`); }
'''
line=s[j:k].replace('n + said === 11','n + said === 20').replace('PLACES.filter((q) => p.svg.replace(/<\\/text>\\s*<text[^>]*>|<[^>]+>/g, " ").replace(/\\s+/g, " ").includes(q))','PLACES.filter((q) => written(p.svg).includes(q))').replace('length === 22','length === 40')
s=s[:i]+new+line+s[k:]; wr('test/round8-drawn.mts',s)
