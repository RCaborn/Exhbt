import { DAYS, fortnight, W, type Opened } from "@/lib/opened/words";

/*
 * A job link's last fourteen days (decision 0059): a ring where its owner copied it, a filled dot where it was opened, and a
 * line from the first to today. Nothing moves. The sentence beside it says it all, so it is hidden from a screen reader.
 */

const STEP = 24;
const x = (i: number) => STEP / 2 + i * STEP;

export function Fortnight({ link, now }: { link: Opened; now?: Date }) {
  const drawn = fortnight(link, now);
  if (!drawn) return null;
  const { days, from } = drawn;
  return (
    <svg data-fortnight aria-hidden viewBox={`0 0 ${DAYS * STEP} 52`} className="mt-3.5 block w-full max-w-[25rem] overflow-visible">
      <path d={`M${x(from)} 18H${x(DAYS - 1)}`} className="stroke-field" strokeWidth={1.5} />
      {days.map((d, i) => (
        <g key={i}>
          {/* Both on one day: the ring goes round the dot. */}
          {d.copied && <circle cx={x(i)} cy={18} r={d.opened ? 10.5 : 5} className="fill-surface stroke-slate" strokeWidth={1.75} />}
          {d.opened && <circle cx={x(i)} cy={18} r={7} className="fill-jade" />}
          <text x={x(i)} y={46} textAnchor="middle" fontSize={11} fontWeight={d.opened ? 600 : 400} className={d.opened ? "fill-ink" : "fill-slate"}>
            {d.letter}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** What the two marks are. */
export function FortnightKey() {
  return (
    <p className="flex gap-5 text-sm text-graphite">
      <span className="flex items-center gap-2">
        <span aria-hidden className="size-[11px] rounded-full border-[1.75px] border-slate bg-surface" />
        {W.copied}
      </span>
      <span className="flex items-center gap-2">
        <span aria-hidden className="size-3 rounded-full bg-jade" />
        {W.opened}
      </span>
    </p>
  );
}
