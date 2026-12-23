"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { linesOf, nowOf, shareOf, troubleOf } from "@/lib/start/build-words";
import { JadeTick } from "./Choices";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";
import "./work.css";

const wires = (f: () => void) => {
  addEventListener("online", f);
  addEventListener("offline", f);
  return () => {
    removeEventListener("online", f);
    removeEventListener("offline", f);
  };
};
/** The times after which the line says it is taking a while. */
const STAGES = [20_000, 45_000, 120_000];

/** The build: a low sheet that says what is happening and what has happened, while the page is made above it. It does nothing itself (./build-run.ts). */
export function Building({ s, stage }: ScreenProps) {
  const online = useSyncExternalStore(wires, () => navigator.onLine, () => true);
  const trouble = troubleOf(s, online);
  const lines = linesOf(s);
  const share = shareOf(s);

  // How long the draft has been out, read again only when the words would change.
  const { sentAt } = s.build;
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (sentAt === null) return;
    const read = () => setWaited(Date.now() - sentAt);
    const ids = [0, ...STAGES].map((ms) => window.setTimeout(read, Math.max(0, ms - (Date.now() - sentAt)) + 20));
    return () => ids.forEach(clearTimeout);
  }, [sentAt]);
  const now = trouble ? null : nowOf(s, sentAt === null ? 0 : waited);

  // Each line is read out as it lands, and the list keeps its newest line in view. What was there on arriving isn't read again.
  const log = useRef<HTMLUListElement>(null);
  const seen = useRef<Set<string> | null>(null);
  const key = lines.map((l) => l.id).join();
  useEffect(() => {
    if (log.current) log.current.scrollTop = 1e6;
    const fresh = seen.current ? lines.filter((l) => !seen.current!.has(l.id)) : [];
    seen.current = new Set(lines.map((l) => l.id));
    if (fresh.length) stage.say(fresh.map((l) => l.say).join(". "));
    // The words of a line never change once it is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const [first] = useState(() => new Set(lines.map((l) => l.id)));

  const again = () => {
    stage.dispatch({ do: "again" });
    document.getElementById("start-q")?.focus({ preventScroll: true });
  };
  const open = () => stage.leave("/portfolio");
  return (
    <Panel
      level={2}
      shape="dock"
      glass="thick"
      q="Building your exhbt"
      problem={trouble?.say}
      go={trouble?.again ? "Try again" : trouble?.open ? "Open my exhbt" : undefined}
      onNext={trouble?.again ? again : trouble?.open ? open : undefined}
      ways={trouble?.again && trouble.open ? [{ label: "Open my exhbt", onClick: open }] : undefined}
    >
      <p className="start-now" data-idle={now ? undefined : ""}>
        {now && now !== "Done" && (
          <svg viewBox="0 0 18 18" aria-hidden className="start-spin">
            <circle cx="9" cy="9" r="7" strokeDasharray="30 14" />
          </svg>
        )}
        <span>{now ?? "Waiting"}</span>
      </p>
      <div className="start-tube" role="progressbar" aria-label="Building your exhbt" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} aria-valuetext={now ?? trouble?.say}>
        <i style={{ translate: `${(share - 1) * 100}%` }} />
      </div>
      <ul ref={log} className="start-log" tabIndex={0} aria-label="What’s done">
        {lines.map((l) => (
          <li key={l.id} data-line={l.id} data-bad={l.bad ? "" : undefined}>
            {l.bad ? <span aria-hidden className="start-mark" /> : <JadeTick className={first.has(l.id) ? "" : "start-pop"} />}
            <span>{l.say}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
