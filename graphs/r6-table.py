R='/tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine5/'
p='text-tables.ts'; s=open(R+p,encoding='utf-8').read()
for a,b in [
(""" *  D  "Old window: 1 of 6 found the hours", a count and its whole on each line
""",""" *  D  "Old window: 1 of 6 found the hours", a count and its whole on each line
 *  G  a whole table on one line, its headings each ending at a unit: "Load (N) Stretch (mm) 0 0 1 4.2 2 8.1"
"""),
("""  bare(body, used, add);
  const prose""","""  bare(body, used, add);
  together(body, used, add, (i, rest) => { lines[i] = rest; });
  const prose"""),
]:
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
s=s.rstrip('\n')+"""

const NUMBER = /^[-+\\u2212\\u2013~<>\\u2248]?[\\u00a3$\\u20ac]?\\d[\\d,]*(?:\\.\\d+)?%?$/;
/**
 * G: text pasted out of a PDF, or a page that kept no line breaks: the headings and every row run on in one line. The headings can be told apart only
 * where each ends at a unit in brackets, and the rows only where they all hold the same count of numbers, so nothing else is read this way. A row may open
 * with a name ("Oak 12 3.4"), or with a word and its number ("Beam 2 12 3.4"). What stands after the last row goes back to the prose.
 */
function together(lines: string[], used: Set<number>, add: Add, rest: (i: number, text: string) => void) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!; if (used.has(i) || line.length < 40 || line.length > 20_000 || !/\\([^()]{1,16}\\)\\s+\\S/.test(line)) continue;
    // The headings end at the last bracket with nothing but a row after it.
    const heads = [...line.matchAll(/([^()]+?)\\s*\\(([^()]{1,16})\\)(?=\\s)/g)]; let n = 0, end = 0; for (const h of heads) { if (h.index !== end || /[.!?;]\\s/.test(h[1]!) || n && NUMBER.test(h[1]!.trim().split(/\\s+/)[0]!)) break; n++; end = h.index + h[0].length; }
    if (n < 2 || n > 12) continue; const words = line.slice(end).trim().split(/\\s+/), is = (t?: string) => t !== undefined && (NUMBER.test(t) || isGap(t));
    const names = heads.slice(0, n).map((h) => squash(`${h[1]!} (${h[2]!})`)), caption = CAPTION.test(names[0]!) ? names[0]!.replace(/\\s*\\([^()]*\\)$/, "") : undefined;
    // Its caption ran into the first heading: the heading is what follows the last capital letter.
    if (caption !== undefined) { const k = names[0]!.search(/\\b[A-Z][^A-Z]*$/); if (k < 1) continue; names[0] = names[0]!.slice(k); }
    const rows: string[][] = []; let at = 0, named: boolean | null = null, lead = 0;
    while (at < words.length) {
      let k = at; while (k < words.length && !is(words[k])) k++; const name = words.slice(at, k), own = name.length > 0; if (named === null) named = own; if (own !== named || name.length > 6 || name.some((w) => /[.!?]$/.test(w) && w.length > 3)) break;
      let m = k; while (m < words.length && is(words[m]) && (own || m - k < n)) m++; const got = m - k; if (own && !rows.length) lead = got === n + 1 && /^\\d+$/.test(words[k]!) ? 1 : 0; if (got !== n + (own ? lead : 0)) break;
      rows.push([...(own ? [[...name, ...words.slice(k, k + lead)].join(" ")] : []), ...words.slice(k + (own ? lead : 0), m)]); at = m;
    }
    const left = words.slice(at).join(" "); if (rows.length < 3 || rows.length * n < 8 || is(words[at]) || named && new Set(rows.map((r) => r[0]!.toLowerCase())).size < rows.length || /^\\D{0,40}\\d/.test(left) && !/^[A-Z][a-z]/.test(left)) continue;
    used.add(i); if (left) { used.delete(i); rest(i, left); } add(named ? ["", ...names] : names, rows, i, caption && squash(caption.slice(0, caption.length - names[0]!.replace(/\\s*\\([^()]*\\)$/, "").length)));
  }
}
"""
open(R+p,'w',encoding='utf-8').write(s)
