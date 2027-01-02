import type { CSSProperties, ReactNode } from "react";
import { alongOf, asChart, changesOf, chartSummary, displayed, fmtMeasure, namesTitle, protectNote, rowName, saidByAxis, saidByTitle, unitOnce, valueFormatter, type Chart as ChartData, type ChartOf } from "@/lib/exhbt/charts";
import { tied } from "@/lib/exhbt/tied";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { HiddenTable, type DataTable } from "../ChartFrame";
import { niceTicks, scaleFor, tickLabel, type Scale } from "../scale";
import { seriesRank } from "../series";
import { keptWhole, mayScroll, tableLetters } from "../table-letters";
import { THEMED_CSS } from "./css";
import { Mark, ROLES, type Role } from "./Mark";
import { BESIDE, cutNote, footOf, layNames, nameWide, placeValues, ROOMS, SMALL, spread, valueWide, type RoomId, type Value as Placed } from "./lay";

/**
 * Today's graphs (decision 0011) in a new theme's own hand (decision 0047): its marks, its axes, its line and its
 * number. Same data, same words, same summary and hidden table as components/charts/Chart.tsx, which draws them for
 * every earlier look and for a theme with no `parts`. A value is a mark at the end of a fine stem in place of a block of
 * colour. Series differ by shape as well as shade, and every value is printed in ink.
 *
 * Server-safe, no hooks. Colours are the theme's variables, so paper and a reader who asks for more contrast change
 * them without drawing again. The stylesheet goes on the page once, however many graphs it has.
 */
export function ThemedChart({ data, theme }: { data: ChartData; theme: PortfolioTheme }) {
  const c = asChart(data);
  const shown = displayed(c);
  const p = { theme, note: protectNote(c), summary: chartSummary(c, fmtMeasure) };
  switch (shown.kind) {
    case "beforeAfter":
      return <BeforeAfter {...p} c={shown} signed={c.kind === "beforeAfter" && c.protect === "change"} />;
    case "bar":
      return <Stems {...p} c={shown} series={[""]} rows={shown.rows.map((r) => ({ label: r.label, values: [r.value] }))} one />;
    case "groupedBar":
      return <Stems {...p} c={shown} series={shown.series} rows={shown.rows} />;
    case "stackedBar":
      return <Stacked {...p} c={shown} />;
    case "line":
      return <Line {...p} c={shown} />;
    case "scatter":
      return <Scatter {...p} c={shown} />;
    case "numbers":
      return <Numbers {...p} c={shown} />;
    case "table":
      return <Table {...p} c={shown} />;
  }
}

type Shared = { theme: PortfolioTheme; note: string | null; summary: string };
type Key = { role: Role; label: string; line?: boolean };
export const pc = (v: number) => `${Math.round(v * 100) / 100}%`;
/** The line of each series on a line graph: the finding's is whole, the next takes the theme's own dashes. */
const DASH = ["", "var(--pf-other-line-dash)", "2 3", "8 3 2 3"] as const;

/** Every figure of a graph, for its hidden table. */
export function tableOf(c: ChartData, signed = false): DataTable {
  const f = valueFormatter(c, fmtMeasure);
  const names = (say: string) => ("series" in c ? c.series.map((s, k) => s.trim() || `${say} ${k + 1}`) : []);
  switch (c.kind) {
    case "beforeAfter": {
      const g = (v: number) => fmtMeasure(v, c.unit, signed);
      return { head: ["Group", c.beforeLabel, c.afterLabel], rows: c.rows.map((r) => [r.label, g(r.before), g(r.after)]) };
    }
    case "bar":
      return { head: [c.xTitle || "Bar", c.yTitle || "Value"], rows: c.rows.map((r) => [r.label, f(r.value)]) };
    case "groupedBar":
      return { head: [c.xTitle || "Group", ...names("Series")], rows: c.rows.map((r) => [r.label, ...c.series.map((_, k) => f(r.values[k] ?? 0))]) };
    case "stackedBar":
      return { head: [c.xTitle || "Bar", ...names("Part"), "Total"], rows: c.rows.map((r) => [r.label, ...c.series.map((_, k) => f(r.values[k] ?? 0)), f(r.values.reduce((x, y) => x + Math.max(0, y), 0))]) };
    case "line":
      return { head: [c.xTitle || "Point", ...names("Line")], rows: c.rows.map((r) => [r.label, ...c.series.map((_, k) => f(r.values[k] ?? 0))]) };
    case "scatter":
      return { head: ["Point", c.xTitle || "Across", c.yTitle || "Up"], rows: c.points.map((p, j) => [p.label?.trim() || `Point ${j + 1}`, fmtMeasure(p.x, c.xUnit), fmtMeasure(p.y, c.unit)]) };
    case "numbers":
      return { head: ["Measure", "Value", "From"], rows: c.tiles.map((t) => [t.label, fmtMeasure(t.value, t.unit), t.from === undefined ? "" : fmtMeasure(t.from, t.unit)]) };
    case "table":
      return { head: c.columns, rows: c.rows };
  }
}

