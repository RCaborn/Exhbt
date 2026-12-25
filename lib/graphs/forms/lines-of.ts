/** The line along which a grid of readings passes a value, worked out plainly: it runs between two readings that stand side by side, nearer the one that is closer to the value. */
export type Chain = { pts: [number, number][]; /** It comes back to where it began. */ closed: boolean };

/** `V[j][i]` is the reading at `X[i]`, `Y[j]`, and null where there is none. No line is drawn into a square that has fewer than three readings at its corners. */
export function lineAt(
  X: readonly number[],
  Y: readonly number[],
  V: readonly (readonly (number | null)[])[],
  at: number,
  /** How near a reading it may come, as a share of the step: a reading keeps its own place, so the line never runs through one. */ clear = 0.3,
): Chain[] {
  const where = new Map<string, [number, number]>(),
    joins = new Map<string, string[]>(),
    up = (v: number) => v >= at;
  const edge = (i: number, j: number, k: number, l: number): string | null => {
    const a = V[j]![i]!,
      b = V[l]![k]!;
    if (up(a) === up(b)) return null;
    const id = `${i},${j},${k},${l}`,
      f = Math.min(1 - clear, Math.max(clear, (at - a) / (b - a)));
    if (!where.has(id)) where.set(id, [X[i]! + (X[k]! - X[i]!) * f, Y[j]! + (Y[l]! - Y[j]!) * f]);
    return id;
  };
  const join = (a: string, b: string) => {
    joins.set(a, [...(joins.get(a) ?? []), b]);
    joins.set(b, [...(joins.get(b) ?? []), a]);
  };
  for (let j = 0; j + 1 < Y.length; j++)
    for (let i = 0; i + 1 < X.length; i++) {
      const c = [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ] as const,
        v = c.map(([a, b]) => V[b]![a] ?? null),
        gone = v.filter((q) => q === null).length;
      if (gone > 1) continue;
      const say = (p: readonly [number, number], q: readonly [number, number]) => {
        const [a, b] = p[1] < q[1] || (p[1] === q[1] && p[0] < q[0]) ? [p, q] : [q, p];
        return edge(a[0], a[1], b[0], b[1]);
      };
      if (gone) {
        const t = c.filter((_, k) => v[k] !== null),
          e = [say(t[0]!, t[1]!), say(t[1]!, t[2]!), say(t[0]!, t[2]!)].filter(Boolean) as string[];
        if (e.length === 2) join(e[0]!, e[1]!);
        continue;
      }
      const e = [say(c[0], c[1]), say(c[1], c[2]), say(c[3], c[2]), say(c[0], c[3])],
        on = e.filter(Boolean) as string[];
      if (on.length === 2) join(on[0]!, on[1]!);
      // Two corners over and two under, crosswise: the four together say which pair belongs together.
      else if (on.length === 4) {
        const mid = up((v[0]! + v[1]! + v[2]! + v[3]!) / 4) === up(v[0]!);
        if (mid) {
          join(e[0]!, e[1]!);
          join(e[2]!, e[3]!);
        } else {
          join(e[0]!, e[3]!);
          join(e[1]!, e[2]!);
        }
      }
    }
  const seen = new Set<string>(),
    out: Chain[] = [],
    walk = (from: string): Chain => {
      const ids = [from];
      seen.add(from);
      for (let q = from; ; ) {
        const next = joins.get(q)!.find((n) => !seen.has(n));
        if (!next) break;
        seen.add(next);
        ids.push(next);
        q = next;
      }
      const closed = ids.length > 2 && joins.get(ids.at(-1)!)!.includes(from);
      return { pts: ids.map((q) => where.get(q)!), closed };
    };
  for (const [id, l] of joins) if (l.length === 1 && !seen.has(id)) out.push(walk(id));
  for (const id of joins.keys()) if (!seen.has(id)) out.push(walk(id));
  return out.sort((a, b) => b.pts.length - a.pts.length);
}
