import { held, hold } from "./index";
import type { Form } from "./types";

/** Where each form's code is, for a page that fetches only what it draws. */
const WAYS: Record<string, () => Promise<Form>> = {
  agree: async () => (await import("./agree")).agree,
  band: async () => (await import("./band")).band,
  boxes: async () => (await import("./boxes")).boxes,
  build: async () => (await import("./build")).build,
  classes: async () => (await import("./classes")).classes,
  clock: async () => (await import("./clock")).clock,
  control: async () => (await import("./control")).control,
  evens: async () => (await import("./evens")).evens,
  events: async () => (await import("./events")).events,
  field: async () => (await import("./field")).field,
  orbit: async () => (await import("./orbit")).orbit,
  people: async () => (await import("./people")).people,
  path: async () => (await import("./path")).path,
  placed: async () => (await import("./placed")).placed,
  prices: async () => (await import("./prices")).prices,
  pyramid: async () => (await import("./pyramid")).pyramid,
  quarters: async () => (await import("./quarters")).quarters,
  ranked: async () => (await import("./ranked")).ranked,
  thirds: async () => (await import("./thirds")).thirds,
  volcano: async () => (await import("./volcano")).volcano,
  skyline: async () => (await import("./skyline")).skyline,
  funnel: async () => (await import("./funnel")).funnel,
  spots: async () => (await import("./spots")).spots,
  round: async () => (await import("./round")).round,
  stars: async () => (await import("./stars")).stars,
  vowels: async () => (await import("./vowels")).vowels,
  family: async () => (await import("./family")).family,
  cases: async () => (await import("./cases")).cases,
  course: async () => (await import("./course")).course,
  curve: async () => (await import("./curve")).curve,
  grid: async () => (await import("./grid")).grid,
  levels: async () => (await import("./levels")).levels,
  asked: async () => (await import("./asked")).asked,
  net: async () => (await import("./net")).net,
  places: async () => (await import("./places")).places,
  panels: async () => (await import("./panels")).panels,
  piles: async () => (await import("./piles")).piles,
  ranges: async () => (await import("./ranges")).ranges,
  scale: async () => (await import("./scale")).scale,
  sets: async () => (await import("./sets")).sets,
  within: async () => (await import("./within")).within,
  sift: async () => (await import("./sift")).sift,
  spans: async () => (await import("./spans")).spans,
  stay: async () => (await import("./stay")).stay,
  tracks: async () => (await import("./tracks")).tracks,
  tree: async () => (await import("./tree")).tree,
};
const COMING = new Map<string, Promise<void>>();
/** Whether a graph in this form has to wait for its code: the promise of it, or nothing where the page has it already or draw/ itself draws the form. A fetch that failed is tried again the next time somebody asks. */
export function fetchForm(id: string): Promise<void> | undefined {
  if (held(id) || !Object.hasOwn(WAYS, id)) return undefined;
  const had = COMING.get(id);
  if (had) return had;
  const p = WAYS[id]!()
    .then((f) => {
      hold(f);
    })
    .finally(() => {
      COMING.delete(id);
    });
  COMING.set(id, p);
  return p;
}
