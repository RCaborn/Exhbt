import { HiddenTable } from "@/components/charts/ChartFrame";
import { n } from "@/lib/board/say";
import { dotLines, dotNote, dotsOf, dotStandsFor, type Way as WayData, type WayRow } from "@/lib/board/way";

/** Dots to a line. A phone is given fewer, so a dot is never too small to see. Both are drawn and the CSS shows one. */
const LINES = [
  { size: "wide", per: 100 },
  { size: "narrow", per: 50 },
] as const;
const PITCH = 10;

function Dots({ row, unit }: { row: WayRow; unit: number }) {
  const { on, stopped } = dotsOf(row, unit);
  const count = on + stopped;
  if (!count) return null;
  return LINES.map(({ size, per }) => (
    <svg key={size} className={`board-dots board-dots-${size}`} viewBox={`0 0 ${per * PITCH} ${Math.ceil(count / per) * PITCH}`} focusable="false">
      {on > 0 && <path className="board-on" d={dotLines(0, on, per, PITCH)} />}
      {stopped > 0 && <path className={row.kind === "came" ? "board-looked" : row.kind === "end" ? "board-on" : "board-stop"} d={dotLines(on, stopped, per, PITCH)} />}
    </svg>
  ));
}

/** From the first page to paying: a row of dots for each step, with every number printed and the same numbers in a table. */
export function Way({ way }: { way: WayData }) {
  const most = Math.max(...way.rows.map((r) => r.of));
  const unit = dotStandsFor(most);
  return (
    <figure className="m-0">
      <div className="board-way" aria-hidden>
        {way.rows.map((r) => (
          <div key={r.id} className="board-step" data-step={r.id} data-worst={r.worst || undefined}>
            <p>
              <b>{r.name}</b> <small>{r.note}</small>
            </p>
            <div>
              <Dots row={r} unit={unit} />
            </div>
          </div>
        ))}
      </div>
      <HiddenTable
        title="How many got to each step, and how many stopped there"
        table={{ head: ["Step", "Got there", "Stopped there"], rows: way.rows.map((r) => [r.name, n(r.of), r.kind === "end" ? "" : n(r.stopped)]) }}
      />
      {most > 0 && (
      <figcaption className="board-key">
        <span aria-hidden>
          <i className="board-key-stop" />
          stopped here
        </span>
        <span aria-hidden>
          <i className="board-key-on" />
          went on
        </span>
        <span>{dotNote(unit)}</span>
        {way.uncounted && <span>Some people who gave an email weren&rsquo;t counted on the way.</span>}
      </figcaption>
      )}
    </figure>
  );
}
