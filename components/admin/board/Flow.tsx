import { HiddenTable } from "@/components/charts/ChartFrame";
import { aroundTitle, ribbons, type Around, type Ribbon } from "@/lib/board/leaving";
import { n } from "@/lib/board/say";

/** Heights are worked out in sixteenths of a rem, so the picture grows with the reader's text. */
const rem = (v: number) => `${v / 16}rem`;

function Side({ side, height, right }: { side: Ribbon[]; height: number; right?: boolean }) {
  return (
    <>
      <ul className={`board-names ${right ? "board-names-to" : "board-names-from"}`}>
        {side.map((b) => (
          <li key={b.id} style={{ top: rem(b.mid) }} data-left={b.left}>
            {b.name} <b>{n(b.n)}</b>
          </li>
        ))}
      </ul>
      <svg className={right ? "board-ribbons-to" : "board-ribbons-from"} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" focusable="false">
        {side.map((b) => (
          <path key={b.id} d={b.d} className={b.left ? "board-stop-fill" : "board-on-fill"} />
        ))}
      </svg>
    </>
  );
}

/** Where people came from and went, for one page: ribbons, or the table itself where there is no room to draw them. */
export function Flow({ around }: { around: Around }) {
  const drawn = ribbons(around);
  const rows = Math.max(around.before.length, around.after.length);
  const cell = (b?: { name: string; n: number }) => [b?.name ?? "", b ? n(b.n) : ""];
  const table = { head: ["Came from", "Views", "Went to", "Views"], rows: Array.from({ length: rows }, (_, i) => [...cell(around.before[i]), ...cell(around.after[i])]) };
  const title = aroundTitle(around);
  return (
    <figure className="board-flow m-0">
      <figcaption>{title}</figcaption>
      <div className="board-ribbons" aria-hidden style={{ height: rem(drawn.height) }}>
        <Side side={drawn.before} height={drawn.height} />
        <span className="board-bar" style={{ top: rem(drawn.bar.y), height: rem(drawn.bar.h) }} />
        <Side side={drawn.after} height={drawn.height} right />
      </div>
      <div className="board-lists" aria-hidden>
        {(["before", "after"] as const).map((side) => (
          <div key={side}>
            <p>{side === "before" ? "Came from" : "Went to"}</p>
            <Lines of={around[side].map((b) => ({ name: b.name, value: n(b.n) }))} />
          </div>
        ))}
      </div>
      {around.again > 0 && <p className="board-small">{around.again === 1 ? "1 view was" : `${n(around.again)} views were`} the same page loaded again.</p>}
      <HiddenTable title={title} table={table} />
    </figure>
  );
}

/** Names and what each comes to, a hairline between them. */
export function Lines({ of }: { of: readonly { name: string; value: string }[] }) {
  return (
    <dl className="board-lines">
      {of.map((l) => (
        <div key={l.name}>
          <dt>{l.name}</dt>
          <dd>{l.value}</dd>
        </div>
      ))}
    </dl>
  );
}