/** The stylesheet, on the page once. */
export const Sheet = () => (
  <style href="exhbt-themed-chart" precedence="medium">
    {THEMED_CSS}
  </style>
);

function Frame({ theme, title, summary, keys = [], notes = [], table, quiet, direct, children }: { theme: PortfolioTheme; title: string; summary?: string; keys?: Key[]; notes?: (string | null | undefined)[]; table?: DataTable; /** One series is what the finding is about, and the rest are in greys. */ quiet?: boolean; /** On a wide screen the lines have their names at their ends, so the key above goes. */ direct?: boolean; children: ReactNode }) {
  const said = notes.filter((n): n is string => Boolean(n));
  return (
    <figure className="tc" data-chart data-axis={styleOf(theme)} data-quiet={quiet ? "" : undefined} data-direct={direct ? "" : undefined}>
      <Sheet />
      <figcaption>
        <span className="tc-title">{title}</span>
        {keys.length > 1 && (
          <span className="tc-keys" aria-hidden>
            {keys.map((k, i) => (
              <span key={i}>
                {k.line ? (
                  <span className="tc-keyline">
                    <Path rank={ROLES.indexOf(k.role)} points="0,50 100,50" />
                    <Mark theme={theme} role={k.role} quiet={quiet} />
                  </span>
                ) : (
                  <Mark theme={theme} role={k.role} quiet={quiet} />
                )}
                {k.label}
              </span>
            ))}
          </span>
        )}
      </figcaption>
      {summary === undefined ? (
        children
      ) : (
        <div role="img" aria-label={summary} className="tc-draw">
          {children}
        </div>
      )}
      {said.map((n) => (
        <p key={n} className="tc-note">
          {n}
        </p>
      ))}
      {table && <HiddenTable title={title} table={table} />}
    </figure>
  );
}

/* ---------------- Axes ---------------- */

export const styleOf = (t: PortfolioTheme) => t.parts!.vars["--pf-axis-style"];
/** Small ticks between the figures, on a ruler and on Plate's frame. */
const minors = (s: Scale, style: string): number[] => {
  const parts = style === "ruler" ? 5 : style === "frame" ? 2 : 0;
  if (!parts) return [];
  return s.ticks.slice(1).flatMap((b, i) => Array.from({ length: parts - 1 }, (_, k) => s.ticks[i]! + ((b - s.ticks[i]!) * (k + 1)) / parts));
};

/** One axis: its line, its ticks and its figures. `down` is the one up the side. */
function Axis({ theme, scale, unit, down = false, end, phone = 0 }: { theme: PortfolioTheme; scale: Scale; unit?: string; down?: boolean; /** How wide the plot is on a phone, where every second figure goes if they would touch. */ phone?: number; /** The last figure is set in from the edge. */ end?: boolean }) {
  const style = styleOf(theme);
  const at = (v: number): CSSProperties => (down ? { bottom: pc(scale.at(v)) } : { left: pc(scale.at(v)) });
  const n = scale.ticks.length;
  const apart = n > 1 ? ((scale.at(scale.ticks[1]!) - scale.at(scale.ticks[0]!)) / 100) * phone : 0;
  const thin = phone > 0 && Math.max(...scale.ticks.map((t) => nameWide(tickLabel(t, scale, unit)))) + 4 > apart;
  const zero = Math.max(0, scale.ticks.indexOf(0));
  return (
    <span aria-hidden className={down ? "tc-axis tc-side" : "tc-axis tc-foot"}>
      {style === "scalebar" &&
        scale.ticks.slice(1).map((t, i) => {
          const a = scale.at(scale.ticks[i]!);
          return <i key={`s${t}`} className="tc-seg" style={down ? { bottom: pc(a), height: pc(scale.at(t) - a) } : { left: pc(a), width: pc(scale.at(t) - a) }} />;
        })}
      {minors(scale, style).map((t) => (
        <i key={`m${t}`} className="tc-minor" style={at(t)} />
      ))}
      {scale.ticks.map((t, i) => (
        <i key={t} className="tc-tick" style={at(t)}>
          <b data-end={!down && end && i === n - 1 ? "" : undefined} data-off={thin && (i - zero) % 2 ? "s" : undefined}>{tickLabel(t, scale, unit)}</b>
        </i>
      ))}
    </span>
  );
}

/** Logbook's small squares: four to a step, and in line with the ticks where the scale starts between two of them. */
const squares = (x?: Scale): Record<string, string> | undefined => {
  if (!x || x.ticks.length < 2) return undefined;
  const size = (x.at(x.ticks[1]!) - x.at(x.ticks[0]!)) / 4;
  const left = x.at(x.ticks[0]!) % size;
  // A background's place in percent is a share of the room it leaves, so a tile's left edge is `left` at left / (100 - size).
  return { "--sq": pc(size), "--sq-left": pc((left / (100 - size)) * 100) };
};

