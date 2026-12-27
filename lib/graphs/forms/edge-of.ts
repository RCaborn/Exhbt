/**
 * A title about one edge of a plan is counted at that edge. "Along the southern edge" is the southern third of the ground that was mapped and "in the northern half" the
 * half: how many stood there, how many of those ended the way the finding speaks of, and the same for everywhere else.
 */
export type Edge = { side: "north" | "south" | "east" | "west"; part: string; at: number; inN: number; inH: number; outN: number; outH: number };
const SIDE =
  /\b(north|south|east|west)(?:ern|erly)?\s(edge|end|side|half|third|quarter|boundary|border|slope|strip|bank|fence|wall|margin|part)\b|\b(?:in|to|towards|on) the (north|south|east|west)\b(?![- ](?:north|south|east|west|of))/i;
export function edgeOf(title: string, xName: string, yName: string, R: readonly { x: number; y: number; hit: boolean }[]): Edge | null {
  if (!/^east/i.test(xName) || !/^north/i.test(yName) || R.length < 10) return null;
  const m = SIDE.exec(title),
    side = (m?.[1] ?? m?.[3])?.toLowerCase() as Edge["side"] | undefined;
  // Two sides in one title is a comparison of them, and the counts would only tell half of it.
  if (!m || !side || SIDE.test(title.slice(m.index + m[0].length)) || /\b(?:not|never|except)\b|n['\u2019]t\b/i.test(title)) return null;
  const share = /half/i.test(m[2] ?? "") ? 1 / 2 : /quarter/i.test(m[2] ?? "") ? 1 / 4 : 1 / 3,
    v = (r: { x: number; y: number }) => (side === "north" || side === "south" ? r.y : r.x),
    all = R.map(v),
    [lo, hi] = [Math.min(...all), Math.max(...all)],
    low = side === "south" || side === "west",
    at = low ? lo + (hi - lo) * share : hi - (hi - lo) * share,
    I = R.filter((r) => (low ? v(r) <= at : v(r) >= at)),
    O = R.filter((r) => !I.includes(r)),
    hits = (l: typeof I) => l.filter((r) => r.hit).length;
  if (I.length < 3 || O.length < 3) return null;
  return {
    side,
    part: `${side}ern ${share === 1 / 2 ? "half" : share === 1 / 4 ? "quarter" : "third"}`,
    at,
    inN: I.length,
    inH: hits(I),
    outN: O.length,
    outH: hits(O),
  };
}
