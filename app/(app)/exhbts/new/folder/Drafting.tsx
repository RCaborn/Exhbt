"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { ChevronDown, Loader2 } from "lucide-react";
import { markSteps } from "@/app/(app)/exhbts/[id]/actions";
import { StepCards } from "@/components/exhbt/StepCards";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { START_FROM_FOLDER } from "@/lib/add-exhbt";
import { Behind } from "./PileArt";
import type { Drafts, Row } from "./use-drafting";
import { DRAFTING, END, ROW_STATE, TROUBLE, type Mode, type RowState } from "./words";

/** The drafts being made one after another, and the same page once the last is done. */
export function Drafting({ top, drafts, mode, portfolioFirst, onAgain }: { top: RefObject<HTMLHeadingElement | null>; drafts: Drafts; mode: Mode; portfolioFirst: boolean; onAgain: () => void }) {
  const { rows, running, stopped, stopping, offline } = drafts;
  // Somebody has opened a draft's steps. If nobody has, they all open once the last draft is done.
  const [opened, setOpened] = useState(false);
  const done = rows.filter((r) => r.done);
  const first = done[0]?.done;
  const busy = rows.findIndex((r) => !["waiting", "drafted", "failed", "not"].includes(r.state) || (running && r.state === "waiting"));
  const rest = rows.filter((r) => !r.done);
  const canStop = running && !stopping && rest.length > 1 && rest.at(-1)?.id !== rows[busy]?.id;
  const heading = running ? DRAFTING.heading(rows.length) : done.length ? END.heading(done.length) : END.noneHeading(rows.length);
  const retry = !running && rest.length > 0 && (!stopped || (stopped.kind === "notice" && stopped.retry));
  const reason = stopped?.kind === "notice" ? stopped.reason || TROUBLE.lost(done.length > 0) : null;

  // The Stop button goes once it is pressed, or on the last draft. The focus goes to the heading rather than nowhere.
  const had = useRef(false);
  const stopHeld = useRef(false);
  useEffect(() => {
    if (had.current && !canStop && stopHeld.current && document.activeElement === document.body) top.current?.focus({ preventScroll: true });
    had.current = canStop;
  }, [canStop, top]);

  return (
    <section className="folder-drafting" data-running={running || undefined}>
      <div className="folder-intro">
        <h1 ref={top} tabIndex={-1} className="folder-heading">
          {heading}
        </h1>
        {running ? (
          <p>
            {DRAFTING.keepOpen}
            <br />
            <span className="tabular-nums">{done.length > 0 && DRAFTING.count(done.length, rows.length)}&nbsp;</span>
          </p>
        ) : (
          done.length > 0 && <p>{END.line(done.length)}</p>
        )}
        {/* Its line is kept from the start, so the rows don't move when the first draft arrives. */}
        {(running || done.some((r) => r.done!.steps.length)) && <p className="folder-steps-line">{done.some((r) => r.done!.steps.length) && DRAFTING.steps}</p>}
      </div>

      {offline && <Notice status="warning" title={DRAFTING.offline} />}
      {stopped?.kind === "plan" && <UpgradePrompt reason={stopped.reason} upgradeTo={stopped.upgradeTo} tone="alert" primary={done.length === 0} />}
      {reason && <Notice status="error" title={reason} />}
      {stopped?.kind === "session" && (
        <div role="alert" className="folder-signed-out">
          {TROUBLE.signedOut}{" "}
          <a href={`/login?next=${encodeURIComponent(START_FROM_FOLDER)}`} className="link">
            {TROUBLE.signIn}
          </a>
          {TROUBLE.signInThen(mode, done.length > 0)}
        </div>
      )}

      {(canStop || first || retry) && (
        <div
          className="folder-buttons"
          onFocus={() => (stopHeld.current = canStop)}
          onBlur={(e) => {
            if (e.relatedTarget) stopHeld.current = false;
          }}
        >
          {canStop && <Button onClick={drafts.stopAfterThis}>{DRAFTING.stop}</Button>}
          {!running && first && (
            <Button variant="primary" size="lg" href={portfolioFirst ? `/portfolio?at=${first.id}` : "/exhbts"}>
              {END.see(done.length)}
            </Button>
          )}
          {retry && (
            <Button size="lg" variant={first ? "secondary" : "primary"} onClick={onAgain}>
              {rest.every((r) => r.state === "failed") ? END.again : END.rest}
            </Button>
          )}
        </div>
      )}

      <ol className="draft-rows">
        {rows.map((r, i) => (
          <DraftRow key={r.id} row={r} now={running && i === busy} ended={!running} stepsOpen={!running && !opened} onSteps={() => setOpened(true)} />
        ))}
      </ol>
    </section>
  );
}