/** Plate's frame closes both ends, so a printed value that would cross it gets one more step of the scale. A share never goes past 100, so that step is left blank. */
export function framed(theme: PortfolioTheme, s: Scale, values: number[], unit?: string): Scale {
  if (styleOf(theme) !== "frame" || s.ticks.length < 2) return s;
  const step = s.ticks[1]! - s.ticks[0]!;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const ends = [...(lo < 0 && s.at(lo) < 22 ? [s.lo - step] : []), s.lo, s.hi, ...(hi > 0 && s.at(hi) > 78 ? [s.hi + step] : [])];
  if (ends.length === 2) return s;
  const wider = scaleFor([ends[0]!, ends[ends.length - 1]!], { zero: true, count: s.ticks.length + 1 });
  return unit?.trim() === "%" && hi <= 100 ? { ...wider, ticks: wider.ticks.filter((t) => t <= 100) } : wider;
}

/** The lines behind the marks, where the theme has them: squares on Logbook, faint lines on the rest, none on Exhbt and Gallery. */
const Grid = ({ x, y }: { x?: Scale; y?: Scale }) => (
  <span aria-hidden className="tc-grid" style={{ "--nx": (x?.ticks.length ?? 6) - 1, "--ny": (y?.ticks.length ?? 5) - 1, ...squares(x) } as CSSProperties}>
    {x?.ticks.map((t) => <i key={`x${t}`} className="tc-gx" style={{ left: pc(x.at(t)) }} />)}
    {y?.ticks.map((t) => <i key={`y${t}`} className="tc-gy" style={{ bottom: pc(y.at(t)) }} />)}
  </span>
);

/* ---------------- Rows along one scale ---------------- */

/** Where the zero line is, for a scale that has one. */
const zeroIn = (s: Scale, theme: PortfolioTheme) => ((styleOf(theme) === "frame" ? s.lo < 0 : s.lo <= 0) && s.hi >= 0 ? s.at(0) : undefined);
const splits = (s: Scale, theme: PortfolioTheme) => (zeroIn(s, theme) ?? 0) > 0;

function Lanes({ theme, scale, xTitle, yTitle, unit, room, children }: { theme: PortfolioTheme; scale: Scale; xTitle?: string; yTitle?: string; unit?: string; /** Room beside the plot for a printed value: after it, and before it when values go below 0. */ room: boolean; children: ReactNode }) {
  // On a phone a row's name stands over it, and a zero line part of the way along ran through every name. There each row has its own piece of it.
  const zero = zeroIn(scale, theme);
  return (
    <div className="tc-lanes" data-parted={splits(scale, theme) ? "" : undefined} style={splits(scale, theme) ? ({ "--zero": pc(zero!) } as CSSProperties) : undefined} data-room={room ? "" : undefined} data-below={room && scale.lo < 0 && styleOf(theme) !== "frame" ? "" : undefined}>
      {xTitle && <p className="tc-what">{xTitle}</p>}
      <div className="tc-rows">
        <div className="tc-behind">
          <div className="tc-plot">
            <Grid x={scale} />
            {zero !== undefined && <i aria-hidden className="tc-zero" style={{ left: pc(zero) }} />}
            <Axis theme={theme} scale={scale} unit={unit} phone={room ? (scale.lo < 0 && styleOf(theme) !== "frame" ? 136 : 204) : 216} />
          </div>
        </div>
        {children}
      </div>
      {yTitle && <p className="tc-what tc-under-axis">{yTitle}</p>}
    </div>
  );
}

/** `split`: the zero line runs part of the way along, so on a phone this row draws its own piece of it. */
const Row = ({ label, children, after, split }: { label: string; children: ReactNode; after?: ReactNode; split?: boolean }) => (
  <div className="tc-row">
    <span className="tc-label">{label && <span>{tied(label)}</span>}</span>
    <div className="tc-lane-box">
      {split && <i aria-hidden className="tc-zero tc-part" />}
      {children}
    </div>
    {after}
  </div>
);

/** A printed value beside a mark: past it, on the side away from zero or from its neighbour. */
const Value = ({ at, text, before, strong, over }: { at: number; text: string; before: boolean; strong?: boolean; /** It would stand on the zero line, on a phone or wherever: it goes to the line's other side. */ over?: string }) => (
  <span className="tc-val" data-strong={strong ? "" : undefined} data-over={over} style={before ? { right: `calc(${pc(100 - at)} + 12px)` } : { left: `calc(${pc(at)} + 12px)` }}>
    {text}
  </span>
);

export const Stem = ({ role, from, to }: { role: Role; from: number; to: number }) => <i className="tc-stem" data-role={role} style={{ left: pc(Math.min(from, to)), width: pc(Math.abs(to - from)) }} />;
export const At = ({ x, y, children }: { x: number; y?: number; children: ReactNode }) => (
  <span className="tc-at" style={{ left: pc(x), ...(y === undefined ? {} : { top: pc(y) }) }}>
    {children}
  </span>
);

