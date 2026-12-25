import type { CSSProperties, ReactNode } from "react";
import { asChart, changesOf, chartSummary, displayed, fmtValue, namesTitle, protectNote, rowName, unitOnce, valueFormatter, type Chart as ChartData, type ChartOf } from "@/lib/exhbt/charts";
import { loose, tied } from "@/lib/exhbt/tied";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { HiddenTable, type DataTable } from "../ChartFrame";
import { niceTicks, scaleFor, tickLabel, type Scale } from "../scale";
import { seriesRank } from "../series";
import { THEMED_CSS } from "./css";
import { Mark, ROLES, type Role } from "./Mark";
import { liftOver } from "./over";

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
  const p = { theme, note: protectNote(c), summary: chartSummary(c) };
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
const pc = (v: number) => `${Math.round(v * 100) / 100}%`;
/** The line of each series on a line graph: the finding's is whole, the next takes the theme's own dashes. */
const DASH = ["", "var(--pf-other-line-dash)", "2 3", "8 3 2 3"] as const;

/** The stylesheet, on the page once. */
const Sheet = () => (
  <style href="exhbt-themed-chart" precedence="medium">
    {THEMED_CSS}
  </style>
);

function Frame({ theme, title, summary, keys = [], notes = [], table, children }: { theme: PortfolioTheme; title: string; summary?: string; keys?: Key[]; notes?: (string | null | undefined)[]; table?: DataTable; children: ReactNode }) {
  const said = notes.filter((n): n is string => Boolean(n));
  return (
    <figure className="tc" data-chart data-axis={styleOf(theme)}>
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
                    <Mark theme={theme} role={k.role} />
                  </span>
                ) : (
                  <Mark theme={theme} role={k.role} />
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

const styleOf = (t: PortfolioTheme) => t.parts!.vars["--pf-axis-style"];
/** Small ticks between the figures, on a ruler and on Plate's frame. */
const minors = (s: Scale, style: string): number[] => {
  const parts = style === "ruler" ? 5 : style === "frame" ? 2 : 0;
  if (!parts) return [];
  return s.ticks.slice(1).flatMap((b, i) => Array.from({ length: parts - 1 }, (_, k) => s.ticks[i]! + ((b - s.ticks[i]!) * (k + 1)) / parts));
};

/** One axis: its line, its ticks and its figures. `down` is the one up the side. */
function Axis({ theme, scale, unit, down = false, end }: { theme: PortfolioTheme; scale: Scale; unit?: string; down?: boolean; /** The last figure is set in from the edge. */ end?: boolean }) {
  const style = styleOf(theme);
  const at = (v: number): CSSProperties => (down ? { bottom: pc(scale.at(v)) } : { left: pc(scale.at(v)) });
  const n = scale.ticks.length;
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
          <b data-end={!down && end && i === n - 1 ? "" : undefined}>{tickLabel(t, scale, unit)}</b>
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

function Lanes({ theme, scale, xTitle, yTitle, unit, room, children }: { theme: PortfolioTheme; scale: Scale; xTitle?: string; yTitle?: string; unit?: string; /** Room beside the plot for a printed value: after it, and before it when values go below 0. */ room: boolean; children: ReactNode }) {
  // A before and after has room before its zero line for a printed value, and a name over a row starts past the line, not on it.
  const zero = scale.at(0);
  const past = !room && zero > 0 && zero < 12 ? ({ "--zero": pc(zero) } as CSSProperties) : undefined;
  return (
    <div className="tc-lanes" style={past} data-room={room ? "" : undefined} data-below={room && scale.lo < 0 && styleOf(theme) !== "frame" ? "" : undefined}>
      {xTitle && <p className="tc-what">{xTitle}</p>}
      <div className="tc-rows">
        <div className="tc-behind">
          <div className="tc-plot">
            <Grid x={scale} />
            {(styleOf(theme) === "frame" ? scale.lo < 0 : scale.lo <= 0) && scale.hi >= 0 && <i aria-hidden className="tc-zero" style={{ left: pc(scale.at(0)) }} />}
            <Axis theme={theme} scale={scale} unit={unit} />
          </div>
        </div>
        {children}
      </div>
      {yTitle && <p className="tc-what tc-under-axis">{yTitle}</p>}
    </div>
  );
}

const Row = ({ label, children, after }: { label: string; children: ReactNode; after?: ReactNode }) => (
  <div className="tc-row">
    <span className="tc-label">{label && <span>{tied(label)}</span>}</span>
    <div className="tc-lane-box">{children}</div>
    {after}
  </div>
);

/** A printed value beside a mark: past it, on the side away from zero or from its neighbour. */
const Value = ({ at, text, before, strong }: { at: number; text: string; before: boolean; strong?: boolean }) => (
  <span className="tc-val" data-strong={strong ? "" : undefined} style={before ? { right: `calc(${pc(100 - at)} + 12px)` } : { left: `calc(${pc(at)} + 12px)` }}>
    {text}
  </span>
);

const Stem = ({ role, from, to }: { role: Role; from: number; to: number }) => <i className="tc-stem" data-role={role} style={{ left: pc(Math.min(from, to)), width: pc(Math.abs(to - from)) }} />;
const At = ({ x, y, children }: { x: number; y?: number; children: ReactNode }) => (
  <span className="tc-at" style={{ left: pc(x), ...(y === undefined ? {} : { top: pc(y) }) }}>
    {children}
  </span>
);

/** One value to a row, or one for each series: a fine stem from zero with the theme's mark at its end. */
function Stems({ theme, note, summary, c, series, rows, one = false }: Shared & { c: ChartOf<"bar"> | ChartOf<"groupedBar">; series: string[]; rows: { label: string; values: number[] }[]; one?: boolean }) {
  const f = valueFormatter(c);
  const once = unitOnce(c);
  const n = series.length;
  const values = rows.flatMap((r) => r.values);
  const s = framed(theme, scaleFor(values, { zero: true }), values, c.unit);
  const picked = one && c.highlight !== undefined && c.highlight >= 0 && c.highlight < rows.length ? c.highlight : undefined;
  const role = (j: number, k: number): Role => (one ? (picked === undefined || picked === j ? "finding" : "many") : ROLES[seriesRank(k, n, c.highlight)]!);
  const name = (k: number) => series[k]?.trim() || `Series ${k + 1}`;
  const strong = (j: number, k: number) => (one ? picked === j : k === (c.highlight ?? 0));
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      keys={one ? [] : series.map((_, k) => ({ role: role(0, k), label: name(k) }))}
      notes={[c.lowerIsBetter ? "Lower is better." : null, note]}
      table={{ head: one ? [c.xTitle || "Bar", c.yTitle || "Value"] : [c.xTitle || "Group", ...series.map((_, k) => name(k))], rows: rows.map((r) => [r.label, ...series.map((_, k) => f(r.values[k] ?? 0))]) }}
    >
      <Lanes theme={theme} scale={s} xTitle={namesTitle(c.xTitle, rows.map((r) => r.label))} yTitle={once.axis} unit={c.unit} room>
        {rows.map((r, j) => (
          <Row key={j} label={rowName(r.label, c.title, rows.length)}>
            {series.map((_, k) => {
              const v = r.values[k] ?? 0;
              return (
                <div key={k} className="tc-lane">
                  <Stem role={role(j, k)} from={s.at(0)} to={s.at(v)} />
                  <At x={s.at(v)}>
                    <Mark theme={theme} role={role(j, k)} />
                  </At>
                  <Value at={s.at(v)} text={fmtValue(v, once.mark, c.protect === "change")} before={v < 0} strong={strong(j, k)} />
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
  // Marks show a place, not a length, so the scale needn't start at zero. Room at both ends for the printed values, before
  // zero too, where no tick is drawn unless a value goes there.
  const pad = Math.max((hi - lo) * 0.45, Math.abs(hi) * 0.1, 0.5);
  const a = lo - pad;
  const b = hi + pad;
  const scale: Scale = { lo: a, hi: b, at: (v) => ((v - a) / (b - a)) * 100, ticks: niceTicks(a, b, 4).filter((t) => t >= (lo >= 0 ? Math.max(0, a) : a) && t <= b) };
  const f = (v: number) => fmtValue(v, c.unit, signed);
  const once = unitOnce(c);
  const mark = (v: number) => fmtValue(v, once.mark, signed);
  const change = signed ? [] : changesOf(c);
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      keys={[{ role: "many", label: c.beforeLabel }, { role: "finding", label: c.afterLabel }]}
      notes={[note]}
      table={{ head: ["Group", c.beforeLabel, c.afterLabel], rows: c.rows.map((r) => [r.label, f(r.before), f(r.after)]) }}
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
                <Value at={x} text={mark(r.before)} before={!down} />
                <Value at={y} text={mark(r.after)} before={down} strong />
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
  const f = valueFormatter(c);
  const once = unitOnce(c);
  const mark = (v: number) => fmtValue(v, once.mark);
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
      table={{ head: [c.xTitle || "Bar", ...c.series.map((_, k) => name(k)), "Total"], rows: c.rows.map((r, j) => [r.label, ...c.series.map((_, k) => f(r.values[k] ?? 0)), f(totals[j]!)]) }}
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

/** Which labels along the foot have room: every one, every second and so on, always with the last, given the room between two points. */
function roomy(n: number, need: number, plot: number): { every: number; has: (j: number) => boolean } {
  const every = n <= 1 ? 1 : Math.max(1, Math.ceil((need * (n - 1)) / plot));
  return { every, has: (j) => j === n - 1 || (j % every === 0 && n - 1 - j >= every) };
}

/** A line stretched to its box, with a stroke that keeps its width. The ground shows either side of it. */
function Path({ rank, points }: { rank: number; points: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="tc-line" data-role={ROLES[rank]}>
      <polyline points={points} className="tc-gap" vectorEffect="non-scaling-stroke" />
      <polyline points={points} style={{ strokeDasharray: DASH[rank] || undefined }} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Line({ theme, note, summary, c }: Shared & { c: ChartOf<"line"> }) {
  const f = valueFormatter(c);
  const once = unitOnce(c);
  const foot = namesTitle(c.xTitle, c.rows.map((r) => r.label));
  const mark = (v: number) => fmtValue(v, once.mark, c.protect === "change");
  const n = c.series.length;
  const pts = c.rows.length;
  const s = scaleFor(c.rows.flatMap((r) => r.values), { pad: true });
  const x = (j: number) => (pts <= 1 ? 50 : (j / (pts - 1)) * 100);
  const y = (v: number) => 100 - s.at(v);
  const name = (k: number) => c.series[k]?.trim() || `Line ${k + 1}`;
  const rank = (k: number) => seriesRank(k, n, c.highlight);
  const order = c.series.map((_, k) => k).sort((a, b) => rank(b) - rank(a));
  const top = order[order.length - 1]!;
  const crowded = pts > 6;
  // A phone's plot is about 190px and its labels may take two lines; a laptop's is 470px or more. A label is about 7.5px a letter.
  const chars = (parts: string[]) => Math.max(1, ...parts.map((x) => x.length)) * 7.5;
  const narrow = roomy(pts, chars(c.rows.flatMap((r) => tied(r.label).split(" ").map(loose))) * 1.7 + 8, 190);
  const wide = roomy(pts, Math.min(104, chars(c.rows.map((r) => r.label))) * 1.6 + 8, 470);
  // Each value stands clear of its line, which is steeper on a phone. The first begins at its point, and the rest stand over the middle of theirs.
  const over = c.rows.map((r) => (y(r.values[top] ?? 0) / 100) * 208);
  const clear = (j: number, plot: number) => {
    const wide = mark(c.rows[j]!.values[top] ?? 0).length * 8.5;
    return pts > 1 ? liftOver(over, j, plot / (pts - 1), j === 0 ? { left: 0, right: wide + 3 } : { left: wide / 2, right: wide / 2 }) : 9;
  };
  // The other lines' last values, where one doesn't land on another.
  const last = (k: number) => y(c.rows[pts - 1]?.values[k] ?? 0);
  const ends: number[] = [];
  for (const k of c.series.map((_, k) => k)) if (k !== top && [...ends, top].every((o) => Math.abs(last(o) - last(k)) >= 9)) ends.push(k);
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      keys={c.series.map((_, k) => ({ role: ROLES[rank(k)]!, label: name(k), line: true }))}
      notes={[c.lowerIsBetter ? "Lower is better." : null, note]}
      table={{ head: [c.xTitle || "Point", ...c.series.map((_, k) => name(k))], rows: c.rows.map((r) => [r.label, ...c.series.map((_, k) => f(r.values[k] ?? 0))]) }}
    >
      {once.axis && <p className="tc-what">{once.axis}</p>}
      <div className="tc-field" data-ends={ends.length > 0 ? "" : undefined}>
        <div className="tc-plot">
          <Grid y={s} />
          <Axis theme={theme} scale={s} unit={c.unit} down />
          <span aria-hidden className="tc-axis tc-foot" style={{ "--steps": Math.max(1, (pts - 1) / narrow.every) } as CSSProperties}>
            {c.rows.map((r, j) => (
              <i key={j} className="tc-tick" data-skip={narrow.has(j) ? undefined : ""} data-never={wide.has(j) ? undefined : ""} style={{ left: pc(x(j)) }}>
                <b data-start={j === 0 ? "" : undefined} data-end={j === pts - 1 ? "" : undefined}>
                  {tied(r.label)}
                </b>
              </i>
            ))}
          </span>
          {order.map((k) => (
            <Path key={k} rank={rank(k)} points={c.rows.map((r, j) => `${x(j).toFixed(2)},${y(r.values[k] ?? 0).toFixed(2)}`).join(" ")} />
          ))}
          {order.flatMap((k) =>
            c.rows.map((r, j) => (
              <At key={`${k}-${j}`} x={x(j)} y={y(r.values[k] ?? 0)}>
                <Mark theme={theme} role={ROLES[rank(k)]!} />
              </At>
            )),
          )}
          {c.rows.map((r, j) => (
            <span key={j} className="tc-over" data-strong="" data-start={j === 0 && pts > 1 ? "" : undefined} data-skip={crowded && j !== 0 && j !== pts - 1 ? "" : undefined} style={{ left: pc(x(j)), top: pc(y(r.values[top] ?? 0)), "--clear": clear(j, 190), "--clear-wide": clear(j, 470) } as CSSProperties}>
              {mark(r.values[top] ?? 0)}
            </span>
          ))}
          {ends.map((k) => (
            <span key={k} className="tc-end" style={{ top: pc(last(k)) }}>
              {mark(c.rows[pts - 1]?.values[k] ?? 0)}
            </span>
          ))}
        </div>
      </div>
      {foot && <p className="tc-what tc-under-axis">{foot}</p>}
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
  const fx = (v: number) => fmtValue(v, c.xUnit);
  const fy = (v: number) => fmtValue(v, c.unit);
  const hi = c.highlight !== undefined && c.highlight >= 0 && c.highlight < c.points.length ? c.highlight : undefined;
  const names = c.points.map((p, j) => [p.label?.trim(), j === hi && `(${fx(p.x)}, ${fy(p.y)})`].filter(Boolean).join(" "));
  const sides = placeNames(c.points.map((p, j) => ({ x: sx.at(p.x), y: 100 - sy.at(p.y), name: names[j]! })), hi);
  // The picked-out point last, over the rest.
  const order = c.points.map((_, j) => j).sort((a, b) => Number(a === hi) - Number(b === hi));
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      table={{ head: ["Point", c.xTitle || "Across", c.yTitle || "Up"], rows: c.points.map((p, j) => [p.label?.trim() || `Point ${j + 1}`, fx(p.x), fy(p.y)]) }}
    >
      {c.yTitle && <p className="tc-what">{c.yTitle}</p>}
      <div className="tc-field tc-points">
        <div className="tc-plot">
          <Grid x={sx} y={sy} />
          <Axis theme={theme} scale={sy} unit={c.unit} down />
          <Axis theme={theme} scale={sx} unit={c.xUnit} end />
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
  const longest = Math.max(...c.tiles.map((t) => fmtValue(t.value, t.unit).length), 3);
  return (
    <Frame
      theme={theme}
      title={c.title}
      summary={summary}
      table={{ head: ["Measure", "Value", "From"], rows: c.tiles.map((t) => [t.label, fmtValue(t.value, t.unit), t.from === undefined ? "" : fmtValue(t.from, t.unit)]) }}
    >
      <div className="tc-numbers" data-n={c.tiles.length} data-dress={theme.parts!.vars["--pf-number-dress"]} style={{ "--len": longest } as CSSProperties}>
        {c.tiles.map((t, j) => (
          <div key={j} data-main={j === c.highlight ? "" : undefined}>
            <p className="tc-number">
              <span>{fmtValue(t.value, t.unit)}</span>
            </p>
            <p className="tc-says">{t.label}</p>
            {t.from !== undefined && <p className="tc-from">from {fmtValue(t.from, t.unit)}</p>}
          </div>
        ))}
      </div>
    </Frame>
  );
}

const figureLike = (s: string) => /^[-+−]?[£$€]?\s?\d[\d,]*(\.\d+)?\s?(%|[a-z]{1,4})?$/i.test(s.trim());

function Table({ theme, c }: Shared & { c: ChartOf<"table"> }) {
  // Words stay whole where the longest in each column fit a phone side by side; otherwise they break where they must.
  const longest = c.columns.map((h, k) => Math.max(...[h, ...c.rows.map((r) => r[k] ?? "")].flatMap((x) => x.split(/\s+/)).map((w) => w.length)));
  const whole = longest.reduce((a, b) => a + b, 0) <= 28;
  return (
    <figure className="tc" data-chart data-axis={styleOf(theme)}>
      <Sheet />
      <table className="tc-table" data-whole={whole ? "" : undefined}>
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
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
