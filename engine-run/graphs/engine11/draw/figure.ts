import { codedPeople } from "../person";
import { counts, drawn, layout, markSaid, miniOf, plural, rowsOf, spare, table, type Checked, type Laid, type Options } from "./index";
import { PLOT_LIMITS } from "../limits";
import { countAlone, counted } from "./counted";
import { cap } from "./kit";
import { isSided } from "./sided";
import { leaner } from "./lean";
import { formOf } from "../forms";
import { CAUTION, doubtIn, once, saysChance } from "./doubt";
import { asDrawn, ownWords, type Marks } from "./look";
import { whiskerTold } from "./whisker";
import { COUNTED_READINGS, CUTS, esc, fewer, fill, middleIn, number, own, READINGS, sentences, typeset } from "./text";

/**
 * The whole graph as it stands on a page: the title that says the result, the drawing, any small
 * graphs, how it was tested, and the hidden table. The server writes it at 340, 520 and 720 px and the
 * stylesheet shows the one nearest its box, so nothing spills before any script runs. The script in
 * feel.ts then redraws it at the exact width, with the page's own letter widths. A page that runs the
 * script says so with `live`, so what stands under the graph hardly moves when it does.
 */
export function figure(g: Checked, widths: readonly number[], o: Options = {}): { html: string; drawings: Laid[] } {
  let best = fitted(g, widths, o);
  for (let thrift = 1; thrift < 4 && inViewOf(best.html) > PLOT_LIMITS.seenWords; thrift++) best = fitted(g, widths, { ...o, thrift });
  return best;
}
/** The words of a page before anything on it is pressed, at its widest, without the names of a short list's rows. */
function inViewOf(html: string): number {
  return besideNames(
    html
      .replace(/<ul>[\s\S]*?<\/ul>/g, " ")
      .replace(/<p class="gx-each" data-doubt>[^<]*<\/p>/g, " ")
      .replace(/<div class="gx-sr">[\s\S]*$/, " ")
      .replace(/ aria-label="[^"]*"/g, "")
      .replace(/<div data-size="(?:phone|mid)">[\s\S]*?<\/svg><\/div>(?=<div data-size)/g, " "),
  );
}
function fitted(g: Checked, widths: readonly number[], o: Options): { html: string; drawings: Laid[] } {
  const all = noted(g, widths, o),
    own = all.drawings.slice(0, widths.length),
    hopes = [...new Set(own.flatMap((d) => d.scene.hopes))];
  if (!hopes.length) return { html: all.html, drawings: all.drawings };
  // The title's own share beside its number is the first thing to go where the page has no words left: it stays only where every other word that would be in view still is.
  // One that found no room here is counted too, as the page's own letters may find some.
  const long = (ts: readonly string[]) => countWords(ts.map((t) => `<text>${t}</text>`).join(" ")),
    bare = noted(g, widths, { ...o, sums: false }),
    /* The words for a spread come longer and shorter, so the title's own number may take what the longer ones had. */ over = (q: typeof all) =>
      countWords(/<p class="gx-each">.*?<\/p>/.exec(q.html)?.[0] ?? ""),
    give = own.at(-1)!.scene.whisk ? Math.max(0, over(bare) - over(all)) : 0,
    best = bare.words + long(hopes) - give <= PLOT_LIMITS.seenWords && all.words - long(own.at(-1)!.scene.sums) + give >= bare.words ? all : bare;
  return { html: best.html, drawings: best.drawings };
}
/** Where a scale without numbers starts has to be seen, and so has a gap that could be chance, and what a spread's thin line is: on a page with too many words the note waits behind the press before any of them does. */
function noted(g: Checked, widths: readonly number[], o: Options): ReturnType<typeof page> {
  const all = page(g, widths, o);
  return !g.recipe.note ||
    all.words <= PLOT_LIMITS.seenWords ||
    (!g.recipe.unclear && !all.drawings.slice(0, widths.length).some((d) => d.scene.keep.length || d.scene.whisk))
    ? all
    : page(g, widths, { ...o, noteless: true });
}
function page(
  g: Checked,
  widths: readonly number[],
  o: Options,
): { html: string; drawings: Laid[]; /** How many words are in view. */ words: number } {
  const r = g.recipe,
    seen = drawn(g),
    blank = r.small || formOf(r.form) ? 0 : rowsOf(g).rows - seen,
    n = r.thin?.of ?? seen,
    drawings: Laid[] = [],
    id = o.id ?? "g";
  const at = (c: Checked, w: number, key: string, extra: Options = {}, size = w < 480 ? "phone" : w < 640 ? "mid" : "wide") => {
    const l = layout(c, w, { ...o, ...extra, id: `${id}${key}${w}` });
    drawings.push(l);
    return `<div data-size="${size}">${l.svg}</div>`;
  };
  let plots = widths.map((w) => at(g, w, "a")).join(""),
    brief = false,
    over1 = 0;
  const said = [...(blank && r.form !== "few" ? [blanks(g, blank)] : []), ...(drawings.length ? drawings[drawings.length - 1].said : [])];
  // The widest drawing's lines stand under every size until the script writes each its own. Where no script will and only a narrower one had no place for the caution, they say it too.
  if (!o.live && drawings.some((d) => d.said.some((t) => t.includes(CAUTION))) && !said.some((t) => t.includes(CAUTION))) said.push(CAUTION);
  // A small strip prints its ticks' numbers, so where there is room its title says what they are.
  const midOf = (k: number) => {
    const f = r.facts.find((q) => q.id === r.minis[k]?.fact),
      w = r.facts.find((q) => q.id === f?.parts?.[0])?.kind ?? f?.kind;
    return ["marks", "nothing"].includes(r.minis[k]!.form) && (w === "mean" || w === "median")
      ? `<span data-mid> (${w === "mean" ? "average" : "median"})</span>`
      : "";
  };
  let minis = r.minis
    .map((m, k) => {
      const c = miniOf(g, k);
      return c
        ? `<div class="gx-mini"><h4>${esc(fill(m.title, r))}${midOf(k)}</h4><div class="gx-plot" data-mini="${k}" tabindex="0">${widths.map((w) => at(c, w < 480 ? w : (w - 30) / (r.minis.length > 1 ? 2 : 1), `m${k}`, { sums: false }, w < 480 ? "phone" : w < 640 ? "mid" : "wide")).join("")}</div></div>`
        : "";
    })
    .join("");
  // "Table of daylight in the model" has no number, and "report.md, table of" is no place. A sheet whose name is a number says that it is a sheet.
  const place = /^(?:table|figure) (?:of|for|showing|shows|with|to|on|by|in|from|below|above)$/i.test(r.from.part ?? "")
    ? ""
    : r.from.kind === "sheet" && r.from.part && !/\p{L}/u.test(r.from.part)
      ? `sheet ${r.from.part}`
      : r.from.part;
  // A picture was measured, never opened as a table, and the reader is told so: "Read off a picture in report.docx, figure 2."
  const off = r.from.file && /\.(?:png|jpe?g|webp|gif)$/i.test(r.from.file) ? `the picture ${r.from.file}` : `a picture in ${r.from.file ? `${r.from.file}${place ? `, ${place}` : ""}` : "the report"}`;
  const from = r.from.kind === "picture" ? `Read off ${off}.` : `Read from ${r.from.kind === "typed" ? "the write-up" : r.from.file ? `${r.from.file}${place ? `, ${place}` : ""}` : place ? `the ${place}` : "the write-up"}.`;
  const keeps = drawings.slice(0, widths.length).flatMap((d) => d.scene.keep),
    marks = drawings[widths.length - 1]?.scene.marked(),
    spelt = said.slice(blank && r.form !== "few" ? 1 : 0).map((t) => stop(formOf(r.form) ? asDrawn(t, marks, ownWords(r)) : t));
  // Rows left out are said where they can be seen. Where the rows came from and how a column was worked out wait behind one press.
  const notes = (r.notes ?? [])
      .filter((t) => !/^The line leaves out/.test(t))
      .map((t) => t.replace(/(?<=^|\. )Each mark is /g, `Each ${r.form === "calendar" || !marks ? "line" : marks.one} is `)),
    seen1 = notes.filter((t) => SEEN.test(t) && !/worked out/.test(t) && !SUMS.test(t)),
    wide = drawings[widths.length - 1];
  const curt = (t: string) =>
    t
      .replace(
        /^.+ (?:is|are) missing for ([a-z]+(?:-[a-z]+)?|\d[\d,]*) (readings?)\.$/,
        (_, n: string, w: string) => `${n.charAt(0).toUpperCase()}${n.slice(1)} ${w} ${n === "one" ? "is" : "are"} missing.`,
      )
      .replace(/, as the (?:write-up|file) says/, "")
      .replace(/^The (".*?" row) is/, "$1")
      .replace(/ rows are left out/, " rows left out")
      .replace(/^Run (\S+) and Run /, "Runs $1 and ");
  const more = [
    from,
    ...new Set([...(wide?.more ?? []), ...drawings.slice(0, widths.length).flatMap((d) => d.scene.asides)]),
    ...notes
      .filter((t) => !seen1.includes(t))
      .map((t) => (SUMS.test(t) ? (/^\d/.test(t) ? "The file's own rows of totals aren't drawn." : "The file's own row of totals isn't drawn.") : t)),
  ];
  const thrift = o.thrift ?? 0,
    inView = [
      ...new Set(
        seen1
          .map(curt)
          .map((t) => whoLeft(t, plots))
          .map((t) => whoMissing(t, plots, r.names.row ?? ""))
          .map((t) => (thrift ? tally(t) : t))
          .map(stop)
          // One row whose own open dot says "left out" on every width isn't said to be left out twice: the line waits behind the press.
          .filter(
            (t) => !(/^(?:1|One) [a-z]+ left out\.$/i.test(t) && (plots.match(/>left out<\/text>/g) ?? []).length === widths.length && more.push(t)),
          ),
      ),
    ];
  if (thrift > 2) more.push(...[...new Set(leaner(r).map(([, had]) => had))].map((t) => `The scale in full: ${t}.`));
  if (thrift) more.push(...seen1.filter((t) => tally(curt(t)) !== curt(t)).map((t) => whoLeft(t, plots)));
  let lines = spelt.join(" ");
  const footed = () => [blank && r.form !== "few" ? `${said[0]}.` : "", lines, ...inView].filter(Boolean).join(" ");
  // At most forty words are in view. A graph with more gives up, in turn: the end of the test line, what one mark is, the test line, and then what `fewer` takes from the lines under it.
  // A gap that could be chance is said in view whatever else has to go. Where the title says it, a sentence that only says it again waits behind the press.
  const scale = r.y.length === 1 ? [r.y[0], r.by, r.x].join(" ") : "",
    own1 = (r.tested ?? "").replace(/^(?:We|I) tested /, ""),
    { line: test, again } = once(own1, r.chance ? `${fill(r.title, r)}, maybe by chance` : fill(r.title, r), scale),
    chance = r.chance || saysChance(fill(r.title, r)) ? "" : doubtIn(test, fill(r.title, r), scale) || doubtIn(test),
    must = countWords(chance),
    /* The doubt has a line of its own under the title. */ doubt = r.chance ? `<p class="gx-each" data-doubt>${esc(stop(r.chance))}</p>` : "";
  const title = typeset(glue(fill(r.title, r))),
    last = (k: number) => k % widths.length === widths.length - 1,
    total = () =>
      must +
      countWords(
        `${title} ${doubt} ${r.minis.map((m) => fill(m.title, r)).join(" ")} ${footed()} ${drawings
          .filter((_, k) => last(k))
          .map((d) => d.svg)
          .join(" ")} How the data was read`,
      );
  const tests = [...new Set([again ? test : (r.tested ?? ""), ...(chance ? [chance] : sentences(test))])].filter(Boolean),
    /* A line under the graph has said which marks are readings and which their averages. */ sorted = (all: readonly string[]) =>
      !!marks?.large && all.some((t) => READINGS.test(t)),
    whatsOf = (all: readonly string[]) =>
      all.some((t) => COUNTED_READINGS.test(t))
        ? [""]
        : [
            ...new Set([
              ...(sorted(all) ? [] : [each(g, n, marks)]),
              each(g, n, marks, true),
              each(g, n, marks, "least"),
              ...(spare(g) && !marks?.whisk ? [""] : []),
            ]),
          ];
  let whats = whatsOf(spelt),
    least = whats.at(-1)!;
  let rest = total();
  const told = (minis.match(/data-mid/g) ?? []).length;
  if (told && rest + told + countWords(least) <= PLOT_LIMITS.seenWords) rest += told;
  else if (told) {
    const mids = [...minis.matchAll(/<span data-mid> \((\w+)\)<\/span>/g)].map((q) => q[1]);
    if (mids.length) {
      minis = minis.replace(/<span data-mid>.*?<\/span>/g, "");
      more.splice(1, 0, `Ticks in the small graph${mids.length > 1 ? "s" : ""} are ${mids[0] === "average" ? "averages" : "medians"}.`);
      rest = total();
    }
  }
  // The counts beside a column of percentages, and a note that says only what the page has already, wait for the press before a line about the scale does.
  // Where a dozen of them would push the line about the test out of view altogether, and without them it stays, they wait too.
  const stays = (now: number) => tests.some((t) => now - must + countWords(`${least} ${t}`) <= PLOT_LIMITS.seenWords),
    crowd =
      r.form !== "shares" || !tests.length || stays(rest) ? 0 : (drawings[widths.length - 1]!.svg.match(/>\d[\d,]* of \d[\d,]*</g) ?? []).length;
  if (
    ((r.form === "shares" || r.form === "whole" || r.small || isSided(r) || formOf(r.form)) &&
      /* The doubt's own line doesn't cost a row its name. */ rest - countWords(doubt) + countWords(least) > PLOT_LIMITS.seenWords) ||
    (crowd && stays(rest - crowd))
  ) {
    const spare = drawings.splice(widths.length);
    drawings.length = 0;
    /* What the lines about the scale can give up they give before a row loses its name. */ over1 = r.small
      ? Math.max(
          0,
          rest -
            countWords(doubt) +
            countWords(least) -
            PLOT_LIMITS.seenWords -
            countWords(spelt.join(" ")) +
            countWords(fewer(spelt, CUTS - 1, keeps).join(" ")),
        )
      : 0;
    plots = widths.map((w) => at(g, w, "a", { brief: true, over: over1 })).join("");
    drawings.push(...spare);
    brief = true;
    if (isSided(r) || over1) more.push(...[...new Set(drawings[widths.length - 1]!.scene.asides)].filter((t) => !more.includes(t)));
    rest = total();
  }
  // What the marks mean is the last of these to go, so nobody is left with a thick line and no word on it.
  // Among small dots for the readings and large ones for their averages, the line over the graph takes that on: "453 pots and their averages." It has room before a line about the scale does, and before the line about the test.
  let few = 0;
  while (few < CUTS && rest + countWords(least) > PLOT_LIMITS.seenWords) {
    few++;
    const all = fewer(spelt, few, keeps);
    lines = all.join(" ");
    whats = whatsOf(all);
    least = marks?.large && few < CUTS ? whats[0]! : whats.at(-1)!;
    rest = total();
  }
  // "One dot each" tells more than where a scale starts whose own numbers stand beside it.
  if (whats.some((t) => /shown\./.test(t)) && !middleIn(plain(whats[0]!)) && rest + countWords(whats[0]!) > PLOT_LIMITS.seenWords)
    for (let n = few + 1; n < CUTS; n++) {
      const all = fewer(spelt, n, keeps),
        next = whatsOf(all);
      if (rest - countWords(lines) + countWords(all.join(" ")) + countWords(next[0]!) > PLOT_LIMITS.seenWords) continue;
      few = n;
      lines = all.join(" ");
      whats = next;
      least = next.at(-1)!;
      rest = total();
      break;
    }
  const both = marks?.large && few ? whats.slice(0, 1) : [],
    none = r.unclear ? chance : "";
  const kept1 = fewer(spelt, few, keeps);
  if (kept1.length === spelt.length && kept1.every((t, i) => t === spelt[i])) few = 0;
  else more.splice(1, 0, ...spelt.filter((t) => !kept1.includes(t)));
  // "Averages of six slices" under the graph has said it of every dot, so the line over it doesn't.
  const mark = markSaid(g, marks),
    twice = (q: { t: string; w: string }) => !!mark && !marks?.large && !!middleIn(q.t) && !!middleIn(plain(q.w));
  // The caution that a gap could be chance never pushes the count it rests on out of view. Where the rest of that line has no room and the line over the graph has no count, it stays by itself, "603 orders", or before the doubt in the line's own words, "62 students; the gap could be chance".
  const rows1 = [r.names.row, r.names.rows].filter((t): t is string => !!t),
    doubted = chance || !!r.chance || drawings.slice(0, widths.length).some((d) => d.scene.says(CAUTION) || d.said.some((t) => t.includes(CAUTION))),
    many = doubted ? countAlone(test, rows1) : "",
    alone = !many || !chance ? many : test.indexOf(chance) > many.length ? `${many}; ${chance}` : "";
  const missed = (w: string) => {
      const q = counted(plain(w), many, rows1, [], []);
      return !!alone && q.test === many && q.over === plain(w);
    },
    withCount = (t: string) => (w: string) => [...(missed(w) ? [{ t: alone, w }] : []), { t, w }];
  const fit = [both, whats]
      .flatMap((ws) => [
        ...tests.filter((t) => t !== chance).flatMap((t) => ws.map((w) => ({ t, w }))),
        ...(chance ? ws.flatMap(withCount(chance)) : []),
        ...ws.flatMap(chance ? (w) => [{ t: none, w }] : withCount(none)),
      ])
      .find((q) => !twice(q) && rest - must + countWords(`${q.w} ${q.t}`) <= PLOT_LIMITS.seenWords) ?? { t: chance, w: least },
    what = thrift > 1 ? fit.w.replace(ONLY_COUNT, "") : fit.w,
    seenTest = fit.t;
  if (mark && !marks?.large) {
    if (!middleIn(plain(what)) && !middleIn(seenTest)) more.unshift(what ? mark : counts(g, n, false, false, marks));
  } else if (!what && whats[0]) more.unshift(counts(g, n, false, false, marks));
  // "64 students, one dot each." over the graph and "64 students, 32 per group." under it are one thing said twice.
  const each1 = plain(what),
    once1 = counted(
      each1,
      seenTest.replace(/^(?:We|I) tested /, ""),
      rows1,
      [
        ...Object.values(r.names),
        r.by ?? "",
        r.x ?? "",
        ...r.y,
        ...rowsOf(g)
          .cols.filter((c) => c.name === r.by)
          .flatMap((c) => c.levels ?? []),
      ],
      [
        fill(r.title, r),
        footed(),
        ...drawings
          .slice(0, widths.length)
          .flatMap((d) => [...d.svg.matchAll(/<text\b(?![^>]*gx-tk)[^>]*>([\s\S]*?)<\/text>/g)].map((q) => plain(q[1]!))),
      ],
      mark,
    ),
    over = once1.over === each1 ? what : once1.over ? `<p class="gx-each">${esc(once1.over)}</p>` : "",
    line = once1.test;
  const thin = marks?.whisk ? rowsOf(g).cols.find((c) => c.name === r.y[0])?.out : undefined;
  if (thin) more.unshift(whiskerTold(thin));
  // What is in view isn't said again behind the press.
  const unsaid = !seenTest
    ? [own1]
    : [
        seenTest === r.tested || seenTest === test
          ? ""
          : seenTest === chance && chance
            ? besides(test, chance)
            : seenTest === alone && chance
              ? besides(test.slice(many.length), chance)
              : test.startsWith(seenTest)
                ? test.slice(seenTest.length)
                : test,
        again,
      ];
  more.unshift(...unsaid.filter((t) => /\w/.test(t)).map((t) => cap(t.replace(/^[;.,\s]+|[;,\s]+$/g, ""))));
  const html = `<div class="gx-box"><figure class="gx-figure" id="${id}"${brief ? ` data-brief${over1 ? `="${over1}"` : ""}` : ""}${o.sums === false ? " data-bare" : ""}${o.noteless ? " data-noteless" : ""}${thrift ? ` data-thrift="${thrift}"` : ""}${o.live ? " data-live" : ""}>
<h3 class="gx-title" data-layer="finding">${parted(title, o.look?.wide)}</h3>${doubt}${over}
<div class="gx-plot" data-main tabindex="0">${plots}</div>${minis ? `<div class="gx-minis" data-n="${r.minis.length}">${minis}</div>` : ""}
<figcaption class="gx-foot">${line ? `<p data-tested>${esc(stop(cap(line)))}</p>` : ""}<p class="gx-told">${blank && r.form !== "few" ? `<span>${esc(`${said[0]}.`)}</span>` : ""}<span data-said${few ? ` data-few="${few}"` : ""}>${lines ? ` ${esc(lines)}` : ""}</span>${seen1.length ? `<span> ${esc(inView.join(" "))}</span>` : ""}</p><details class="gx-more"><summary>How the data was read</summary><ul>${more
    .filter((t) => /[\p{L}\d]/u.test(t))
    .map((t) => `<li>${esc(stop(t))}</li>`)
    .join("")}</ul></details></figcaption>
<div class="gx-sr">${table(g)}</div></figure></div>`;
  return { html, drawings, words: rest - must + countWords(`${over} ${line}`) };
}
/** "Ppt P17 and Ppt P44 left out" gives two people's codes away to nobody's gain: where the picture shows no codes they are counted, "2 participants left out". */
const CODED =
    /^((participant|ppt|pupil|student|patient|subject|child|volunteer|respondent)s? [a-z]{0,2}\d+)((?:(?:, | and )(?:\2 )?[a-z]{0,2}\d+)*)(?: (?:is|are))? left out\b/i,
  whoLeft = (t: string, plot: string): string =>
    t.replace(CODED, (all: string, a: string, w: string, rest: string) => {
      const letters = /([a-z]{0,2})\d+$/i.exec(a)![1]!; // A picture that names its rows T1 to T9 says that T7 is missing.
      if (new RegExp(letters ? `>\\s*(?:${w} )?${letters}\\d+\\s*<` : `>\\s*${w}s?(?: \\d+)?\\s*<`, "i").test(plot)) return all;
      const n = 1 + (rest.match(/, | and /g)?.length ?? 0),
        one = /^(?:ppt|subject)$/i.test(w) ? "participant" : w.toLowerCase();
      return `${n} ${n === 1 ? one : one === "child" ? "children" : `${one}s`} left out`;
    });
