/** What every known plan becomes, a few lines each: `tsx show-known.mts [ids or sets, by commas] [--rows]`. */
import { fill } from "../draw/text";
import { copied } from "../copied";
import { mend } from "../mend";
import { known } from "./known.mts";
const only = (process.argv[2] ?? "").split(",").filter((s) => s && !s.startsWith("--")),
  rows = process.argv.includes("--rows");
for await (const k of known(only)) {
  const d = k.draw(),
    g = d.show === "none" ? undefined : d[d.show],
    r = g?.recipe,
    a = mend(k.second ?? k.first),
    p = copied(k.second ?? k.first, k.paper).plan;
  console.log(
    `${k.id} | ${a?.kind}${a?.file ? ` file ${a.file.form}` : ""} | ${d.show} ${r?.form ?? ""}${r?.small ? `/${r.small}` : ""} | ${r ? fill(r.title, r) : "-"} | across ${JSON.stringify(p?.across.map((x) => x.name) ?? a?.across)} | strong ${JSON.stringify(a?.strong)} | rows ${p?.rows.length ?? a?.rows.length} | ${a?.measure}`,
  );
  if (rows && a) {
    console.log(`   finding: ${a.finding}\n   note ${JSON.stringify(a.note)} limit ${JSON.stringify(a.limit)} tested ${a.tested}`);
    for (const q of a.rows) console.log(`   ${q.name}: ${q.values.join(" | ")}`);
    console.log("   " + d.misses.map((m) => `${m.id}: ${m.what}`).join("\n   "));
  }
}
