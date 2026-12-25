W='/home/user/Exhbt/.claude/worktrees/graphsix/'
def sub(root,p,pairs):
    s=open(root+p,encoding='utf-8').read()
    for a,b,n in pairs:
        assert s.count(a)==n,(p,s.count(a),a[:140])
        s=s.replace(a,b)
    open(root+p,'w',encoding='utf-8').write(s)
sub(W,'components/portfolio/tiles/tile-graph.ts',[
 ('''/** Such a graph without its note is laid out again, so its rows close up and the number the note held stands by its own mark. */
const unnoted = (g: Checked): Checked => (prints(g) && g.recipe.note ? { ...g, recipe: { ...g.recipe, note: undefined, noteOn: undefined } } : g);
''','''/** Such a graph is laid out without its note, so its rows close up and the number the note held stands by its own mark. */
const unnoted = (g: Checked): Checked => (prints(g) ? { ...g, recipe: { ...g.recipe, note: undefined, noteOn: undefined, unclear: undefined } } : g);
''',1),
 ('''  let high = h;
  // A long table's rows close up as far as their words let them. Where that isn't enough it is drawn a little larger than the tile and brought down to it.
  for (const k of room.h === null ? [1] : CLOSER) {
    high = Math.round(h * k);
''','''  let high = h, first: GraphView | null = null;
  // A long table's rows close up as far as their words let them. Where that isn't enough it is drawn a little larger than the tile and brought down to it.
  for (const k of CLOSER) {
    high = Math.round(h * k);
''',1),
 ('''    if (reach <= high * 1.01 && reach >= high * (room.h === null ? 0.5 : 0.72)) return { ...ends(l), tall };
    // Too short for the tile at its own size, it won't fill it any better drawn larger.
    if (reach < high) break;
  }
''','''    if (reach <= high * 1.01 && reach >= high * (room.h === null ? 0.5 : 0.72)) {
      const drawn = { ...ends(l), tall };
      if (!l.said.some((t) => NAMELESS.test(t))) return drawn;
      // A line across it that found no room for its name is a line nobody can read: a step or two larger, most find it.
      first ??= drawn;
      if (k > NAMING) break;
    }
    // Too short for the tile at its own size, it won't fill it any better drawn larger. On a phone it is as tall as it likes.
    else if (first || room.h === null || reach < high) break;
  }
  if (first) return first;
''',1),
 ('''const CLOSER = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8];
''','''const CLOSER = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8];
/** The most of that for the sake of a line's name, and what the engine says of a line whose name it left out. */
const NAMING = 1.35, NAMELESS = /\\(the (?:upright line|line across)\\)$/;
''',1),
 ('''/** "3.58 m", "+£246", "1:18" and "19.0%": a number and its unit. */
''','''/** "3.58 m", "£246", "1:18" and "19.0%": a number and its unit. */
''',1),
 (''' * The same drawing without the finding's note. What stays is what a reader needs to read it: the scales and their names,
 * the names of the groups, the name of the line that is drawn across it, and in a small table each value.
 */
''',''' * The same drawing without the finding's note. What stays is what a reader needs to read it: the scales and their names,
 * the names of the groups, and the name and value of the line that is drawn across it.
 */
''',1),
 ('''  // Dates have no scale to read but the years, so what the finding says of them stays.
  if (g.recipe.form === "dated") return bare(svg);
''','''  // Dates have no scale to read but the years, so what the finding says of them stays. A small table was drawn without its note.
  if (g.recipe.form === "dated" || prints(g)) return bare(svg);
''',1),
 ('''    const w = t.trim().toLowerCase().replace(/[\\s\\d.,%]+$/, "");
''','''    const w = t.trim().toLowerCase().replace(/,?\\s*[−+-]?[£$€]?\\d.*$/, "");
''',1),
 ('''      const stay = [...texts.matchAll(/<text[^>]*>([^<]*)<\\/text>/g)].filter((m) => names(m[1]!) || (prints(g) && isValue(m[1]!)));
''','''      let named = false;
      const stay = [...texts.matchAll(/<text[^>]*>([^<]*)<\\/text>/g)].filter((m) => (named = names(m[1]!) || (named && isValue(m[1]!))));
''',1),
])