function DraftRow({ row, now, ended, stepsOpen, onSteps }: { row: Row; now: boolean; ended: boolean; stepsOpen: boolean; onSteps: () => void }) {
  const { done, state } = row;
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? stepsOpen;
  const hasSteps = done?.steps.some((s) => s.trim());
  const steps = `${row.id}-steps`;
  return (
    <li className="draft-row" data-draft={row.name} data-state={state} aria-current={now ? "step" : undefined}>
      <Paper row={row} />
      <div className="draft-words">
        {/* A link only once every draft is done, so nobody opens one while its figure is still being put on. */}
        <h2 className="draft-title">
          {done && ended ? (
            <Link href={`/exhbts/${done.id}/edit`} className="link">
              {done.title || row.name}
            </Link>
          ) : (
            done?.title || row.name
          )}
        </h2>
        <p className="draft-state">
          {now && <Loader2 aria-hidden size={16} className="motion-safe:animate-spin motion-reduce:hidden" />}
          {done ? DRAFTING.toCheck(done.toCheck) : state === "drafted" ? null : ROW_STATE[state]}
        </p>
        {row.why && <p className="draft-why">{row.why}</p>}
        {done?.notKept.map((f) => (
          <p key={f.name} className="draft-note">
            {TROUBLE.notKept(f.name, f.why)}
          </p>
        ))}
        {/* Pressed for, so that a draft coming in never pushes the rows under it down the page. */}
        {hasSteps && (
          <button
            type="button"
            className="folder-open"
            aria-expanded={open}
            aria-controls={steps}
            aria-label={DRAFTING.stepsOf(row.name)}
            onClick={() => {
              setChosen(!open);
              onSteps();
            }}
          >
            <span>{DRAFTING.yourSteps}</span>
            <ChevronDown aria-hidden size={16} className="folder-chevron" />
          </button>
        )}
      </div>
      {hasSteps && (
        <div id={steps} className="draft-steps" hidden={!open}>
          <Steps id={done!.id} name={row.name} steps={done!.steps} />
        </div>
      )}
    </li>
  );
}

/** The project's own pile, filling in: its title darkens once it is being read, its lines are drawn as it is written, and its picture as its files go on. */
const FILLED: Record<RowState, number> = { waiting: 0, not: 0, failed: 0, reading: 1, writing: 2, reconnecting: 2, files: 3, drafted: 3 };
const Paper = ({ row }: { row: Row }) => (
  <span className="draft-paper" data-filled={FILLED[row.state]} aria-hidden="true">
    <Behind n={row.behind} />
    <span className="pile-sheet draft-top">
      <span className="draft-name">{row.title}</span>
      <span className="draft-line" />
      <span className="draft-line" />
      <span className="draft-line" />
      <span className="draft-graph" />
    </span>
  </span>
);

/** Tap to mark. Each tap is saved at once, one save at a time and the newest last; one that couldn't be saved goes back. */
function Steps({ id, name, steps }: { id: string; name: string; steps: string[] }) {
  const [mine, setMine] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef<number[]>([]);
  const wanted = useRef<number[] | null>(null);
  const saving = useRef(false);

  async function save() {
    if (saving.current) return;
    saving.current = true;
    while (wanted.current) {
      const next = wanted.current;
      wanted.current = null;
      const got = await markSteps(id, steps, next).catch(() => ({ ok: false as const, error: TROUBLE.marks }));
      if (got.ok) saved.current = next;
      else if (!wanted.current) {
        setMine(saved.current);
        setError(got.error);
      }
    }
    saving.current = false;
  }

  return (
    <>
      <StepCards
        steps={steps}
        mine={mine}
        label={DRAFTING.stepsOf(name)}
        onChange={(next) => {
          setMine(next);
          setError(null);
          wanted.current = next;
          void save();
        }}
      />
      {error && (
        <p role="alert" className="draft-why">
          {error}
        </p>
      )}
    </>
  );
}
