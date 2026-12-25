import { squash } from "../num";
import type { Reading } from "../recast";
import type { Col, Table } from "../table";
import { own, printed, mean, text, wordsIn } from "./shared";

/**
 * Lists that say when each thing began and when it ended, where the finding is about how long they lasted: shots in a scene, calls in a shift, tides on a
 * beach. The length is worked out for each row and set out by group. Two files under the same headings are two versions of one list, named by what their file
 * names don't share. It is made only where the averages come to numbers the write-up prints.
 */
const IN = /\b(?:in|start\w*|begin\w*|began|from|open\w*|arriv\w*|on)\b/i,
  OUT = /\b(?:out|end\w*|finish\w*|stop\w*|to|until|clos\w*|left|depart\w*|off)\b/i;
type Clock = { read: (s: string) => number | null; unit: string; dp: number };
/** Seconds for a timecode with frames, seconds for 04:31.2 or 00:04:31, minutes for a time of day. */
export function clockFor(cells: readonly string[], T: string): Clock | null {
  const all = (re: RegExp) => cells.length > 2 && cells.filter((c) => re.test(c.trim())).length >= cells.length * 0.95,
    fps = Number(/\b(\d{2}(?:\.\d+)?) ?(?:fps\b|frames (?:per|a) second)/i.exec(T)?.[1] ?? NaN);
  if (all(/^\d{1,2}:\d{2}:\d{2}[:;]\d{2}$/))
    return fps > 0
      ? {
          unit: "s",
          dp: 2,
          read: (s) => {
            const q = s.trim().split(/[:;]/).map(Number);
            return q.length === 4 && q.every(Number.isFinite) ? q[0]! * 3600 + q[1]! * 60 + q[2]! + q[3]! / fps : null;
          },
        }
      : null;
  if (all(/^\d{1,2}:\d{2}:\d{2}(?:\.\d+)?$/) || all(/^\d{1,3}:\d{2}\.\d+$/))
    return {
      unit: "s",
      dp: 2,
      read: (s) => {
        const q = s.trim().split(":").map(Number);
        return q.every(Number.isFinite) ? q.reduce((a, v) => a * 60 + v, 0) : null;
      },
    };
  if (all(/^\d{1,2}:\d{2}$/))
    return {
      unit: "min",
      dp: 0,
      read: (s) => {
        const q = s.trim().split(":").map(Number);
        return q.length === 2 && q[0]! < 25 ? q[0]! * 60 + q[1]! : null;
      },
    };
  return null;
}
/** What two file names don't share, as the write-up says it: "roughcut_shotlist" and "finalcut_shotlist" are the rough cut and the final cut. */
export function versions(a: string, b: string, T: string): [string, string] | null {
  const bits = (f: string) =>
      f
        .toLowerCase()
        .replace(/\.[a-z0-9]+$/, "")
        .split(/[_\-. ]+/)
        .filter(Boolean),
    A = bits(a),
    B = bits(b),
    only = (p: string[], q: string[]) => p.filter((w) => !q.includes(w)).join(" "),
    pa = only(A, B),
    pb = only(B, A);
  if (!pa || !pb || /^\d+$/.test(pa) || /^\d+$/.test(pb)) return null;
  const say = (w: string) => {
      const re = new RegExp(
          `\\b${w
            .split("")
            .map((c) => (/[a-z0-9]/.test(c) ? c : ""))
            .join("[\\s-]?")}\\b`,
          "i",
        ),
        h = re.exec(T);
      return h ? { text: squash(h[0]).toLowerCase(), at: h.index } : null;
    },
    x = say(pa),
    y = say(pb);
  return x && y && x.text !== y.text ? [x.text, y.text] : null;
}
export const lengths: Reading = (m) => {
  const T = text(m),
    used = new Set<Table>();
  return own(m).flatMap((t) => {
    if (used.has(t) || t.from.kind === "doc-table" || t.n < 8 || t.n > 3000) return [];
    const cs = t.cols.filter((c) => !c.made),
      pair = (q: Table): [Col, Col, Clock] | null => {
        const raw = q.cols.filter((c) => !c.made);
        for (const a of raw)
          for (const b of raw) {
            if (a === b || !IN.test(wordsIn(a.name)) || !OUT.test(wordsIn(b.name)) || (OUT.test(wordsIn(a.name)) && !IN.test(wordsIn(a.name))))
              continue;
            const k = clockFor([...a.raw, ...b.raw].filter(Boolean), T);
            if (k) return [a, b, k];
          }
        return null;
      },
      p = pair(t);
    if (!p) return [];
    const heads = (q: Table) =>
        q.cols
          .filter((c) => !c.made)
          .map((c) => c.name.toLowerCase())
          .join("|"),
      other = own(m).find((q) => q !== t && q.from.kind !== "doc-table" && heads(q) === heads(t) && q.from.file !== t.from.file),
      called = other ? versions(t.from.file, other.from.file, T) : null,
      sets: { t: Table; name: string }[] =
        called && other
          ? [
              { t, name: called[0] },
              { t: other, name: called[1] },
            ].sort((a, b) => T.toLowerCase().indexOf(a.name) - T.toLowerCase().indexOf(b.name))
          : [{ t, name: "" }];
    const many = (c: Col) => new Set(sets.flatMap((s) => s.t.cols.find((q) => q.name === c.name)?.raw ?? []).values()),
      by = cs.filter(
        (c) =>
          !p.includes(c) &&
          [...many(c)].filter(Boolean).length >= 2 &&
          [...many(c)].length <= 12 &&
          (c.type === "group" || c.type === "label" || c.type === "order" || c.type === "other") &&
          c.raw.every((r) => /[a-z]{2}/i.test(r)),
      );
    for (const g of by) {
      const clean = (s: string) => {
          const n = squash(s.replace(/^\d+[.):]?\s+/, ""));
          return n.charAt(0).toUpperCase() + n.slice(1);
        },
        L = sets.flatMap((s) => {
          const q = pair(s.t),
            c = s.t.cols.find((x) => x.name === g.name);
          if (!q || !c) return [];
          return Array.from({ length: s.t.n }, (_, i) => i)
            .filter((i) => s.t.keep[i] !== 0)
            .flatMap((i) => {
              const a = q[2].read(q[0].raw[i] ?? ""),
                b = q[2].read(q[1].raw[i] ?? "");
              if (a === null || b === null || !c.raw[i]) return [];
              const v = b >= a ? b - a : q[2].unit === "min" ? b + 1440 - a : NaN;
              return Number.isFinite(v) ? [{ g: c.raw[i]!, s: s.name, v }] : [];
            });
        });
      if (L.length < 8) continue;
      const order = [...new Set(L.map((q) => q.g))],
        step = order.every((o) => /^\d/.test(o)) ? order.sort((a, b) => parseInt(a) - parseInt(b)) : order,
        hits = step
          .flatMap((o) => sets.map((s) => L.filter((q) => q.g === o && q.s === s.name).map((q) => q.v)))
          .filter((v) => v.length > 1 && printed(m, mean(v), p[2].unit)).length;
      if (hits < 2) continue;
      const thing =
          /\b(?:average|mean|typical|each|one) ([a-z]{3,12})(?:'s)? (?:length|duration|lasted|took)\b/i.exec(T)?.[1]?.toLowerCase() ?? "row",
        head = `Length (${p[2].unit})`,
        name = clean(g.name);
      if (other && called) used.add(other);
      return [
        {
          from: t,
          also: other && called ? [other] : [],
          head: [name, ...(called ? ["Version"] : []), head],
          rows: step.flatMap((o) => L.filter((q) => q.g === o).map((q) => [clean(o), ...(called ? [q.s] : []), q.v.toFixed(p[2].dp)])),
          rowName: thing,
          instead: ["net" as const],
          notes: [
            `Each length is ${wordsIn(p[1].name)} less ${wordsIn(p[0].name)}${other && called ? `, in ${sets.map((s) => s.t.from.file).join(" and ")}` : ""}.`,
          ],
          offers: [
            {
              form: "boxes" as const,
              parts: { name, v: head, ...(called ? { set: "Version" } : {}) },
              set: { way: "each" },
              says: `how long each ${thing === "row" ? "one" : thing} lasted, ${name.toLowerCase()} by ${name.toLowerCase()}${called ? `, ${sets[0]!.name} against ${sets[1]!.name}` : ""}`,
            },
          ],
        },
      ];
    }
    return [];
  });
};