/** The same for a reading that is missing: "June is missing for T6" says nothing under a picture that names nobody, so it says "for one pupil". */
const whoMissing = (t: string, plot: string, row: string): string =>
  t.replace(
    /((?:is|are) missing for )([A-Za-z]{1,3}[- ]?\d{1,4}(?:(?:, | and )[A-Za-z]{1,3}[- ]?\d{1,4})*)(?=[.;]|$)/,
    (all: string, a: string, codes: string) => {
      const C = codes.split(/, | and /);
      if (!codedPeople([...C, C[0]!], row) || C.some((c) => plot.includes(`>${c}<`))) return all;
      return `${a}${C.length === 1 ? `one ${row}` : `${NUMBER[C.length] ?? C.length} ${row === "child" ? "children" : row === "person" ? "people" : `${row}s`}`}`;
    },
  );
/** What a full page says of the rows that were left out: how many. Their names wait behind the press. */
const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
  tally = (t: string): string => {
    const ruled = /^(\d[\d,]* of \d[\d,]* [a-z ]+ left out): /i.exec(t); // How many of how many. The reasons wait behind the press.
    if (ruled) return ruled[1]!;
    const short = /^(\d[\d,]* [a-z]+)(?: with a number missing left out| left out, (?:each )?with a number missing)\.?$/i.exec(t); // A pupil or a player, by their own word.
    if (short) return `${short[1]!} left out`;
    const m = /^(.+?)(?: (row|reading|column|record|answer)s?)?(?: marked as not used)?(?: (?:is|are))? left out\.?$/i.exec(t);
    if (!m) return /^No (?:figure|reading)s? for .*\d.*,/.test(t) ? "Some figures are missing" : t;
    const lead = /^(\d[\d,]*|[a-z]+) /i.exec(`${m[1]} `)?.[1]!.toLowerCase() ?? "",
      n = /^\d/.test(lead)
        ? Number(lead.replace(/,/g, ""))
        : NUMBER.indexOf(lead) > 0
          ? NUMBER.indexOf(lead)
          : /"[^"]*,|\b(?:other|every|all)\b/i.test(m[1]!)
            ? 0
            : m[1]!.split(/, | and /).length;
    return n ? `${number(n)} ${plural((m[2] ?? "row").toLowerCase(), n)} left out` : t;
  };
