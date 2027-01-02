import type { CSSProperties } from "react";
import { HiddenTable } from "@/components/charts/ChartFrame";
import { many, n, share } from "@/lib/board/say";
import { axisEnd, type Starter } from "@/lib/board/starts";

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The ads page's are only those /go sent there, so its line says so. */
const accounts = (s: Starter) => (s.accounts === undefined || (s.page === "/start" && !s.accounts) ? "" : `, ${many(s.accounts, "new account", "new accounts")}${s.page === "/start" ? " by /go" : ""}`);

/** The share of each page's views that went straight to the start: a dot, and a line for how far luck alone could move it. */
export function Starts({ of }: { of: readonly Starter[] }) {
  const { end, ticks } = axisEnd(of);
  const at = (v: number) => `${+((100 * v) / end).toFixed(2)}%`;
  return (
    <figure className="m-0">
      <div className="board-starts" aria-hidden>
        {of.map((s) => (
          <div key={s.page} className="board-start">
            <p>
              <b>{s.name}</b> <small>{`${n(s.started)} of ${n(s.views)} started${accounts(s)}`}</small>
            </p>
            <div className="board-track" style={{ "--lo": at(s.lo), "--hi": at(s.hi), "--at": at(s.share) } as CSSProperties}>
              {ticks.map((t) => (
                <i key={t} style={{ left: at(t) }} />
              ))}
              <span className="board-luck" />
              <span className="board-dot" />
              <b>{share(s.started, s.views)}</b>
            </div>
          </div>
        ))}
        <div className="board-start board-axis">
          <span />
          <div className="board-track">
            {ticks.map((t) => (
              <span key={t} style={{ left: at(t) }}>
                {pct(t)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <HiddenTable
        title="The share of each page's views that went straight to the start"
        table={{ head: ["Page", "Started", "New accounts", "Views", "Share", "Luck alone could put it anywhere from", "To"], rows: of.map((s) => [s.name, n(s.started), accounts(s).slice(2) || "Not counted", n(s.views), share(s.started, s.views), pct(s.lo), pct(s.hi)]) }}
      />
    </figure>
  );
}
