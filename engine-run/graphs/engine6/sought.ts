import { apart, behind, type Apart } from "./behind";
import type { Behind, Copied } from "./plan";
import type { Material } from "./read-all";

export type Sought = { b: Behind | null; a: Apart | null };
/** The readings behind copied numbers, looked for once however many forms ask. A form can't ask itself: the search reads whole files, and a form goes to the reader's browser. */
const KEPT = new WeakMap<Material, Map<string, Sought>>();
export function sought(p: Copied, m: Material): Sought {
  const all = KEPT.get(m) ?? KEPT.set(m, new Map()).get(m)!,
    key = JSON.stringify([p.kind, p.measure, p.unit, p.across, p.rows]),
    had = all.get(key);
  if (had) return had;
  const b = behind(p, m),
    out = { b, a: b && !b.miss ? apart(b, p, m) : null };
  all.set(key, out);
  return out;
}
