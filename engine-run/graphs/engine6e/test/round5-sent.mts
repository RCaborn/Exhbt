/** The rules' own text file, and every line the model was sent for the 48 projects in the round that gave us its answers. These two need files that stay with the engine, so the site has no copy of this test. */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { paperOf } from "../paper";
import { PLAN_LIMITS, PLAN_RULES } from "../plan";
import { readAll } from "../read-all";
import { dirs, filesOf, nameOf } from "../run-samples.mts";
import { is, end } from "./ok";
import { SETS } from "./where";

const here = dirname(fileURLToPath(import.meta.url)),
  block = (user: string, tag: string) => new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`).exec(user)?.[1] ?? "";
is("the rules the model is told are rules.txt, word for word", PLAN_RULES === readFileSync(join(here, "../rules.txt"), "utf8").trim());

/* The 48 projects: every line the model was sent in the round that gave us its answers is still sent. */
let seen = 0,
  most = 0;
for (const s of SETS)
  for (const d of existsSync(s) ? dirs(s) : []) {
    const k = nameOf(d),
      was = join(here, `../../round5/ask/b/${k}.prompt.txt`);
    if (!existsSync(was)) continue;
    seen++;
    const old = readFileSync(was, "utf8").split("===== USER =====\n")[1]!,
      m = await readAll(filesOf(d, s)),
      p = paperOf(m),
      line = (x: string) =>
        x
          .trimEnd()
          .replace(/\bTrue\b/g, "yes")
          .replace(/\bFalse\b/g, "no"),
      now = new Set(block(p.user, "small_tables").split("\n").map(line)),
      gone = block(old, "small_tables")
        .split("\n")
        .map(line)
        .filter((l) => l && !now.has(l));
    is(`${k}: every small table is sent as it was`, gone.length === 0, gone.slice(0, 3).join(" / "));
    is(
      `${k}: its long files are cards`,
      !block(old, "long_files") || block(p.user, "long_files").startsWith("Table T"),
      block(p.user, "long_files").slice(0, 90),
    );
    const about = block(p.user, "small_tables").length + block(p.user, "long_files").length;
    most = Math.max(most, about);
    is(`${k}: under the limit`, about <= PLAN_LIMITS.filesChars, String(about));
  }
is("all 48 projects were looked at", seen === 48, String(seen));
end();
