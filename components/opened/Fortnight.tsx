import { DAYS, fortnight, W, type Opened } from "@/lib/opened/words";

/*
 * A job link's last fourteen days (decision 0059): a ring where its owner copied it, a filled dot where it was opened, and a
 * line from the first to today. Nothing moves. The sentence beside it says it all, so it is hidden from a screen reader.
 * The letters are words on the page and not part of the drawing, so they stay readable on a small screen and grow with
 * the reader's text. A contrast theme leaves a drawing's colours alone, so each part says what it is there.
 */

const STEP = 24;
const x = (i: number) => STEP / 2 + i * STEP;

const Ring = ({ cx, r = 5 }: { cx: number; r?: number }) => <circle cx={cx} cy={18} r={r} className="fill-surface stroke-slate forced-colors:fill-[Canvas] forced-colors:stroke-[CanvasText]" strokeWidth={1.75} />;
const Dot = ({ cx }: { cx: number }) => <circle cx={cx} cy={18} r={7} className="fill-jade forced-colors:fill-[CanvasText]" />;

export function Fortnight({ link, now }: { link: Opened; now?: Date }) {
  const drawn = fortnight(link, now);
  if (!drawn) return null;
  const { days, from } = drawn;
  return (
    <div data-fortnight aria-hidden className="mt-3 w-full max-w-[25rem]">
      <svg viewBox={`0 0 ${DAYS * STEP} 36`} className="block w-full overflow-visible">
        <path d={`M${x(from)} 18H${x(DAYS - 1)}`} className="stroke-field forced-colors:stroke-[CanvasText]" strokeWidth={1.5} />
        {days.map((d, i) => (
          <g key={i}>
            {/* Both on one day: the ring goes round the dot. */}
            {d.copied && <Ring cx={x(i)} r={d.opened ? 10.5 : 5} />}
            {d.opened && <Dot cx={x(i)} />}
          </g>
        ))}
      </svg>
      <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] text-center text-[0.6875rem] leading-none">
        {days.map((d, i) => (
          <span key={i} className={d.opened ? "font-semibold text-ink" : "text-slate"}>
            {d.letter}
          </span>
        ))}
      </div>
    </div>
  );
}

/** What the two marks are, each drawn as it is on the line. */
export function FortnightKey() {
  const mark = "block size-[1.125rem] shrink-0";
  return (
    <p data-fortnight-key className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-graphite">
      <span className="flex items-center gap-1.5">
        <svg aria-hidden viewBox="0 9 18 18" className={mark}>
          <Ring cx={9} />
        </svg>
        {W.copied}
      </span>
      <span className="flex items-center gap-1.5">
        <svg aria-hidden viewBox="0 9 18 18" className={mark}>
          <Dot cx={9} />
        </svg>
        {W.opened}
      </span>
    </p>
  );
}
