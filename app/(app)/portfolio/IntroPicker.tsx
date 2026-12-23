"use client";

import "@/components/portfolio-editor/css/intro.css";
import { useLayoutEffect, useRef, useState, type FocusEvent, type FormEvent, type ReactNode } from "react";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Button } from "@/components/ui/Button";
import { AIM_LABEL, AimSchema, aimNow, aimProblem, type AimLoaded } from "@/lib/aim";
import type { ProfileDraft } from "@/lib/portfolio-profile";
import { suggestIntroAction } from "./actions";
import type { IntroSuggestion } from "./suggest-intro";

/*
 * Suggest an intro (decision 0042): up to three short lines to pick from, framed for the job or industry the person
 * wants. The one-page editor shows it in a popover (components/portfolio-editor/tools/PartTools.tsx), the step
 * builder under the intro's field (StepYou.tsx). Nothing is saved until the person presses a line.
 *
 * `useIntroPicker` keeps the lines and asks for them; `IntroPicker` draws them. `AimForm` is the one field that asks
 * for the job or industry, also in the first-run strip's sheet (components/portfolio-editor/sheets/AimSheet.tsx).
 */

/** The words, in one place. */
export const AIM = {
  label: AIM_LABEL,
  help: "Only you see this. We use it to choose what your intro lines lead with.",
  placeholder: "Museum archivist, or renewable energy",
  empty: "Type the job or industry you want.",
  save: "Save",
};
export const INTRO = {
  button: "Suggest an intro",
  lines: "Lines to choose from",
  write: "Write my lines",
  change: "Change",
  changeName: "Change the job or industry",
  back: "Cancel",
  more: "Write more",
  again: "Try again",
  writing: "Writing three lines…",
  same: "You’ve seen all of these. For different lines, change the job or write up another project.",
  unreachable: "We couldn't reach the server. Check your connection and try again.",
};
const COUNT = ["", "One line", "Two lines", "Three lines"];
const ready = (n: number) => `${COUNT[n] ?? `${n} lines`}, written only from what you’ve told us. Press ${n === 1 ? "it" : "one"} to use it.`;

/** The rows drawn while the lines are written, so nothing moves when they arrive. None when no lines are coming. */
const ROWS = 3;

type Lines = { aim: string; intros: string[]; note: string };
type Problem = { text: string; stop: boolean };

export type IntroPickerState = {
  view: "ask" | "lines";
  /** What the lines are for, or "" when nothing says. */
  aim: string;
  lines: string[] | null;
  busy: boolean;
  /** What stands over the lines, and is read out as it changes. */
  note: string;
  problem: Problem | null;
  /** The picker is opening: the lines from before, or on their way, if they are for the same job, else three new ones, else the field. */
  start(): void;
  more(): void;
  change(): void;
  back: (() => void) | null;
  submit(aim: string): void;
};

/**
 * The lines and what is being asked for. `told` is the job or industry as it stands on screen, `loaded` what the
 * loader knew, and `save` keeps a new one with the portfolio.
 */
export function useIntroPicker({ profile, told, loaded, save }: { profile: ProfileDraft; told: string; loaded: AimLoaded; save(aim: string): void }): IntroPickerState {
  const known = aimNow(loaded, { told, lookingFor: profile.lookingFor })?.aim ?? "";
  /** Null until the picker first opens. */
  const [view, setView] = useState<"ask" | "lines" | null>(null);
  const [lines, setLines] = useState<Lines | null>(null);
  /** The job of the request on its way, or null. */
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  /** Only the newest request's answer counts. */
  const turn = useRef(0);

  async function ask(aim: string, shown: string) {
    const mine = ++turn.current;
    const before = lines?.aim === shown ? lines.intros : [];
    setView("lines");
    setProblem(null);
    setAsking(shown);
    const r: IntroSuggestion = await suggestIntroAction(profile, aim).catch(() => ({ ok: false as const, error: INTRO.unreachable }));
    if (mine !== turn.current) return;
    setAsking(null);
    if (r.ok) return setLines({ aim: r.aim, intros: r.intros, note: r.intros.every((l) => before.includes(l)) ? INTRO.same : ready(r.intros.length) });
    // Lines written for another job would be under the wrong name.
    if (before.length === 0) setLines(null);
    setProblem({ text: r.error, stop: r.stop === true });
    if (r.needAim) setView("ask");
  }

  const busy = asking !== null;
  return {
    view: view ?? (known ? "lines" : "ask"),
    aim: asking ?? lines?.aim ?? known,
    lines: lines?.intros ?? null,
    busy,
    note: busy ? INTRO.writing : (problem?.text ?? lines?.note ?? ""),
    problem: busy ? null : problem,
    start() {
      if (busy && (asking === known || !known)) return setView("lines");
      // One on its way for a job since changed no longer counts.
      if (busy) {
        turn.current++;
        setAsking(null);
      }
      // With nothing known on screen, the server may still have found their roadmap's job.
      if (lines && (lines.aim === known || !known)) {
        setProblem(null);
        return setView("lines");
      }
      if (known) return void ask(told, known);
      setLines(null);
      setProblem(null);
      setView("ask");
    },
    more: () => void (busy || ask(told, lines?.aim ?? known)),
    change() {
      setProblem(null);
      setView("ask");
    },
    back: lines || busy ? () => setView("lines") : null,
    submit(aim) {
      if (aim === known && (lines?.aim === known || asking === known)) {
        setProblem(null);
        return setView("lines");
      }
      // The job already known, from their roadmap or their page, is not something they told us here.
      if (aim !== known) save(aim);
      void ask(aim === known ? told : aim, aim);
    },
  };
}