/** One value to a row, or one for each series: a fine stem from zero with the theme's mark at its end. */
function Stems({ theme, note, summary, c, series, rows, one = false }: Shared & { c: ChartOf<"bar"> | ChartOf<"groupedBar">; series: string[]; rows: { label: string; values: number[] }[]; one?: boolean }) {
  const once = unitOnce(c);
  const n = series.length;
  const values = rows.flatMap((r) => r.values);
  const s = framed(theme, scaleFor(values, { zero: true }), values, c.unit);
  const picked = one && c.highlight !== undefined && c.highlight >= 0 && c.highlight < rows.length ? c.highlight : undefined;
  const role = (j: number, k: number): Role => (one ? (picked === undefined || picked === j ? "finding" : "many") : ROLES[seriesRank(k, n, c.highlight)]!);
  const name = (k: number) => series[k]?.trim() || `Series ${k + 1}`;
  const strong = (j: number, k: number) => (one ? picked === j : k === (c.highlight ?? 0));
  const quiet = !one && c.highlight !== undefined && n > 2;
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      keys={one ? [] : series.map((_, k) => ({ role: role(0, k), label: name(k) }))}
      quiet={quiet}
      notes={[c.lowerIsBetter ? "Lower is better." : null, note]}
      table={tableOf(c)}
    >
      <Lanes theme={theme} scale={s} xTitle={namesTitle(c.xTitle, rows.map((r) => r.label))} yTitle={once.axis} unit={c.unit} room>
        {rows.map((r, j) => (
          <Row key={j} label={rowName(r.label, c.title, rows.length)} split={splits(s, theme)}>
            {series.map((_, k) => {
              const v = r.values[k] ?? 0;
              return (
                <div key={k} className="tc-lane">
                  <Stem role={role(j, k)} from={s.at(0)} to={s.at(v)} />
                  <At x={s.at(v)}>
                    <Mark theme={theme} role={role(j, k)} quiet={quiet} />
                  </At>
                  <Value at={s.at(v)} text={fmtMeasure(v, once.mark, c.protect === "change")} before={v < 0} strong={strong(j, k)} />
                </div>
              );
            })}
          </Row>
        ))}
      </Lanes>
    </Frame>
  );
}

/** Two marks to a row, joined: the first in the many's shape, the second in the finding's. */
function BeforeAfter({ theme, note, summary, c, signed }: Shared & { c: ChartOf<"beforeAfter">; signed: boolean }) {
  const values = c.rows.flatMap((r) => [r.before, r.after]);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  // Marks show a place, not a length, so the scale needn't start at zero, but it does where zero isn't far below the lowest.
  // Room at both ends for the printed values, before zero too, where no tick is drawn unless a value goes there.
  const once = unitOnce(c);
  const mark = (v: number) => fmtMeasure(v, once.mark, signed);
  const change = signed ? [] : changesOf(c);
  // How much of a phone's row the longest value takes, with the gap to its mark.
  const phone = 272 - (change.some(Boolean) ? 56 : 0);
  const share = Math.min(0.31, (Math.max(...values.map((v) => valueWide(mark(v)))) + BESIDE + 4) / phone);
  const pad = Math.max(((hi - lo) * share) / (1 - 2 * share), Math.abs(hi) * 0.1, 0.5);
  const a = lo > 0 && lo <= hi * 0.6 ? Math.min(0, lo - pad) : lo - pad;
  // A tick just past the end is worth the little room it takes.
  const end = hi + (a === 0 ? Math.max(pad, (hi * share) / (1 - share)) : pad);
  const next = niceTicks(a, end, 4).find((t) => t > end);
  const b = next !== undefined && next - end < (end - a) * 0.06 ? next + (next - a) * 0.035 : end;
  const scale: Scale = { lo: a, hi: b, at: (v) => ((v - a) / (b - a)) * 100, ticks: niceTicks(a, b, 4).filter((t) => t >= (lo >= 0 ? Math.max(0, a) : a) && t <= b) };
  // A value to the left of its mark that would stand on the zero line, by the width it is drawn at.
  const zero = scale.at(0);
  const onZero = (v: number) => {
    const on = (wide: number) => {
      const past = ((scale.at(v) - zero) / 100) * wide - BESIDE;
      return v > 0 && a < 0 && past > -4 && past - valueWide(mark(v)) < 1;
    };
    return on(phone) ? (on(430) ? "all" : "phone") : on(430) ? "wide" : undefined;
  };
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      keys={[{ role: "many", label: c.beforeLabel }, { role: "finding", label: c.afterLabel }]}
      notes={[note, cutNote(a, b)]}
      table={tableOf(c, signed)}
    >
      <Lanes theme={theme} scale={scale} yTitle={once.axis} unit={c.unit} room={false}>
        {c.rows.map((r, j) => {
          const x = scale.at(r.before);
          const y = scale.at(r.after);
          const down = r.after < r.before;
          return (
            <Row
              key={j}
              label={rowName(r.label, c.title, c.rows.length)}
              split={splits(scale, theme)}
              after={change[j] && <span className="tc-change">{change[j]}</span>}
            >
              <div className="tc-lane tc-tall">
                <Stem role="finding" from={x} to={y} />
                <At x={x}>
                  <Mark theme={theme} role="many" k={1.35} />
                </At>
                <At x={y}>
                  <Mark theme={theme} role="finding" k={1.35} />
                </At>
                <Value at={x} text={mark(r.before)} before={!down} over={down ? undefined : onZero(r.before)} />
                <Value at={y} text={mark(r.after)} before={down} strong over={down ? onZero(r.after) : undefined} />
              </div>
            </Row>
          );
        })}
      </Lanes>
    </Frame>
  );
}

