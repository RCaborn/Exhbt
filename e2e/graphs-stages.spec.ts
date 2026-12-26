import { test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { type Checked } from "../components/graphs/draw";
import { counts, drawn, rowsOf, table } from "../components/graphs/draw/core";
import { Graph } from "../components/graphs/draw/scene";
import { formOf } from "../lib/graphs/forms";
import { figure } from "../components/graphs/draw/figure";
import { GRAPH_CSS } from "../components/graphs/draw/css";
import { marksOf, names } from "../components/graphs/draw/asked/marks";
import { drawnSo } from "../lib/graphs/stages-kit";
import { STAGE_CHARS, STAGE_WORDS, STEPS, pieces, shows, stagesOf, type Piece } from "../lib/graphs/stages";
import { LOOKS } from "./fixtures/graphs/cases/looks";
import { made } from "./fixtures/graphs/cases/made";
import { is } from "./graphs";
import { askedMade, theirsMade } from "./fixtures/graphs/cases/stages-made";
import { OWN, STAGED } from "./fixtures/graphs/cases/where";
import "../lib/graphs/forms/all";

/**
 * "How it was done": the stages of a graph and the line of words under each (stages.ts), on every kept graph: the known projects' stored answers and the
 * forms' own examples, at a phone's width and a laptop's.
 *   tsx test/stages.mts [part of a name]
 */
test("'How it was done'", async () => {
  test.setTimeout(240_000);
  const own = JSON.parse(readFileSync(OWN, "utf8")) as (Checked & { id: string })[],
    ALL: Record<string, Checked> = {
      ...JSON.parse(gunzipSync(readFileSync(STAGED)).toString("utf8")),
      ...Object.fromEntries(Object.entries(made()).map(([k, g]) => [`made-${k}`, g])),
      ...Object.fromEntries(own.map((g) => [`own-${g.id}`, g])),
      ...Object.fromEntries(Object.entries({ ...(await askedMade()), ...(await theirsMade()) }).map(([k, g]) => [`asked-${k}`, g])),
    },
    only = undefined as string | undefined;
  /** The graphs that are one picture from the start, and why. */
  const NONE: Record<string, string> = {
    "204-every*": "dots and nothing else: no groups, no limit and nothing picked out",
    "marks-names-2": "two dots with their names, neither picked out",
    "made-s04": "five dots at the same number, none picked out",
    "curve-line-6": "every line is as strong as the next, and each has its name from the start",
  };
  const WIDTHS = [360, 720],
    STILL =
      /^next\b|\. next\b|\b(?:then we|watch|look|notice|here|now|clearly|simply|dark|darker|amazing|striking|interesting|impressive|strong evidence|proves?)\b|[?!;–—]|\bnot\b.*\bbut\b/i,
    /** Every number a text holds, without its thousands. */ digits = (t: string): string[] =>
      (t.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((q) => q.replace(/,/g, "")),
    DARK = /\bgx-(?:s-)?(?:strong|ink)\b/,
    at = (p: Piece, name: string): number => Number(new RegExp(` ${name}="([-\\d.]+)"`).exec(p.html)?.[1] ?? 0);

  for (const cls of ["gx-strong", "gx-s-strong", "gx-ink", "gx-s-ink"])
    is(
      `the page's style keeps .${cls} soft until the finding`,
      new RegExp(`\\.gx:not\\(\\[data-at=finding\\]\\) :is\\([^)]*\\.${cls}\\b[^)]*\\)\\{--c:`).test(GRAPH_CSS),
    );

  /* A number that stands with its mark from the start and is large only in the finished picture. The style draws it small and light until then. */
  const LATE = /\bgx-hush\b/;
  is(
    "the page's style draws .gx-hush light, and a number of it small, until the finding",
    GRAPH_CSS.includes(".gx:not([data-at=finding]) .gx-hush{font-weight:400}") &&
      GRAPH_CSS.includes(".gx:not([data-at=finding]) .gx-hush.gx-f{font:400 15px"),
  );

  /** What the marks of a graph drawn as it was asked for add up to, and how many there are of them. */
  function sums(g: Checked): string[] {
    const G = new Graph(g.recipe, rowsOf(g)),
      v = G.val("v"),
      all = marksOf(G),
      add = (l: readonly (number | null)[]) => l.reduce<number>((a, b) => a + (b ?? 0), 0),
      by = (l: readonly number[]) => [...new Set(l)].map((q) => l.filter((x) => x === q).length),
      two = names(G).flatMap((_, r) => {
        const [a, b] = [0, 1].map((s) => all.find((m) => m.row === r && m.at === s)?.v);
        return typeof a === "number" && typeof b === "number" ? [Math.sign(b - a)] : [];
      });
    return [
      add(v),
      add(G.val("of")),
      all.filter((m) => m.v !== null).length,
      v.filter((q) => q !== null).length,
      names(G).length,
      two.length,
      ...by(two),
    ].map(String);
  }
  for (const [id, g] of Object.entries(ALL)) {
    if (only && !id.includes(only)) continue;
    const S = stagesOf(g, WIDTHS),
      F = figure(g, WIDTHS, { id: "how" }).drawings.slice(0, 2),
      cut = F.map((d) => pieces(d.svg));
    if (NONE[id]) {
      is(`${id}: no stages (${NONE[id]})`, !S.length, S.length);
      continue;
    }
    is(`${id}: two to four stages`, S.length >= 2 && S.length <= 4, S.length);
    is(`${id}: the finding closes it`, S.at(-1)?.at === "finding");
    is(
      `${id}: in the drawing's own order`,
      S.every((s, i) => !i || STEPS.indexOf(s.at) > STEPS.indexOf(S[i - 1]!.at)),
    );
    is(`${id}: no line twice`, new Set(S.map((s) => s.says)).size === S.length);
    const last = F.at(-1)!,
      h = last.hits,
      has = new Set(
        [
          table(g).replace(/<[^>]+>/g, " "),
          JSON.stringify(g.recipe),
          ...[true, false].flatMap((b) => [h.shade.length, drawn(g)].map((n) => counts(g, n, b, true, last.scene.marked()))),
          // How many marks are bold, each counted.
          String(h.shade.filter((q) => q === "strong").length),
          ...cut.flatMap((c) => c.all.map((p) => p.text ?? "")),
          `${h.shade.length} ${rowsOf(g).rows}`,
          // The title the graph would give itself, whose numbers are worked out from the rows.
          formOf(g.recipe.form)?.own(new Graph(g.recipe, rowsOf(g))) ?? "",
          // How many are picked out, and how many there are of each name.
          String(new Set(h.shade.flatMap((q, i) => (q === "strong" ? [h.read(i).title] : []))).size),
          ...h.shade.slice(0, 3000).flatMap((_, i) => [h.read(i).title, ...h.read(i).rows.map((r) => r.text)]),
          ...rowsOf(g).cols.flatMap((c) => {
            const n = new Map<unknown, number>();
            for (const v of c.v ?? []) n.set(v, (n.get(v) ?? 0) + 1);
            return c.levels ? [...n.values(), n.size, c.levels.length].map(String) : [String((c.v ?? []).length)];
          }),
          // Of a graph drawn as it was asked for: what its parts add up to, how many of its rows have a number, and how many of two are the higher.
          ...(g.recipe.form === "asked" ? sums(g) : []),
        ].flatMap(digits),
      );
    for (const s of S) {
      const words = s.says.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      is(`${id} ${s.at}: ${STAGE_WORDS} words at most`, words > 1 && words <= STAGE_WORDS, words, s.says);
      is(`${id} ${s.at}: ${STAGE_CHARS} characters at most`, s.says.length <= STAGE_CHARS, s.says.length);
      is(
        `${id} ${s.at}: a whole sentence`,
        /^[\p{Lu}\d“£$€]/u.test(s.says) && /[.”]$/.test(s.says) && !/undefined|NaN|null|\s[.,]|\.\./.test(s.says),
        s.says,
      );
      is(`${id} ${s.at}: plain words`, !STILL.test(s.says.replace(/“[^”]*”/g, "")), STILL.exec(s.says)?.[0], s.says);
      is(`${id} ${s.at}: nothing is called bold before it is`, s.at === "finding" || !/\bbold\b/i.test(s.says), s.says);
      is(
        `${id} ${s.at}: its numbers are the graph's`,
        digits(s.says).every((d) => has.has(d)),
        digits(s.says)
          .filter((d) => !has.has(d))
          .join(" "),
        s.says,
      );
      const upTo = cut.map((c) => c.all.filter((p) => p.step === "ground" || STEPS.indexOf(p.step) <= STEPS.indexOf(s.at)));
      is(
        `${id} ${s.at}: a dashed or dotted line is one`,
        drawnSo(
          s.says,
          upTo
            .at(-1)!
            .map((p) => p.html)
            .join(""),
        ),
        s.says,
      );
      // What each stage adds since the one before it.
      const from = S[S.indexOf(s) - 1]?.at,
        adds = (c: (typeof cut)[number]) =>
          c.all.some(
            (p) =>
              p.step !== "ground" &&
              STEPS.indexOf(p.step) <= STEPS.indexOf(s.at) &&
              (!from || STEPS.indexOf(p.step) > STEPS.indexOf(from)) &&
              shows(p),
          ) ||
          // What stands in for a mark until its own step is there to be seen as well.
          c.till.some((p) => (p.from ?? "marks") === s.at && shows(p)) ||
          (s.at === "finding" && c.all.some((p) => DARK.test(p.cls)));
      is(`${id} ${s.at}: adds something at both widths`, cut.every(adds));
    }
    is(
      `${id}: something is bold where a line says so`,
      !/^Bold\b/.test(S.at(-1)?.says ?? "") ||
        cut.every((c) => c.all.some((p) => DARK.test(p.cls) || (p.tag === "text" && /\bgx-[bf]\b/.test(p.cls)))),
    );
    if (g.recipe.form === "asked")
      cut.forEach((c, k) => {
        const spot = (p: Piece) => `${at(p, "x")},${at(p, "y")}`,
          here = new Set(c.all.filter((p) => p.tag === "use").map(spot));
        is(
          `${id} at ${WIDTHS[k]}: what stands in for a mark stands where it will`,
          c.till.filter((p) => p.tag === "use").every((p) => here.has(spot(p))),
        );
        is(
          `${id} at ${WIDTHS[k]}: nothing that stands in for a mark is dark`,
          c.till.every((p) => !DARK.test(p.cls)),
        );
      });
    cut.forEach((c, k) => {
      const texts = c.all.filter((p) => p.tag === "text" && p.text?.trim()),
        size = (p: Piece) => at(p, "font-size") || 14,
        box = (p: Piece) => {
          const w = (p.text ?? "").length * size(p) * 0.52,
            a = /text-anchor="(\w+)"/.exec(p.html)?.[1];
          return { x: at(p, "x") - (a === "end" ? w : a === "middle" ? w / 2 : 0), w, y: at(p, "y") - size(p) * 0.4 };
        };
      // A line that leads to words comes no earlier than the words.
      for (const p of c.all.filter((q) => /\bgx-lead\b/.test(q.cls) && !/\bgx-faded\b|\bgx-tick\b/.test(q.cls))) {
        const n = (/ d="M([-\d.]+)[ ,]([-\d.]+)L([-\d.]+)[ ,]([-\d.]+)"/.exec(p.html) ?? []).slice(1).map(Number);
        if (n.length < 4 || !texts.length) continue;
        const far = (t: Piece) => {
            const b = box(t);
            return Math.min(
              ...[0, 2].map((i) => Math.hypot(Math.max(b.x - n[i]!, 0, n[i]! - b.x - b.w), Math.max(0, Math.abs(n[i + 1]! - b.y) - size(t) / 2))),
            );
          },
          t = [...texts].sort((a, b) => far(a) - far(b)).slice(0, 3);
        is(
          `${id} at ${WIDTHS[k]}: a lead waits for its words`,
          t.some((q) => far(q) < 14 && (q.step === "ground" || STEPS.indexOf(q.step as never) <= STEPS.indexOf(p.step as never))) || far(t[0]!) >= 14,
          t[0]!.text,
          p.step,
        );
      }
      is(
        `${id} at ${WIDTHS[k]}: the biggest number waits for the finding`,
        texts.every(
          (p) => !/\bgx-f\b/.test(p.cls) || size(p) < 21 || p.step === "finding" || p.step === "guides" || p.step === "groups" || LATE.test(p.cls),
        ),
        texts.find((p) => /\bgx-f\b/.test(p.cls) && p.step === "marks" && !LATE.test(p.cls))?.text,
      );
    });
  }
  // A look with other marks says what its own are, and has the same stages.
  if (!only)
    for (const { name, look } of LOOKS)
      for (const id of ["301-every*", "218-every*", "307-every*"]) {
        const g = ALL[id]!,
          S = stagesOf(g, WIDTHS, look);
        is(
          `${name}, ${id}: the same stages`,
          S.map((s) => s.at).join() ===
            stagesOf(g, WIDTHS)
              .map((s) => s.at)
              .join(),
          S.map((s) => s.at).join(),
        );
        is(
          `${name}, ${id}: every line fits`,
          S.every((s) => s.says.length <= STAGE_CHARS && s.says.split(" ").length <= STAGE_WORDS),
        );
      }
});
