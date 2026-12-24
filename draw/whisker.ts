import type { PlotData } from "../recipe";
import { r1 } from "./marks";
import type { Graph, Layer, Scene, Shade } from "./scene";
import { number, unit } from "./text";

/**
 * The thin line through an average: how far its readings lie from it, or how far out it could be, where the project's own table says
 * (spread.ts). It is lighter than the mark it goes through, it ends in two short bars so that both ends can be read off, and the line
 * under the title says in words what it is. A graph with every reading on it has none: there the spread can be seen.
 */
type Out = NonNullable<PlotData["cols"][number]["out"]>;
/** Where the line through row `i` starts and ends, in the column's own unit. Null where the column has none, or where a row lost its own. */
export function reachOf(g: Graph, name: string, sign = 1): ((i: number) => [number, number]) | null {
  const c = g.col(name), o = c?.out, v = g.val(name); if (!o || v.some((q, i) => q !== null && (o.below[i] == null || o.above[i] == null)) || !v.some((q, i) => q !== null && o.below[i]! + o.above[i]! > 0)) return null;
  return (i) => { const a = (v[i]! - o.below[i]!) * sign, b = (v[i]! + o.above[i]!) * sign; return a < b ? [a, b] : [b, a]; };
}
const KIND: Record<Out["kind"], [string, string]> = { sd: ["one standard deviation either side", "one standard deviation"], se: ["one standard error either side", "one standard error"], ci: ["", ""], pm: ["the \u00b1 in the table", "the \u00b1 in the table"] };
const range = (o: Out): string => (o.conf ? `its ${number(o.conf, o.conf % 1 ? 1 : 0)}% confidence range` : "its confidence range"), kind = (o: Out, brief: boolean) => (o.kind === "ci" ? range(o) : KIND[o.kind][brief ? 1 : 0]);
/** "Each dot is an average, its thin line one standard deviation either side.": what the line is, with what a mark is where that is said. */
export function whiskerSaid(o: Out, before: string, brief: boolean): string {
  const t = kind(o, brief); return /\b(?:is|dot|point|mark) an? (?:average|median)\.$/.test(before) && !brief ? `${before.slice(0, -1)}, its thin line ${t}.` : `${before}${before ? " " : ""}Each thin line is ${t}.`;
}
/** What a reader who has never met one needs, behind the press. */
export const whiskerTold = (o: Out): string => ({
  sd: "A standard deviation says how far readings usually lie from their average. A long line means they were spread out.",
  se: "A standard error says how far the average itself could easily be out. It isn't how far the readings are spread.",
  ci: `The thin line is where the true average could be${o.conf ? `, ${number(o.conf, o.conf % 1 ? 1 : 0)}% sure` : ""}. The shorter it is, the surer the average.`,
  pm: "The project gives a \u00b1 with each number and doesn't say what it stands for.",
})[o.kind];
/** One row's own, for a pressed mark and the hidden table: "± 1.2", or "12.1 to 15.3" where it reaches further one way. */
export function whiskerAt(g: Graph, name: string, i: number): string {
  const c = g.col(name), o = c?.out, v = g.val(name)[i], lo = o?.below[i], hi = o?.above[i]; if (!o || v == null || lo == null || hi == null) return ""; const dp = (x: number) => { const t = String(Number(x.toPrecision(6))).split(".")[1]?.length ?? 0; return Math.min(4, t); }, say = (x: number, d: number) => number(x, d), d = Math.max(c!.dp ?? 0, dp(lo));
  return o.kind === "ci" ? `${say(v - lo, Math.max(c!.dp ?? 0, dp(v - lo)))} to ${unit(say(v + hi, Math.max(c!.dp ?? 0, dp(v + hi))), c!.unit)}` : `\u00b1 ${say(lo, d)}`;
}
/** A number in full with its spread, for a pressed mark and the hidden table: "78.9 mm ± 1.2", "0.74 (0.61 to 0.89)". */
export function withSpread(g: Graph, name: string, i: number): string {
  const t = g.typed(name, i), o = g.col(name)?.out && !/\u00b1/.test(t) ? whiskerAt(g, name, i) : ""; return !o ? t : g.col(name)!.out!.kind === "ci" ? `${t} (${o})` : `${t} ${o}`;
}
/** Draws them. `at` is where each stands across its own line: a row's height, or a step's place along the bottom. */
export function whiskers(s: Scene, on: Layer, shade: Exclude<Shade, "ink">, all: { at: number; a: number; b: number }[], way: "along" | "up", cap: number): void {
  const d = all.filter((q) => Math.abs(q.b - q.a) > 0.5).map((q) => { const [a, b, c, lo, hi] = [q.a, q.b, q.at, q.at - cap, q.at + cap].map(r1); return way === "along" ? `M${a} ${c}H${b}M${a} ${lo}V${hi}M${b} ${lo}V${hi}` : `M${c} ${a}V${b}M${lo} ${a}H${hi}M${lo} ${b}H${hi}`; }).join(""); if (d) s.line(on, d, `gx-whisk gx-s-${shade}`); s.whisk = true;
}
