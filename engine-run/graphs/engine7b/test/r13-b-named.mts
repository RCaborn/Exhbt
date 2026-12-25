/** The line under a title says what it counts: "on 8 curves", never "8 in all". Every file here is made up. */
import { end, is } from "./ok";
import { formOf, read } from "../forms/all";
import { drawn, material } from "./forms-kit";
import { range, to } from "./r13-b-kit";

const lineUnder = async (names: string[], head: string, say: string): Promise<string[]> => {
  const m = await material(
      "log.csv",
      [[head, "voltage_V", "current_mA"], ...names.flatMap((n, k) => range(12).map((i) => [n, i, to(10 + k * 2 + 5 * Math.sin(i / 2 + k), 2)]))],
      say,
    ),
    g = drawn("curve", m, { title: "Current swung as the voltage rose" });
  return g ? [formOf("curve")!.count(read(g), false), formOf("curve")!.count(read(g), true)] : [];
};
const many = (w: string, n: number) => range(n).map((i) => `${w} ${"ABCDEFGHIJK"[i]}`);
for (const [w, n] of [
  ["Pond", 8],
  ["Tank", 9],
  ["Well", 7],
  ["Ditch", 10],
] as const) {
  const t = await lineUnder(many(w, n), w.toLowerCase(), "We swept the voltage of each and read the current.");
  is(`${n} ${w} lines are called curves`, t.length > 0 && t[0]!.includes(`on ${n} curves`) && !/\d+ in all/.test(t[0]!), t.join(" / "));
}
for (const [w, n] of [
  ["Barrel", 5],
  ["Tank", 3],
  ["Well", 4],
  ["Ditch", 6],
] as const) {
  const t = await lineUnder(many(w, n), w.toLowerCase(), "We swept the voltage of each and read the current.");
  is(`${n} ${w} lines a reader can count aren't counted for them`, t.length > 0 && !/on \d+ curves|\d+ in all/.test(t[0]!), t.join(" / "));
}
end();