/** A total split into its parts, with each part's value under it. */
function Stacked({ theme, note, summary, c }: Shared & { c: ChartOf<"stackedBar"> }) {
  const once = unitOnce(c);
  const mark = (v: number) => fmtMeasure(v, once.mark);
  const n = c.series.length;
  const totals = c.rows.map((r) => r.values.reduce((x, y) => x + Math.max(0, y), 0));
  const s = framed(theme, scaleFor(totals, { zero: true }), totals, c.unit);
  const name = (k: number) => c.series[k]?.trim() || `Part ${k + 1}`;
  const role = (k: number) => ROLES[seriesRank(k, n, c.highlight)]!;
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      notes={[note]}
      table={tableOf(c)}
    >
      <p className="tc-keys tc-parts" aria-hidden>
        {c.series.map((_, k) => (
          <span key={k}>
            <i data-role={role(k)} />
            {name(k)}
          </span>
        ))}
      </p>
      <Lanes theme={theme} scale={s} xTitle={namesTitle(c.xTitle, c.rows.map((r) => r.label))} yTitle={once.axis} unit={c.unit} room>
        {c.rows.map((r, j) => (
          <Row key={j} label={rowName(r.label, c.title, c.rows.length)}>
            <div className="tc-lane">
              <span className="tc-stack" style={{ width: pc(s.at(totals[j]!)) }}>
                {c.series.map((_, k) => ((r.values[k] ?? 0) > 0 ? <i key={k} data-role={role(k)} style={{ flexGrow: r.values[k] }} /> : null))}
              </span>
              <Value at={s.at(totals[j]!)} text={mark(totals[j]!)} before={false} strong />
            </div>
            <p className="tc-keys tc-parts tc-each">
              {c.series.map((_, k) => (
                <span key={k}>
                  <i data-role={role(k)} />
                  {mark(r.values[k] ?? 0)}
                </span>
              ))}
            </p>
          </Row>
        ))}
      </Lanes>
    </Frame>
  );
}

/* ---------------- Two scales ---------------- */