/** What the line over the graph says after how many there are: that shared dots are the strongest, or that each picture is one of what its name says. */
const ONLY_COUNT = /, the shared ones strongest(?=\.)|<p class="gx-each">A picture for each of [^<]*<\/p>/;
/** The words of a piece of the page, without its marks. */
const plain = (html: string): string =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ")
    .trim();
/** The line about the test without one part of it, wherever in the line that stood. */
const besides = (line: string, part: string): string => {
  const i = line.indexOf(part),
    a = line.slice(0, i).replace(/[;,\s]+$/, ""),
    b = line.slice(i + part.length).replace(/^[;.,\s]+/, "");
  return a && b ? `${stop(a)} ${cap(b)}` : a || b;
};
/** Words in view: anything with a letter in it, but not a code such as R7, which is read as a number is. The numbers on a scale are left out, and so is the unit that ends a number, "335 ms" and "7 min 38 s": it is read as one thing. */
export const countWords = (html: string) =>
  html
    .replace(/(>[^<]*\d) (?:[^\s<>\d]{1,7}|[^\s<>\d]{1,3} [^\s<>\d/]{1,3}\/[^\s<>\d]{1,4})(?=<\/(?:text|tspan)>)/g, "$1")
    .replace(/>(?:\d+\s(?:h|min)\s)+\d+\s?s?(?=<)/g, ">0")
    .replace(/<text class="[^"]*gx-tk[^"]*"[^>]*>[^<]*<\/text>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter((w) => /[a-z]/i.test(w) && !/^[A-Z]{1,2}\d{1,3}$/.test(w)).length;
/** The same without the names of a short list's rows, which stay however full the page is: what PLOT_LIMITS.seenWords holds. */
export const besideNames = (html: string) => countWords(html.replace(/<text class="[^"]*gx-nm[^"]*"[^>]*>[^<]*<\/text>/g, " "));
/** Keeps a number with what it counts, "5 of 6" and "60 degrees", when a title wraps, and leaves no short word alone on the last line. */
export const glue = (t: string) =>
  t
    .replace(/(\d[\d,.]*%?) (of) (?=\d)/g, "$1\u00a0$2\u00a0")
    .replace(/(?<=^|[\s(\u00a0])([£$€\u2212<>~-]*\d[\d,.]*%?) (?=([^\s]{1,9})(?:\s|[,.;:)]|$))/g, (all, n: string, w: string) =>
      NO_UNIT.test(w) ? all : `${n}\u00a0`,
    )
    .replace(COUNTED, "$1\u00a0")
    .replace(NAMED, "$1\u00a0")
    .replace(/ (\S{1,8})$/, "\u00a0$1");
/** Words after a number that aren't what it counts. */
const NO_UNIT =
  /^(?:to|and|or|in|on|at|by|for|from|with|than|against|but|after|before|as|the|a|an|is|was|were|are|when|while|over|under|above|below|up|down|off|each|per|more|less|fewer|higher|lower|faster|slower|quicker|longer|shorter|better|worse|between|through|into|until|since|during|across|around|near|not|so|if|then|who|that|which|had|has|have|did|does|do|could|would|will|can|may|all|both|every|only|just|also)$/i;
/** "Two weeks" and "week seven" stay on one line, as "2 weeks" does. */
const WORD = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half",
  COUNTED = new RegExp(
    `\\b(${WORD}) (?=(?:seconds?|minutes?|mins?|hours?|days?|weeks?|months?|years?|times|marks?|points?|degrees?|pounds?|pence|per cent)\\b)`,
    "gi",
  ),
  NAMED = new RegExp(
    `\\b(day|week|month|year|term|lesson|round|run|trial|site|room|group|class|phase|stage|step|part|chapter) (?=(?:${WORD}|\\d{1,2}|[A-Z])(?:[\\s,.;:)]|$))`,
    "gi",
  );
/** A hyphened word stays whole: never "28-" at the end of a line and "day" on the next. */
const kept = (t: string) =>
  t
    .split(/([ \u00a0])/)
    .map((w) => (/[^\s]-[^\s]/.test(w) && w.length <= 20 ? `<span class="gx-keep">${esc(w)}</span>` : esc(w)))
    .join("");
/** A title of two parts breaks between them: "Small swings gave g of 9.79;" and then "large swings gave 9.31". The parts must be of a size, and short enough for a line each. A list's comma is no such place. */
function parted(t: string, wide = 1): string {
  const at = [...t.matchAll(/(?<=[\p{L}\d%)"\u201d'\u2019])([;:,])[ \u00a0](?!\d+[ \u00a0](?:and|or)\b)/gu)],
    strong = at.filter((m) => m[1] !== ","),
    m = strong.length === 1 ? strong[0] : strong.length || at.length > 1 ? undefined : at[0];
  if (!m) return kept(t);
  const a = t.slice(0, m.index + 1),
    b = t.slice(m.index + 2),
    long = Math.max(a.length, b.length) * wide,
    short = Math.min(a.length, b.length) * wide;
  if (short < long * 0.38 || long > 46 || (m[1] === "," && /^\S+(?:[ \u00a0]\S+)?[ \u00a0](?:and|or)\b/.test(b))) return kept(t);
  return [a, b].map((p) => `<span class="gx-part${long <= 27 ? " gx-part-s" : ""}">${kept(p)}</span>`).join(" ");
}
/** Rows with a blank in a column the graph needs, in the write-up's words: "4 swimmers have no number under 50 m time". */
function blanks(g: Checked, n: number): string {
  const r = g.recipe,
    need = [...new Set([r.x, ...(r.form === "calendar" ? r.y.slice(0, 1) : r.y)])].flatMap((c) =>
      rowsOf(g).cols.filter((q) => q.name === c && q.v?.some((v) => v === null)),
    ),
    name = need.map((c) => (own(r.names, c.name) || c.name).replace(/,(?!\d).*$/, "").trim());
  return `${number(n)} ${r.names.row ? (n > 1 && r.names.rows) || plural(r.names.row, n) : n === 1 ? "row" : "rows"} ${n === 1 ? "has" : "have"} no ${need.length && need.every((c) => c.type === "date") ? "date" : need.length && need.every((c) => c.levels) ? "answer" : "number"} under ${[...new Set(name)].join(" or ")}`;
}
/** What is told where it can be seen: any row a reader could look for and not find, and what a mark stands for. */
const SEEN =
  /(?:is|are|was|were)? left out|\bonly$|drawn at|^The \d+ include |\b(?:is|are) missing\b|^[^:]{2,90}: (?:not|outside|left out|excluded|only)\b|^(?:The lines either side|The write-up doesn't say what the \u00b1)/i;
/** The file's own row of totals. Nobody looks for it among the marks, so it waits with how the data was read. */
const SUMS = /^(?:The|\d+) "(?:grand |sub ?)?(?:total|all|sum|overall)[^"]*" rows? /i;
const stop = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
/** One short line on what a mark is, so nobody has to guess. */
const each = (g: Checked, n: number, marks: Marks | undefined, short: boolean | "least" = false): string => {
  const t = counts(g, n, short, false, marks);
  return t ? `<p class="gx-each">${esc(t)}</p>` : "";
};
