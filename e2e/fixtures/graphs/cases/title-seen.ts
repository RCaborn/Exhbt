import { figure } from "@/components/graphs/draw/figure";
import type { Checked } from "@/components/graphs/draw";

/**
 * The numbers a title states that a reader can't find in the picture under it, at 720 and 340 pixels: each has to be
 * printed as the title writes it, or, when it is a gap, a rate of change or a ratio, the two it is made of have to be.
 */
export function unseen(g: Checked): string[] {
  const r = g.recipe,
    out: string[] = [];
  for (const wide of [720, 340]) {
    const words = [...figure(g, [wide], { id: "t" }).html.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)]
      .map((q) => q[1]!.replace(/<[^>]+>/g, " "))
      .join(" | ");
    const nums = [...words.matchAll(/\d[\d,]*(?:\.\d+)?/g)].flatMap((q) => [q[0], ...(q[0].includes(".") ? [q[0].replace(/\.?0+$/, "")] : [])]),
      of = (id?: string) => r.facts.find((f) => f.id === id) ?? r.stated.find((f) => f.id === id);
    // As the title prints it, which is a fact's `say` where it has one.
    const has = (id: string) => {
      const q = of(id),
        t = (q && "say" in q && q.say ? q.say : q?.text)
          ?.match(/\d[\d,]*(?:\.\d+)?/)?.[0]
          .replace(/(\.\d*?)0+$/, "$1")
          .replace(/\.$/, "");
      return !!t && nums.includes(t);
    };
    // One of the two a number is made of may be printed shorter than it is: £448 for £447.83.
    const near = (id?: string) => {
      const v = of(id)?.value;
      return (
        v !== undefined &&
        nums.some((t) => {
          const dp = t.split(".")[1]?.length ?? 0;
          return Number(t.replace(/,/g, "")) === Number(Math.abs(v).toFixed(dp)) && t.replace(/\D/g, "").length > 1;
        })
      );
    };
    for (const [, id] of r.title.matchAll(/\{(\w+)\}/g)) {
      const f = r.facts.find((q) => q.id === id) ?? r.facts.find((q) => q.agrees === id);
      // A count of a few named rows is seen by counting them: each has its own two dots, and those that don't count are grey.
      if (
        has(id!) ||
        (f &&
          (has(f.id) ||
            (f.parts?.length === 2 && f.parts.every(near)) ||
            (f.kind === "past" && near(f.parts?.[0]) && near(f.against)) ||
            (f.kind === "count" && r.small === "pair")))
      )
        continue;
      // The size of the marked gap, said without its sign or in the write-up's words, with both its ends printed as they are.
      const mark = r.facts.find((q) => q.id === r.mark),
        v = of(id!)?.value,
        same = v !== undefined && !!mark && Math.abs(Math.abs(v) - Math.abs(mark.value)) <= 0.005 * Math.abs(mark.value) + 1e-9;
      if (same && mark.parts?.length === 2 && mark.parts.every(has)) continue;
      // In a table of pairs a change is seen between its row's two dots, and both their numbers have to be there.
      if (same && r.small === "pair" && mark.kind === "value" && mark.where) {
        const by = g.data!.cols.find((c) => c.name === r.by),
          at = by?.levels?.findIndex((l) => mark.where === `${r.by} = ${l}`) ?? -1,
          i = by?.v?.indexOf(at) ?? -1,
          cells = r.y.slice(0, 2).map((n) => {
            const c = g.data!.cols.find((q) => q.name === n);
            return i < 0 || !c?.v ? NaN : c.v[i]! / 10 ** (c.dp ?? 0);
          });
        if (cells.every((c) => nums.includes(c.toLocaleString("en-GB"))) && Math.abs(Math.abs(cells[1]! - cells[0]!) - Math.abs(mark.value)) < 1e-6)
          continue;
      }
      out.push(`${id} ${f?.text ?? ""} at ${wide}: ${words}`);
    }
  }
  return out;
}
