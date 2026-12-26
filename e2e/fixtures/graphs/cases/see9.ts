import { choose, readAll, settle, type Settled } from "@/lib/graphs";
import { figure } from "@/components/graphs/draw/figure";
import { fill } from "@/components/graphs/draw/text";
import { RecipeSchema } from "@/lib/graphs/recipe";
import type { Case9 } from "./cases9";

/** One of the judge's projects, or any answer on it, as a reader sees it at both sizes. */
export const load9 = async (c: Case9) => settle(await readAll(c.files.map(([name, s]) => ({ name, bytes: new TextEncoder().encode(s) }))));
export function answerOf(m: Settled, a: Case9["answer"]) {
  const stated = (q: string) => {
      const s = m.said.find((z) => (z.of ? `${z.text} of ${z.of}` : z.text).startsWith(q)) ?? m.said.find((z) => z.text.startsWith(q));
      return s ? m.ids(s) : `S999`;
    },
    id = (q: string) =>
      q.startsWith("<")
        ? stated(q.slice(1))
        : q.startsWith("f:")
          ? (m.facts.find((f) => f.words.toLowerCase().includes(q.slice(2).toLowerCase()))?.id ?? "F9999")
          : q,
    words = (s = "") => s.replace(/\{<([^}]+)\}/g, (_, q: string) => `{${stated(q)}}`);
  return {
    form: "marks",
    table: "T1",
    x: "",
    by: "",
    also: [],
    line: "",
    tested: "",
    names: [],
    ...a,
    y: (a.y ?? []).map(id),
    mark: id(a.mark ?? ""),
    title: words(a.title),
    note: words(a.note),
  };
}
export function draw9(m: Settled, a: Case9["answer"]) {
  const o = choose(m, answerOf(m, a) as Parameters<typeof choose>[1]),
    r = o.graph?.recipe;
  if (r) RecipeSchema.parse(JSON.parse(JSON.stringify(r)));
  const full = (w: number) =>
    o.graph ? figure(o.graph, [w], { id: `j${w}` }).html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, "") : "";
  const wide = full(720),
    narrow = full(340),
    big = (h: string) => [...h.matchAll(/<text class="gx-t gx-f[^>]*>([\s\S]*?)<\/text>/g)].map((z) => z[1]!.replace(/<[^>]+>/g, "")),
    text = (h: string) =>
      h
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
  const seen = (h: string) => text(h.split(/How the data was read|<table/)[0]!);
  return {
    o,
    r,
    title: r ? fill(r.title, r) : "",
    note: r?.note ? fill(r.note, r) : "",
    wide,
    narrow,
    big: big(wide),
    bigPhone: big(narrow),
    page: text(wide),
    phone: text(narrow),
    seen: seen(wide),
    seenPhone: seen(narrow),
    aria: /aria-label="([^"]*)"/.exec(wide)?.[1] ?? "",
    misses: o.misses.map((q) => q.what).join(" / "),
  };
}
