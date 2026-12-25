/** Whether numbers along the foot stand on steps worth an average each: few places and several readings at them. With many places, a good share of them holding a reading or two, a line through the averages is a line through single readings, so a cloud stays a cloud. */
export function stepped(at: readonly number[]): boolean {
  const by = new Map<number, number>();
  for (const v of at) by.set(v, (by.get(v) ?? 0) + 1);
  const n = by.size;
  if (n > 24 || at.length < n * 2.5) return false;
  return n <= 12 || [...by.values()].filter((k) => k < 3).length < n / 6;
}
