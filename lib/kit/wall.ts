/**
 * Which pictures of a wall are hung four times the size, so that the wall ends in a full row at each of its widths: two across
 * on a phone, four, and five or six on a laptop. A large one takes the room of four. Six across comes out only with a number of
 * pictures that three goes into, so any other number hangs five across. e2e/affiliates-kit-rules.spec.ts hangs every wall up
 * to sixty.
 */
export const widestFor = (count: number): 5 | 6 => (count % 3 ? 5 : 6);

/** Hangs them in order, each in the first gap it fits, as the browser's grid does. Gives the rows, or null if a gap stays. */
export function hang(count: number, large: ReadonlySet<number>, across: number): number | null {
  const taken: boolean[][] = [];
  const free = (r: number, c: number, n: number) => c + n <= across && Array.from({ length: n * n }, (_, i) => !taken[r + Math.floor(i / n)]?.[c + (i % n)]).every(Boolean);
  for (let i = 0; i < count; i++) {
    const n = large.has(i) ? 2 : 1;
    let at = 0;
    while (!free(Math.floor(at / across), at % across, n)) at++;
    const r = Math.floor(at / across), c = at % across;
    for (let dr = 0; dr < n; dr++) for (let dc = 0; dc < n; dc++) (taken[r + dr] ??= Array<boolean>(across).fill(false))[c + dc] = true;
  }
  return taken.every((row) => row.every(Boolean)) ? taken.length : null;
}

const kept = new Map<string, ReadonlySet<number>>();
/** The first arrangement that leaves no gap, with about one in six large and spread out. None if there is no such arrangement. */
export function largeOf(count: number, across: number): ReadonlySet<number> {
  const key = `${count} ${across}`;
  if (!kept.has(key)) kept.set(key, look(count, across));
  return kept.get(key)!;
}
function look(count: number, across: number): ReadonlySet<number> {
  const about = Math.max(1, Math.round(count / 6));
  const numbers = Array.from({ length: Math.floor(count / 2) + 1 }, (_, i) => i).filter((k) => (count + 3 * k) % across === 0);
  // The same moves each time, so that a wall never hangs differently from one visit to the next.
  let seed = 7;
  const next = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
  for (const k of numbers.sort((a, b) => Math.abs(a - about) - Math.abs(b - about) || b - a)) {
    if (!k) return new Set();
    const every = count / k;
    for (let go = 0; go < 400; go++) {
      const large = new Set(Array.from({ length: k }, (_, i) => Math.min(count - 1, Math.floor(i * every) + next(Math.max(1, Math.floor(every))))));
      if (large.size === k && hang(count, large, across)) return large;
    }
  }
  return new Set();
}