/** A line stretched to its box, with a stroke that keeps its width. The ground shows either side of it. */
export function Path({ rank, points }: { rank: number; points: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="tc-line" data-role={ROLES[rank]}>
      <polyline points={points} className="tc-gap" vectorEffect="non-scaling-stroke" />
      <polyline points={points} style={{ strokeDasharray: DASH[rank] || undefined }} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** One number for each room, as the variables the stylesheet picks between (`--y-s`, `--y-m` and so on). */
const byRoom = (name: string, of: (room: RoomId) => number | null | undefined): CSSProperties =>
  Object.fromEntries(ROOMS.flatMap(({ id }) => ((v) => (v === null || v === undefined ? [] : [[`--${name}-${id}`, v]]))(of(id)))) as CSSProperties;
/** The rooms a word isn't printed in. */
const without = (shown: (room: RoomId) => boolean): string | undefined => ROOMS.filter(({ id }) => !shown(id)).map(({ id }) => id).join(" ") || undefined;

/** Everything about a line graph that depends on how wide and how tall it is drawn. */
function layLines({ xs, ys, order, texts, names, side, who, frame }: { /** From 0 to 1. */ xs: number[]; /** Per line, from 0 at the top to 1. */ ys: number[][]; order: number[]; texts: string[][]; names: string[]; side: number; who: string[] | null; /** A line runs down both sides of the graph, so the values at its ends stand further in. */ frame: boolean }) {
  const pts = xs.length, last = pts - 1, many = ys.length > 1, top = order[0]!;
  return ROOMS.map(({ id, wide, tall: open }) => {
    // On paper a framed graph keeps more height; it has room for it.
    const tall = frame && id === "p" ? 136 : open;
    const plot = wide - side - 8, near = (s: string | undefined) => valueWide(s ?? ""), named = who && (id === "l" || id === "t");
    const foot = [nameWide(names[0] ?? ""), nameWide(names[last] ?? "")].map((w) => Math.min(w, id === "s" ? 80 : 130) / 2);
    // Several lines have their first values on the left and their last on the right, where no line runs. One line has them over its ends.
    const ends = many ? [Math.max(...texts.map((t) => near(t[0]))) + BESIDE + 3, Math.max(...texts.map((t, k) => near(t[last]) + (named ? nameWide(who[k]!) * 1.12 + 5 : 0))) + BESIDE + 3] : [near(texts[0]?.[0]) / 2 + 2, near(texts[0]?.[last]) / 2 + 2], more = !frame ? 0 : many && id === "s" ? 2 : 6;
    const left = Math.round(Math.max(8, ends[0]! + more, foot[0]! - side + 4)), right = Math.round(Math.max(6, ends[1]! + more, foot[1]! - 8));
    const room = Math.max(60, plot - left - right), px = xs.map((x) => x * room), py = ys.map((l) => l.map((y) => y * tall));
    const put = new Map<string, number>(), set = (k: number, j: number, y: number | null) => y !== null && put.set(`${k} ${j}`, y);
    if (many)
      for (const j of [0, last]) {
        // The same value on two lines at the same place is printed once, with both names.
        const once = order.filter((k, i) => named && j === last ? true : !order.slice(0, i).some((o) => texts[o]![j] === texts[k]![j]));
        spread(once.map((k) => py[k]![j]!), tall, frame ? 9 : undefined).forEach((dy, i) => set(once[i]!, j, dy));
      }
    const inner = xs.map((_, j) => j).slice(many ? 1 : 0, many ? -1 : undefined);
    const ask = (k: number, js: number[], must = false): Placed[] => js.map((j) => ({ line: k, point: j, wide: near(texts[k]![j]), must }));
    if (!many) {
      // Every value of a single line, or every second, third and so on, with its highest and its lowest where they fit: a few by chance would look chosen.
      const own = ys[top]!, peaks = [own.indexOf(Math.min(...own)), own.indexOf(Math.max(...own))];
      const every = (k: number) => inner.filter((j) => j === last || (j % k === 0 && (k === 1 || last - j >= k)));
      const sets = Array.from({ length: Math.max(1, last) }, (_, i) => every(i + 1)).flatMap((js) => [[...new Set([...js, ...peaks])], js]);
      for (const js of [...sets, null]) {
        const on = js ?? [0, last], put = placeValues(ask(top, on, js === null), px, py, tall);
        if (js && put.some((y) => y === null)) continue;
        on.forEach((j, i) => set(top, j, put[i]!));
        break;
      }
    } else {
      // On a phone only the first line has values between its ends, and none has where the points are many. A value two lines share is printed once.
      const want = order.flatMap((k, i) => (id === "s" && (k !== top || pts > 6) ? [] : ask(k, inner.filter((j) => !order.slice(0, i).some((o) => texts[o]![j] === texts[k]![j] && Math.abs(py[o]![j]! - py[k]![j]!) < 4)))));
      placeValues(want, px, py, tall).forEach((y, i) => set(want[i]!.line, want[i]!.point, y));
    }
    return { id, left, right, foot: layNames(names, px, [left + side, right + 8], id === "s" ? SMALL : 1), put };
  });
}

function Line({ theme, note, summary, c }: Shared & { c: ChartOf<"line"> }) {
  const once = unitOnce(c);
  // A unit in the axis's title needn't stand after every point's value too.
  const unit = saidByAxis(once.axis, once.mark) ? undefined : once.mark;
  const mark = (v: number) => fmtMeasure(v, unit, c.protect === "change");
  const n = c.series.length;
  const pts = c.rows.length;
  const s = scaleFor(c.rows.flatMap((r) => r.values), { pad: true });
  const along = alongOf(c.rows.map((r) => r.label), c.xTitle);
  const x = (j: number) => along.at[j]! * 100;
  const y = (v: number) => 100 - s.at(v);
  const name = (k: number) => c.series[k]?.trim() || `Line ${k + 1}`;
  const rank = (k: number) => seriesRank(k, n, c.highlight);
  const order = c.series.map((_, k) => k).sort((a, b) => rank(a) - rank(b));
  const top = order[0]!;
  const quiet = c.highlight !== undefined && n > 2;
  const values = c.series.map((_, k) => c.rows.map((r) => r.values[k] ?? 0));
  const side = Math.max(...s.ticks.map((t) => nameWide(tickLabel(t, s, c.unit)))) + 13;
  const who = n > 1 && c.series.every((_, k) => name(k).length <= 16) ? c.series.map((_, k) => name(k)) : null;
  const lay = layLines({ xs: along.at, ys: values.map((l) => l.map((v) => y(v) / 100)), order, texts: values.map((l) => l.map(mark)), names: along.names, side, who, frame: styleOf(theme) === "frame" });
  const room = (id: RoomId) => lay.find((l) => l.id === id)!;
  const cut = cutNote(s.lo, s.hi, fmtMeasure(s.lo, once.mark));
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      keys={c.series.map((_, k) => ({ role: ROLES[rank(k)]!, label: name(k), line: true }))}
      quiet={quiet}
      direct={who !== null}
      notes={[c.lowerIsBetter ? "Lower is better." : null, note, cut, along.note]}
      table={tableOf(c)}
    >
      {once.axis && !saidByTitle(c.title, once.axis) && <p className="tc-what">{once.axis}</p>}
      <div className="tc-field tc-run" style={{ "--side": `${Math.round(side)}px`, ...byRoom("il", (id) => room(id).left), ...byRoom("ir", (id) => room(id).right), ...byRoom("fh", (id) => footOf(room(id).foot)), ...byRoom("mw", (id) => room(id).foot.wrap) } as CSSProperties}>
        <div className="tc-plot">
          <Grid y={s} />
          <Axis theme={theme} scale={s} unit={c.unit} down />
          <span aria-hidden className="tc-axis tc-foot">
            <span className="tc-data">
              {along.names.map((label, j) => (
                <i key={j} className="tc-tick" style={{ left: pc(x(j)) }}>
                  <b data-off={without((id) => room(id).foot.show[j]!)} data-low={ROOMS.filter(({ id }) => room(id).foot.row[j]).map(({ id }) => id).join(" ") || undefined}>
                    {tied(label)}
                  </b>
                </i>
              ))}
            </span>
          </span>
          <div className="tc-data">
            {[...order].reverse().map((k) => (
              <Path key={k} rank={rank(k)} points={values[k]!.map((v, j) => `${x(j).toFixed(2)},${y(v).toFixed(2)}`).join(" ")} />
            ))}
            {[...order].reverse().flatMap((k) =>
              values[k]!.map((v, j) => (
                <At key={`${k}-${j}`} x={x(j)} y={y(v)}>
                  <Mark theme={theme} role={ROLES[rank(k)]!} quiet={quiet} />
                </At>
              )),
            )}
            {order.flatMap((k) =>
              values[k]!.map((v, j) => {
                const at = `${k} ${j}`, first = n > 1 && j === 0, end = n > 1 && j === pts - 1;
                if (!lay.some((l) => l.put.has(at))) return null;
                return (
                  <span key={at} className="tc-num" data-side={first ? "before" : end ? "after" : undefined} data-strong={k === top ? "" : undefined} data-off={without((id) => room(id).put.has(at))} style={{ left: pc(x(j)), top: pc(y(v)), ...byRoom("y", (id) => room(id).put.get(at)) }}>
                    {mark(v)}
                    {end && who && <span className="tc-who"> {who[k]}</span>}
                  </span>
                );
              }),
            )}
          </div>
        </div>
      </div>
      {along.title && <p className="tc-what tc-under-axis">{along.title}</p>}
    </Frame>
  );
}

const SIDES = ["right", "left", "right below", "left below", "right above", "left above"] as const;
type Box = { x0: number; x1: number; y0: number; y1: number };

/**
 * Where each point's name goes, so that no name covers a point or another name: beside its point if there's room, else a
 * little below or above. Measured on a phone's plot, about 200px by 208px, where a long name takes two lines; a laptop's
 * is wider, so what fits here fits there. The picked-out point chooses first. With no free side, it stays beside.
 */
function placeNames(points: { x: number; y: number; name: string }[], first: number | undefined): (typeof SIDES)[number][] {
  const W = 200;
  const H = 208;
  const spots = points.map((p) => ({ x: (p.x / 100) * W, y: (p.y / 100) * H }));
  const taken: Box[] = [];
  const out: (typeof SIDES)[number][] = points.map(() => "right");
  for (const j of points.map((_, k) => k).sort((a, b) => Number(b === first) - Number(a === first))) {
    const { name } = points[j]!;
    if (!name) continue;
    const { x, y } = spots[j]!;
    const w = Math.min(104, name.length * 8);
    const h = name.length * 8 > 104 ? 34 : 17;
    const boxOf = (side: string): Box => {
      const x0 = side.startsWith("left") ? x - 12 - w : x + 12;
      const y0 = side.endsWith("below") ? y + 3 : side.endsWith("above") ? y - 3 - h : y - h / 2;
      return { x0, x1: x0 + w, y0, y1: y0 + h };
    };
    const inside = (b: Box) => b.x0 >= -4 && b.x1 <= W + 14 && b.y0 >= -16 && b.y1 <= H;
    const clear = (b: Box) =>
      spots.every((s, k) => k === j || s.x < b.x0 - 4 || s.x > b.x1 + 4 || s.y < b.y0 - 4 || s.y > b.y1 + 4) &&
      taken.every((t) => t.x1 < b.x0 || t.x0 > b.x1 || t.y1 < b.y0 || t.y0 > b.y1);
    const side = SIDES.find((s) => inside(boxOf(s)) && clear(boxOf(s))) ?? (x > W * 0.62 ? "left" : "right");
    out[j] = side;
    taken.push(boxOf(side));
  }
  return out;
}

/** Room is left past the first and last point only where the axis's own figures don't leave it, so no axis runs far past its data. */
const withRoom = (values: number[]): Scale => {
  const bare = scaleFor(values);
  return values.every((v) => bare.at(v) >= 3 && bare.at(v) <= 97) ? bare : scaleFor(values, { pad: true });
};

function Scatter({ theme, summary, c }: Shared & { c: ChartOf<"scatter"> }) {
  const sx = withRoom(c.points.map((p) => p.x));
  const sy = withRoom(c.points.map((p) => p.y));
  const fx = (v: number) => fmtMeasure(v, c.xUnit);
  const fy = (v: number) => fmtMeasure(v, c.unit);
  const hi = c.highlight !== undefined && c.highlight >= 0 && c.highlight < c.points.length ? c.highlight : undefined;
  const names = c.points.map((p, j) => [p.label?.trim(), j === hi && `(${fx(p.x)}, ${fy(p.y)})`].filter(Boolean).join(" "));
  // Both scales have their figures printed. A cut one says so too, in as few words as it takes.
  const cutX = cutNote(sx.lo, sx.hi, fx(sx.lo), "The scale across");
  const cutY = cutNote(sy.lo, sy.hi, fy(sy.lo), "The scale up the side");
  const sides = placeNames(c.points.map((p, j) => ({ x: sx.at(p.x), y: 100 - sy.at(p.y), name: names[j]! })), hi);
  // The picked-out point last, over the rest.
  const order = c.points.map((_, j) => j).sort((a, b) => Number(a === hi) - Number(b === hi));
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      notes={[cutX && cutY ? "Neither scale starts at zero." : (cutX ?? cutY)]}
      table={tableOf(c)}
    >
      {c.yTitle && <p className="tc-what">{c.yTitle}</p>}
      <div className="tc-field tc-points">
        <div className="tc-plot">
          <Grid x={sx} y={sy} />
          <Axis theme={theme} scale={sy} unit={c.unit} down />
          <Axis theme={theme} scale={sx} unit={c.xUnit} end phone={212} />
          {order.map((j) => {
            const p = c.points[j]!;
            return (
              <At key={j} x={sx.at(p.x)} y={100 - sy.at(p.y)}>
                <Mark theme={theme} role={hi === undefined || j === hi ? "finding" : "many"} ring={j === hi} />
                {names[j] && (
                  <span className="tc-name" data-strong={j === hi ? "" : undefined} data-side={sides[j]}>
                    {names[j]}
                  </span>
                )}
              </At>
            );
          })}
        </div>
      </div>
      {c.xTitle && <p className="tc-what tc-under-axis">{c.xTitle}</p>}
    </Frame>
  );
}

