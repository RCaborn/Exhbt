import type { Checked } from "@/components/graphs/draw";
import type { EyePlan } from "./eye";
import { read } from "./forms";
import { measured } from "./measure";
import { isUnit, squash } from "./num";
import { written } from "./written";

/**
 * A special picture has its names from the file, where a heading may be "Isc", "Freq" or no word at all. The plan has a name for the same numbers that a reader knows,
 * "Short-circuit current", and the picture takes that one, but only where its own is no name and the numbers are the plan's.
 */
const NONE = /^(?:readings?|values?|results?|measurements?|data|numbers?|[xy])$/i,
  UNIT =
    /^(?:(?:milli|micro|nano|kilo|mega|centi)?(?:amps?|amperes?|volts?|metres?|meters?|grams?|grammes?|litres?|liters?|watts?|joules?|pascals?|hertz|newtons?|moles?|seconds?)|years?|months?|weeks?|days?|hours?)$/i;
/** "Isc", "Vrms": letters that are no word. */
const code = (t: string): boolean => /^\p{L}{1,5}\d{0,3}$/u.test(t) && (t.length < 4 || !/[aeiouy]/i.test(t));
/** "Freq" of "Frequency": the same word cut short. */
const cutShort = (t: string, words: string): boolean =>
  t.length > 2 && words.split(/\s+/).some((w) => w.length > t.length && w.toLowerCase().startsWith(t.toLowerCase()));
/** "Short-circuit current" of "Short-circuit current in milliamps, one sweep per light setting": without its unit, and without how it was taken. */
export function nameIn(said: string): string {
  const t = squash(measured(said).name.split(/[,;:(]/)[0]!).replace(/\s+in\s+(\S+)$/u, (all, w: string) => (isUnit(w) || UNIT.test(w) ? "" : all));
  return /\p{L}{3}/u.test(t) && t.split(" ").length <= 5 && t.length <= 44 ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}
export function saidAs(plan: Pick<EyePlan, "measure" | "acrossName" | "across" | "rows">, g: Checked): Checked {
  const { x, y } = g.recipe.names,
    G = read(g),
    [ny, nx] = [nameIn(plan.measure), nameIn(plan.acrossName)],
    /** Whether the plan's own numbers are among those of a column. One or two may be there by chance. */
    holds = (list: readonly string[], col: string): boolean => {
      const own = G.val(col).filter((v): v is number => v !== null),
        w = list.flatMap((t) => written(t)[0] ?? []);
      return w.length > 2 && w.every((q) => own.some((v) => Math.abs(v - q.v) <= 0.5001 * 10 ** -q.dp));
    },
    better = (had: string | undefined, now: string, list: readonly string[], col: string): boolean =>
      !!had && !!now && had !== now && (cutShort(had, now) || ((NONE.test(had) || code(had)) && holds(list, col))),
    names = {
      ...g.recipe.names,
      ...(better(
        y,
        ny,
        plan.rows.flatMap((r) => r.values),
        "y",
      )
        ? { y: ny }
        : {}),
      ...(better(x, nx, plan.across, "x") ? { x: nx } : {}),
    };
  return { ...g, recipe: { ...g.recipe, names } };
}
