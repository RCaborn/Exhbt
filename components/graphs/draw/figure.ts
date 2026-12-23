import { layout, miniOf, plural, rowsOf, table, type Checked, type Laid, type Options } from "./index";
import { PLOT_LIMITS } from "@/lib/graphs/limits";
import { esc, fill, number } from "./text";

/**
 * The whole graph as it stands on a page: the title that says the result, the drawing, any small
 * graphs, how it was tested, and the hidden table. The server writes it at 320, 520 and 720 px and the
 * stylesheet shows the widest that fits its box, so nothing spills before any script runs. The script in
 * feel.ts then redraws it at the exact width, with the page's own letter widths.
 */
export function figure(g: Checked, widths: readonly number[], o: Options = {}): { html: string; drawings: Laid[] } {
  const r = g.recipe,
    seen = drawn(g),
    blank = rowsOf(g).rows - seen,
    n = r.thin?.of ?? seen,
    drawings: Laid[] = [],
    id = o.id ?? "g";
  const at = (c: Checked, w: number, key: string, extra: Options = {}, size = w < 480 ? "phone" : w < 640 ? "mid" : "wide") => {
    const l = layout(c, w, { ...o, ...extra, id: `${id}${key}${w}` });
    drawings.push(l);
    return `<div data-size="${size}">${l.svg}</div>`;
  };
  const plots = widths.map((w) => at(g, w, "a")).join(""),
    said = [
      ...(blank && r.form !== "few" ? [`${number(blank)} blank ${blank === 1 ? "row is" : "rows are"} left out`] : []),
      ...(drawings.length ? drawings[drawings.length - 1].said : []),
    ];
  const minis = r.minis
    .map((m, k) => {
      const c = miniOf(g, k);
      return c
        ? `<div class="gx-mini"><h4>${esc(fill(m.title, r))}</h4><div class="gx-plot" data-mini="${k}" tabindex="0">${widths.map((w) => at(c, w < 480 ? w : (w - 30) / (r.minis.length > 1 ? 2 : 1), `m${k}`, {}, w < 480 ? "phone" : w < 640 ? "mid" : "wide")).join("")}</div></div>`
        : "";
    })
    .join("");
  const from = `Read from ${r.from.kind === "typed" ? "what was typed" : r.from.file ? `${r.from.file}${r.from.part ? `, ${r.from.part}` : ""}` : r.from.part ? `the ${r.from.part}` : "the write-up"}.`;
  const lines = said
    .slice(blank && r.form !== "few" ? 1 : 0)
    .map((t) => (/[.!?]$/.test(t) ? t : `${t}.`))
    .join(" ");
  // Rows left out are said where they can be seen. Where the rows came from and how a column was worked out wait behind one press.
  const notes = (r.notes ?? []).filter((t) => !/^The line leaves out/.test(t)),
    seen1 = notes.filter((t) => /(?:is|are|was|were)? left out|\bonly$|drawn at/i.test(t) && !/worked out/.test(t)),
    wide = drawings[widths.length - 1];
  const brief = (t: string) =>
    t
      .replace(/, as the write-up says/, "")
      .replace(/^The "(?:TOTAL|ALL)[^"]*" row is/i, "Total")
      .replace(/^(\d+) "(?:TOTAL|ALL)[^"]*" rows are/i, "$1 totals")
      .replace(/^The (".*?" row) is/, "$1")
      .replace(/ rows are left out/, " rows left out")
      .replace(/^Run (\S+) and Run /, "Runs $1 and ");
  const more = [from, ...(wide?.more ?? []), ...notes.filter((t) => !seen1.includes(t))],
    plain = [blank && r.form !== "few" ? `${said[0]}.` : "", lines, ...seen1.map(brief).map(stop)].filter(Boolean);
  // At most forty words are in view. A graph with more gives up, in turn: the end of the test line, what one mark is, the test line.
  const title = glue(fill(r.title, r)),
    last = (k: number) => k % widths.length === widths.length - 1,
    rest = countWords(
      `${title} ${r.minis.map((m) => fill(m.title, r)).join(" ")} ${plain.join(" ")} ${drawings
        .filter((_, k) => last(k))
        .map((d) => d.svg)
        .join(" ")} How the data was read`,
    );
  const first = (r.tested ?? "").replace(/^(?:We|I) tested /, "").split(/[;.,](?=\s)/)[0]!,
    tests = [...new Set([r.tested ?? "", ...(first.split(" ").length > 2 ? [first] : [])])].filter(Boolean),
    whats = [each(g, n), each(g, n, true)];
  const fit = tests
      .flatMap((t) => whats.map((w) => ({ t, w })))
      .concat(whats.map((w) => ({ t: "", w })))
      .find((q) => rest + countWords(`${q.w} ${q.t} ${q.t ? "Tested" : ""}`) <= PLOT_LIMITS.seenWords) ?? { t: "", w: whats[1]! },
    what = fit.w,
    seenTest = fit.t;
  if (r.tested && seenTest !== r.tested) more.unshift(`Tested: ${low(r.tested)}`);
  const html = `<div class="gx-box"><figure class="gx-figure" id="${id}">
<h3 class="gx-title" data-layer="finding">${esc(title)}</h3>${what}
<div class="gx-plot" data-main tabindex="0">${plots}</div>${minis ? `<div class="gx-minis" data-n="${r.minis.length}">${minis}</div>` : ""}
<figcaption class="gx-foot">${seenTest ? `<p><b>Tested:</b> ${esc(stop(low(seenTest.replace(/^(?:We|I) tested /, ""))))}</p>` : ""}<p>${blank && r.form !== "few" ? esc(`${said[0]}.`) : ""}<span data-said>${lines ? ` ${esc(lines)}` : ""}</span>${seen1.length ? ` ${esc(seen1.map(brief).map(stop).join(" "))}` : ""}</p><details class="gx-more"><summary>How the data was read</summary><ul>${more.map((t) => `<li>${esc(stop(t))}</li>`).join("")}</ul></details></figcaption>
<div class="gx-sr">${table(g)}</div></figure></div>`;
  return { html, drawings };
}
/** Words in view: anything with a letter in it, the numbers on a scale left out. */
export const countWords = (html: string) =>
  html
    .replace(/<text class="[^"]*gx-tk[^"]*"[^>]*>[^<]*<\/text>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter((w) => /[a-z]/i.test(w)).length;
/** Rows with a value on every scale the graph has. */
function drawn(g: Checked): number {
  const d = rowsOf(g),
    cols = [g.recipe.x, ...(g.recipe.form === "calendar" ? g.recipe.y.slice(0, 1) : g.recipe.y)]
      .map((n) => d.cols.find((c) => c.name === n)?.v)
      .filter((v) => !!v);
  let n = 0;
  for (let i = 0; i < d.rows; i++) if (cols.every((v) => v[i] !== null)) n++;
  return n;
}
/** Keeps a number with its unit or month when a title wraps. */
const glue = (t: string) => t.replace(/(\d) (?=(?:ms|s|m|mm|cm|km|kg|g|N|kN|MPa|h|min|Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)\b)/g, "$1\u00a0");
const stop = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** One short line on what a mark is, so nobody has to guess. */
function each(g: Checked, n: number, short = false): string {
  const r = g.recipe;
  if (r.form === "few" || r.form === "shares" || !r.names.row) return "";
  const many = `${number(n)} ${plural(r.names.row, n)}`;
  return `<p class="gx-each">${esc(short ? `${many}.` : r.form === "spreads" ? `${many}, all of them counted.` : r.form === "calendar" ? `${many}, one line each.` : n > 2000 ? `${many}.` : `${many}, ${r.form === "time" && !r.by && r.y.length > 1 ? "two marks" : "one mark"} each.`)}</p>`;
}