/** The field that asks for the job or industry, with its button. Enter presses it. */
export function AimForm({
  value,
  canClear = false,
  action,
  problem,
  onSubmit,
  onCancel,
  autoFocus,
}: {
  value: string;
  /** Whether an empty field can be sent: it takes out what they told us before. */
  canClear?: boolean;
  action: string;
  /** What the server said of the last try. */
  problem?: string;
  onSubmit(aim: string): void;
  onCancel?: (() => void) | null;
  autoFocus?: boolean;
}): ReactNode {
  const [typed, setTyped] = useState(value);
  const [refused, setRefused] = useState<string | null>(null);
  // Typing takes the last try's problem away (refused is then "").
  const said = refused ?? problem;
  function submit(e: FormEvent) {
    e.preventDefault();
    const why = aimProblem(typed);
    if (why) return setRefused(why);
    const aim = AimSchema.parse(typed);
    if (!aim && !canClear) return setRefused(AIM.empty);
    onSubmit(aim);
  }
  return (
    <form className="pe-aim" noValidate onSubmit={submit} data-aim-form>
      <TextInput
        label={AIM.label}
        description={AIM.help}
        placeholder={AIM.placeholder}
        autoComplete="off"
        value={typed}
        onChange={(v) => {
          setTyped(v);
          setRefused("");
        }}
        status={said ? { type: "error", message: said } : undefined}
        statusVariant="detached"
        hasAutoFocus={autoFocus}
        width="100%"
      />
      <div className="pe-aim-foot">
        <Button type="submit">{action}</Button>
        {onCancel && <Button onClick={onCancel}>{INTRO.back}</Button>}
      </div>
    </form>
  );
}

/** The panel: the field, or what the lines are for, the lines and a way to get more. `onPick` is given the line pressed. */
export function IntroPicker({ picker, canClear, onPick }: { picker: IntroPickerState; canClear: boolean; onPick(line: string): void }): ReactNode {
  const panel = useRef<HTMLDivElement>(null);
  /** Whether the focus was in here at the last event. React says nothing when what has the focus is taken away. */
  const inside = useRef(false);
  const { view, aim, lines, busy, note, problem } = picker;

  // What had the focus has gone (the field once it is sent, Change once it is pressed): it goes to the field, or to Change.
  useLayoutEffect(() => {
    const a = document.activeElement;
    if (!inside.current || (a && a !== document.body)) return;
    panel.current?.querySelector<HTMLElement>(view === "ask" ? "[data-aim-form] input" : "[data-aim-change] button")?.focus({ preventScroll: true });
  });

  const rows = busy ? [] : (lines ?? []);
  /** No lines, and none coming (the day's limit, too little to go on): only what is said, and Change. */
  const over = Boolean(problem?.stop) && rows.length === 0;
  return (
    <div
      ref={panel}
      className="pe-intro"
      data-intro-panel={view}
      onFocus={() => (inside.current = true)}
      onBlur={(e: FocusEvent) => (inside.current = e.currentTarget.contains(e.relatedTarget as Node | null))}
    >
      {view === "ask" ? (
        <AimForm value={aim} canClear={canClear} action={INTRO.write} problem={problem?.text} onSubmit={picker.submit} onCancel={picker.back} />
      ) : (
        <div className="pe-intro-for">
          <Text type="body" className="pe-intro-aim">
            {aim && (
              <>
                For: <strong data-intro-aim>{aim}</strong>
              </>
            )}
          </Text>
          <span data-aim-change>
            {/* Safari gives a pressed button no focus, so it takes it: once it has gone, the field is given it (above). */}
            <Button
              size="sm"
              label={INTRO.changeName}
              onClick={(e) => {
                (e.currentTarget as HTMLElement).focus({ preventScroll: true });
                picker.change();
              }}
            >
              {INTRO.change}
            </Button>
          </span>
        </div>
      )}
      {/* There in both views, empty while the field is asked: a screen reader reads out a status that changes, not always one that arrives with its words. */}
      <p role="status" className="pe-intro-note" data-intro-note data-error={view === "lines" && problem ? "" : undefined}>
        {view === "lines" ? note : ""}
      </p>
      {view === "lines" && !over && (
        <>
          <ul role="list" className="pe-intro-lines" aria-label={INTRO.lines} aria-busy={busy || undefined}>
            {rows.map((line) => (
              <li key={line}>
                <Button className="pe-intro-line" label={line} onClick={() => onPick(line)}>
                  <span className="pe-intro-words">{line}</span>
                </Button>
              </li>
            ))}
            {/* The room three lines take: drawn as empty rows until there are any, and kept when fewer come. */}
            {Array.from({ length: Math.max(0, ROWS - rows.length) }, (_, i) => (
              <li key={`room-${i}`} aria-hidden className="pe-intro-room" data-empty={rows.length === 0 ? "" : undefined} />
            ))}
          </ul>
          <div className="pe-intro-foot">
            {!problem?.stop && (
              <Button size="sm" loading={busy} onClick={picker.more}>
                {lines || busy ? INTRO.more : INTRO.again}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