/* ---------------- Numbers and tables ---------------- */

/** Two to four figures, the picked-out one dressed as the theme dresses its main number. A long figure is set smaller, so it stays on one line. */
function Numbers({ theme, summary, c }: Shared & { c: ChartOf<"numbers"> }) {
  const longest = Math.max(...c.tiles.map((t) => fmtMeasure(t.value, t.unit).length), 3);
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      table={tableOf(c)}
    >
      <div className="tc-numbers" data-n={c.tiles.length} data-dress={theme.parts!.vars["--pf-number-dress"]} style={{ "--len": longest } as CSSProperties}>
        {c.tiles.map((t, j) => (
          <div key={j} data-main={j === c.highlight ? "" : undefined}>
            <p className="tc-number">
              <span>{fmtMeasure(t.value, t.unit)}</span>
            </p>
            <p className="tc-says">{t.label}</p>
            {t.from !== undefined && <p className="tc-from">from {fmtMeasure(t.from, t.unit)}</p>}
          </div>
        ))}
      </div>
    </Frame>
  );
}

const figureLike = (s: string) => /^[-+−]?[£$€]?\s?\d[\d,]*(\.\d+)?\s?(%|[a-z]{1,4})?$/i.test(s.trim());

function Table({ theme, c }: Shared & { c: ChartOf<"table"> }) {
  // Words stay whole. Where the longest in each column don't fit a phone side by side the letters are smaller there, and past that the table scrolls in its own box.
  const letters = tableLetters(c.columns, c.rows);
  return (
    <figure className="tc" data-chart data-axis={styleOf(theme)}>
      <Sheet />
      <div className="tc-wide" {...(mayScroll(letters, c.columns.length) ? { tabIndex: 0, role: "group", "aria-label": c.title } : {})}>
        <table className="tc-table" data-tight={letters > 28 ? "" : undefined}>
          <caption className="tc-title">{c.title}</caption>
          <thead>
            <tr>
              {c.columns.map((h, k) => (
                <th key={k} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.rows.map((r, j) => (
              <tr key={j} data-main={j === c.highlight ? "" : undefined}>
                {c.columns.map((_, k) => {
                  const cell = r[k] ?? "";
                  return k === 0 ? (
                    <th key={k} scope="row">
                      {j === c.highlight && <Mark theme={theme} role="finding" />}
                      {cell}
                    </th>
                  ) : (
                    <td key={k} data-figure={figureLike(cell) ? "" : undefined}>
                      {keptWhole(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
