import { held, hold } from "./index";
import type { Form } from "./types";

/** Where each form's code is, for a page that fetches only what it draws. */
const WAYS: Record<string, () => Promise<Form>> = { cases: async () => (await import("./cases")).cases, curve: async () => (await import("./curve")).curve, grid: async () => (await import("./grid")).grid, net: async () => (await import("./net")).net, places: async () => (await import("./places")).places, panels: async () => (await import("./panels")).panels, piles: async () => (await import("./piles")).piles, ranges: async () => (await import("./ranges")).ranges, scale: async () => (await import("./scale")).scale, sift: async () => (await import("./sift")).sift, spans: async () => (await import("./spans")).spans, stay: async () => (await import("./stay")).stay, tree: async () => (await import("./tree")).tree };
const COMING = new Map<string, Promise<void>>();
/** Whether a graph in this form has to wait for its code: the promise of it, or nothing where the page has it already or draw/ itself draws the form. A fetch that failed is tried again the next time somebody asks. */
export function fetchForm(id: string): Promise<void> | undefined {
  if (held(id) || !Object.hasOwn(WAYS, id)) return undefined; const had = COMING.get(id); if (had) return had;
  const p = WAYS[id]!().then((f) => { hold(f); }).finally(() => { COMING.delete(id); }); COMING.set(id, p); return p;
}
