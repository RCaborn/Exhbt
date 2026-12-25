/**
 * Every known plan, drawn: what is shown has to come through the gate without a fault, and where nothing is shown the reason is
 * written here. `tsx test/known-means.mts [ids or sets]`. It takes about a minute. The projects of fresh7 are never read.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { copied } from "../copied";
import { rowsOf } from "../draw";
import { means } from "../means";
import { known } from "./known.mts";

const JOINED = existsSync(join(dirname(fileURLToPath(import.meta.url)), "../draw/whole.ts")),
  only = process.argv.slice(2).flatMap((a) => a.split(","));
/** Nothing is drawn for these, and why. Add one only with a reason a stranger would accept. */
const EMPTY: Record<string, string> = {
  e228: "The answer names columns that aren't there (the file opens with notes, and was read before that was mended): what is left to draw has nothing of charcoal in it.",
  e229: "The same: the answer asks for a column with no heading, and the only picture left counts the tracks that were collected.",
  e204: "The answer gave a view of the file with no column to split it by, and one column of names can't be a picture.",
  e219: "Five of the numbers the answer copied stand beside other people in the table.",
  e220: "The answer split the towns in two groups that nothing in the source names, and copied numbers that are other towns'.",
};
/** Two sides and wholes can't be drawn until the parts are joined, so these wait for that. */
const WAITING = ["b52", "c101", "c104", "c94", "c103", "e208", "e221", "a92", "c92"];
let right = 0,
  wrong = 0;
const no = (id: string, why: string) => {
    wrong++;
    console.log(`FAIL ${id}: ${why}`);
  },
  forms = new Map<string, number>();
const used = new Set<string>();
for await (const k of known(only)) {
  const d = k.draw(),
    g = d.show === "none" ? undefined : d[d.show];
  if (!g) {
    if (EMPTY[k.id]) {
      used.add(k.id);
      right++;
      if (!d.questions.length) no(k.id, "nothing is drawn, and nothing is asked");
    } else if (d.misses.some((m) => /says no number proves/.test(m.what))) right++;
    else if (!JOINED && WAITING.includes(k.id)) right++;
    else
      no(
        k.id,
        `nothing is drawn (${d.misses
          .map((m) => m.what)
          .slice(-3)
          .join(" / ")})`,
      );
    continue;
  }
  const r = g.recipe,
    plan = [k.second, k.first].flatMap((a) => {
      if (a === undefined) return [];
      const q = copied(a, k.paper).plan;
      return q ? [q] : [];
    })[0],
    cols = rowsOf(g).cols.find((c) => c.name === r.by)?.levels ?? [];
  // Held to the copied rows only where they are what is drawn.
  const same =
      plan &&
      d.show === "plain" &&
      r.form !== "whole" &&
      plan.rows.length === cols.length &&
      plan.rows.every((q, i) => cols.includes(q.name) || cols[i] === q.name),
    faults = means(g, { ...(same ? { p: plan } : {}), text: k.paper.text });
  if (faults.length) no(k.id, faults.map((f) => `${f.rule}: ${f.what}`).join("; "));
  else right++;
  if (r.small === "pair" && plan?.kind === "sides") no(k.id, "a line joins two things that aren't one thing measured twice");
  const f = r.small ?? r.form;
  forms.set(f, (forms.get(f) ?? 0) + 1);
}
for (const id of Object.keys(EMPTY)) if (!only.length && EMPTY[id] && !used.has(id)) console.log(`${id} is drawn now: take it off the list.`);
console.log([...forms].map(([f, n]) => `${n} ${f}`).join(", "));
console.log(`${right} right, ${wrong} wrong${JOINED ? "" : " (the parts aren't joined: two sides and wholes aren't drawn)"}`);
if (wrong) process.exit(1);
