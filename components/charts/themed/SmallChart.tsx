import type { CSSProperties, ReactNode } from "react";
import { alongOf, asChart, chartSummary, displayed, fmtMeasure, unitOnce, type Chart, type ChartOf } from "@/lib/exhbt/charts";
import { tied } from "@/lib/exhbt/tied";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { HiddenTable } from "../ChartFrame";
import { scaleFor } from "../scale";
import { seriesRank } from "../series";
import { Mark, ROLES, type Role } from "./Mark";
import { BESIDE, nameWide, spread, valueWide } from "./lay";
import { At, Path, pc, Sheet, Stem, styleOf, tableOf } from "./ThemedChart";

/**
 * Today's chart on a Medium tile (decision 0050): its shape, and the few words that say which mark is which. The whole
 * chart, with its title, its scales and every value, was made for a column of 260 pixels or more. Beside a tile's own words
 * it had about 200, so its values stood against the wrong points and the tile grew to twice the height of its row.
 *
 * It keeps the names of its series, a line's two ends, and the name and value of each row where there are three or fewer,
 * or else of the one its heading names. The rest is in its spoken line, its hidden table, and on the project's own page.
 */
export function SmallChart({ data, theme }: { data: Chart; theme: PortfolioTheme }) {
  const c = asChart(data);
  const shown = displayed(c);
  const signed = c.kind === "beforeAfter" && c.protect === "change";
  const drawn = draw(shown, theme, signed);
  if (!drawn) return null;
  return (
    <figure className="tc tc-small" data-chart data-axis={styleOf(theme)}>
      <Sheet />
      {drawn.keys.length > 1 && (
        <p className="tc-keys" aria-hidden>
          {drawn.keys.map((k, i) => (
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
        </p>
      )}
      <div role="img" aria-label={`${c.title.trim()}. ${chartSummary(c, fmtMeasure)}`} className="tc-draw" style={{ "--l": `${Math.round(drawn.left)}px`, "--r": `${Math.round(drawn.right)}px` } as CSSProperties}>
        {drawn.marks}
      </div>
      <HiddenTable title={c.title} table={tableOf(shown, signed)} />
    </figure>
  );
}

type Key = { role: Role; label: string; line?: boolean };
/** `left` and `right`: the room the printed words need past the drawing's own two ends. */
type Drawn = { keys: Key[]; left: number; right: number; marks: ReactNode };
/** The most rows that all keep their names and values. */
const FEW = 3;
/** Half a mark, so none is cut at the drawing's edge. */
const EDGE = 9;

function draw(c: Chart, theme: PortfolioTheme, signed: boolean): Drawn | null {
  switch (c.kind) {
    case "bar":
      return bars(c, theme);
    case "beforeAfter":
      return pairs(c, theme, signed);
    case "groupedBar":
      return groups(c, theme);
    case "stackedBar":
      return stacks(c);
    case "line":
      return lines(c, theme);
    case "scatter":
      return points(c, theme);
    default:
      return null;
  }
}

/** One row: its marks on a line, with its name over them where it keeps it. */
const Lane = ({ name, children }: { name?: string; children: ReactNode }) => (
  <div className="tc-thin" data-told={name === undefined ? undefined : ""}>
    {name && <span className="tc-label">{tied(name)}</span>}
    <div className="tc-lane">{children}</div>
  </div>
);
const Said = ({ at, text, before = false, strong }: { at: number; text: string; before?: boolean; strong?: boolean }) => (
  <span className="tc-val" data-strong={strong ? "" : undefined} style={before ? { right: `calc(${pc(100 - at)} + ${BESIDE}px)` } : { left: `calc(${pc(at)} + ${BESIDE}px)` }}>
    {text}
  </span>
);
/** Where a value stands between the least and the greatest, in percent. */
const between = (values: number[], zero: boolean) => {
  const lo = Math.min(...values, ...(zero ? [0] : [])), hi = Math.max(...values, ...(zero ? [0] : []));
  return (v: number) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
};
const roomFor = (texts: string[]) => Math.max(EDGE, ...texts.map((t) => valueWide(t) + BESIDE + 2));

function bars(c: ChartOf<"bar">, theme: PortfolioTheme): Drawn {
  const pick = c.highlight !== undefined && c.rows[c.highlight] ? c.highlight : undefined;
  const at = between(c.rows.map((r) => r.value), true), zero = at(0);
  const text = (v: number) => fmtMeasure(v, unitOnce(c).mark ?? c.unit, c.protect === "change");
  const told = (j: number) => c.rows.length <= FEW || j === pick;
  const said = (under: boolean) => roomFor(c.rows.flatMap((r, j) => (told(j) && r.value < 0 === under ? [text(r.value)] : [])));
  const below = c.rows.some((r) => r.value < 0);
  return {
    keys: [],
    left: below ? said(true) : 1,
    right: said(false),
    marks: [
      <i key="zero" aria-hidden className="tc-zero" style={{ "--at": zero / 100 } as CSSProperties} />,
      ...c.rows.map((r, j) => {
        const role: Role = pick === undefined || pick === j ? "finding" : "many";
        return (
          <Lane key={j} name={told(j) ? r.label : undefined}>
            <Stem role={role} from={zero} to={at(r.value)} />
            <At x={at(r.value)}>
              <Mark theme={theme} role={role} />
            </At>
            {told(j) && <Said at={at(r.value)} text={text(r.value)} before={r.value < 0} strong={pick === j} />}
          </Lane>
        );
      }),
    ],
  };
}

function pairs(c: ChartOf<"beforeAfter">, theme: PortfolioTheme, signed: boolean): Drawn {
  const all = c.rows.length <= FEW;
  const at = between(c.rows.flatMap((r) => [r.before, r.after]), false);
  const text = (v: number) => fmtMeasure(v, unitOnce(c).mark ?? c.unit, signed);
  const ends = c.rows.map((r) => [Math.min(r.before, r.after), Math.max(r.before, r.after)] as const);
  return {
    keys: [
      { role: "many", label: c.beforeLabel },
      { role: "finding", label: c.afterLabel },
    ],
    left: all ? roomFor(ends.map(([lo]) => text(lo))) : EDGE,
    right: all ? roomFor(ends.map(([, hi]) => text(hi))) : EDGE,
    marks: c.rows.map((r, j) => {
      const down = r.after < r.before;
      return (
        <Lane key={j} name={all ? r.label : undefined}>
          <Stem role="finding" from={at(r.before)} to={at(r.after)} />
          <At x={at(r.before)}>
            <Mark theme={theme} role="many" k={1.2} />
          </At>
          <At x={at(r.after)}>
            <Mark theme={theme} role="finding" k={1.2} />
          </At>
          {all && <Said at={at(r.before)} text={text(r.before)} before={!down} />}
          {all && <Said at={at(r.after)} text={text(r.after)} before={down} strong />}
        </Lane>
      );
    }),
  };
}

/** Its series on one line to a row, joined from the least to the greatest: four stems to a row would be a block. A few rows of two have their values at the two ends. */
function groups(c: ChartOf<"groupedBar">, theme: PortfolioTheme): Drawn {
  const n = c.series.length, at = between(c.rows.flatMap((r) => r.values), true);
  const told = n === 2 && c.rows.length <= FEW;
  const text = (v: number) => fmtMeasure(v, unitOnce(c).mark ?? c.unit, c.protect === "change");
  const ends = c.rows.map((r) => [Math.min(...r.values), Math.max(...r.values)] as const);
  const role = (k: number) => ROLES[seriesRank(k, n, c.highlight)]!;
  const order = c.series.map((_, k) => k).sort((a, b) => seriesRank(b, n, c.highlight) - seriesRank(a, n, c.highlight));
  return {
    keys: c.series.map((s, k) => ({ role: role(k), label: s.trim() || `Series ${k + 1}` })),
    left: told ? roomFor(ends.map(([lo]) => text(lo))) : EDGE,
    right: told ? roomFor(ends.map(([, hi]) => text(hi))) : EDGE,
    marks: c.rows.map((r, j) => {
      const on = r.values.map(at);
      return (
        <Lane key={j} name={c.rows.length <= FEW ? r.label : undefined}>
          <Stem role="many" from={Math.min(...on)} to={Math.max(...on)} />
          {order.map((k) => (
            <At key={k} x={on[k] ?? 0}>
              <Mark theme={theme} role={role(k)} />
            </At>
          ))}
          {told && r.values.map((v, k) => <Said key={k} at={on[k]!} text={text(v)} before={v < r.values[1 - k]! || (v === r.values[1 - k] && k === 0)} strong={role(k) === "finding"} />)}
        </Lane>
      );
    }),
  };
}

function stacks(c: ChartOf<"stackedBar">): Drawn {
  const n = c.series.length, totals = c.rows.map((r) => r.values.reduce((x, y) => x + Math.max(0, y), 0)), most = Math.max(...totals, 0) || 1;
  const role = (k: number) => ROLES[seriesRank(k, n, c.highlight)]!;
  return {
    keys: c.series.map((s, k) => ({ role: role(k), label: s.trim() || `Part ${k + 1}` })),
    left: 0,
    right: 0,
    marks: c.rows.map((r, j) => (
      <Lane key={j} name={c.rows.length <= FEW ? r.label : undefined}>
        <span className="tc-stack" style={{ width: pc((totals[j]! / most) * 100) }}>
          {c.series.map((_, k) => ((r.values[k] ?? 0) > 0 ? <i key={k} data-role={role(k)} style={{ flexGrow: r.values[k] }} /> : null))}
        </span>
      </Lane>
    )),
  };
}

/** How tall a line graph is at least, for keeping its values apart where its lines begin and end. */
const TALL = 96;
/** The most points that each keep a mark; past it only the two ends do. */
const POINTS = 6;
/** The widest a name under one end of a line may be. */
const FOOT = 84;

function lines(c: ChartOf<"line">, theme: PortfolioTheme): Drawn {
  const n = c.series.length, last = c.rows.length - 1;
  const values = c.series.map((_, k) => c.rows.map((r) => r.values[k] ?? 0));
  const y = between(values.flat(), false), along = alongOf(c.rows.map((r) => r.label), c.xTitle);
  const x = (j: number) => along.at[j]! * 100;
  const rank = (k: number) => seriesRank(k, n, c.highlight), order = c.series.map((_, k) => k).sort((a, b) => rank(a) - rank(b));
  const text = (v: number) => fmtMeasure(v, unitOnce(c).mark, c.protect === "change");
  // Every line has its last value, and its first where there are one or two of them.
  const ends = [...(n <= 2 ? [0] : []), ...(last > 0 ? [last] : [])].flatMap((j) => {
    const once = order.filter((k, i) => !order.slice(0, i).some((o) => text(values[o]![j]!) === text(values[k]![j]!)));
    const off = spread(once.map((k) => ((100 - y(values[k]![j]!)) / 100) * TALL), TALL, 0);
    return once.map((k, i) => ({ k, j, off: off[i]!, text: text(values[k]![j]!) }));
  });
  const room = (j: number) => roomFor(ends.filter((e) => e.j === j).map((e) => e.text));
  const names = [along.names[0] ?? "", along.names[last] ?? ""].map((s) => s.trim());
  return {
    keys: c.series.map((s, k) => ({ role: ROLES[rank(k)]!, label: s.trim() || `Line ${k + 1}`, line: true })),
    left: n <= 2 ? room(0) : EDGE,
    right: last > 0 ? room(last) : EDGE,
    marks: [
      <div key="shape" className="tc-shape">
        {[...order].reverse().map((k) => (
          <Path key={k} rank={rank(k)} points={values[k]!.map((v, j) => `${x(j).toFixed(2)},${(100 - y(v)).toFixed(2)}`).join(" ")} />
        ))}
        {[...order].reverse().flatMap((k) =>
          values[k]!.flatMap((v, j) =>
            last < POINTS || j === 0 || j === last
              ? [
                  <At key={`${k}-${j}`} x={x(j)} y={100 - y(v)}>
                    <Mark theme={theme} role={ROLES[rank(k)]!} />
                  </At>,
                ]
              : [],
          ),
        )}
        {ends.map((e) => (
          <span key={`${e.k} ${e.j}`} className="tc-num" data-side={e.j ? "after" : "before"} data-strong={e.k === order[0] ? "" : undefined} style={{ left: pc(x(e.j)), top: pc(100 - y(values[e.k]![e.j]!)), "--y": e.off } as CSSProperties}>
            {e.text}
          </span>
        ))}
      </div>,
      last > 0 && names.every((s) => s && nameWide(s) <= FOOT) && (
        <p key="ends" className="tc-ends">
          {names.map((s, i) => (
            <span key={i}>{tied(s)}</span>
          ))}
        </p>
      ),
    ],
  };
}

function points(c: ChartOf<"scatter">, theme: PortfolioTheme): Drawn {
  const pick = c.highlight !== undefined && c.points[c.highlight] ? c.highlight : undefined;
  const sx = scaleFor(c.points.map((p) => p.x)), sy = scaleFor(c.points.map((p) => p.y));
  const order = c.points.map((_, j) => j).sort((a, b) => Number(a === pick) - Number(b === pick));
  return {
    keys: [],
    left: EDGE,
    right: EDGE,
    marks: (
      <div className="tc-shape">
        {order.map((j) => {
          const p = c.points[j]!, at = sx.at(p.x), name = p.label?.trim();
          return (
            <At key={j} x={at} y={100 - sy.at(p.y)}>
              <Mark theme={theme} role={pick === undefined || j === pick ? "finding" : "many"} ring={j === pick} />
              {j === pick && name && (
                <span className="tc-name" data-strong="" data-side={at > 55 ? "left" : "right"}>
                  {name}
                </span>
              )}
            </At>
          );
        })}
      </div>
    ),
  };
}
