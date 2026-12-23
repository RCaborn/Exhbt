"use client";

import { startTransition, useCallback, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { PLACES } from "@/lib/start/places";
import { finishYears, LEVELS, STUDY_CHARS, studyLine, type LevelId, type Study } from "@/lib/start/study-line";
import { SUBJECTS } from "@/lib/start/subjects";
import { Choices } from "./Choices";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";
import { SuggestBox, TextBox } from "./TextBox";

const FINISHED = "finished";

export function Studying({ s, look, stage }: ScreenProps) {
  const { study } = s;
  // Where they study and when they finish come once there is a subject, so the question starts as one line to type.
  const [more, setMore] = useState(() => !!(study.subject.trim() || study.place || study.year || study.finished));
  const years = useMemo(() => [...finishYears(new Date()).map((y) => ({ id: y, label: y })), { id: FINISHED, label: "Finished" }], []);
  const set = useCallback((p: Partial<Study>, from?: Element | null) => void stage.dispatch({ do: "study", study: p }, from), [stage]);
  const level = useCallback((id: string, from: Element | null) => set({ level: id as LevelId }, from), [set]);
  const year = useCallback(
    (id: string, from: Element | null) => {
      flushSync(() => set({ finished: id === FINISHED, year: id === FINISHED ? "" : id }, from));
      // On a small phone the group can be half under the edge: all of it comes into view, so they can see what they chose.
      from?.closest(".start-years")?.scrollIntoView({ block: "nearest" });
      if (id === FINISHED) document.getElementById("start-year")?.focus();
    },
    [set],
  );
  const subject = (v: string) => {
    set({ subject: v });
    // Not while a phone's keyboard is up: there is no room, and the line being typed in would move. In a transition, so
    // the next letter doesn't wait for it.
    if (!more && v.trim().length > 2) stage.later("more", () => !stage.typing() && startTransition(() => setMore(true)));
  };

  const next = () => {
    const at = document.activeElement as HTMLElement | null;
    const typing = stage.typing();
    if (study.subject.trim() && (!more || (typing && at?.id === "start-subject"))) {
      flushSync(() => setMore(true));
      if (typing) at?.blur();
      else document.getElementById("start-place")?.focus({ preventScroll: true });
      return;
    }
    stage.next(`Studies added: ${studyLine(study)}.`);
  };
  const wrong = look.problem?.field;
  return (
    <Panel q="What are you studying?" go="Continue" onNext={next} problem={look.problem?.say} ways={[{ label: "I’m not studying", onClick: () => stage.dispatch({ do: "not-studying" }) }]}>
      <p className="start-hint">Or what you studied, if you&rsquo;ve finished.</p>
      <div className="start-stack">
        <Choices label="Level" name="level" options={LEVELS} value={study.level ?? ""} onChoose={level} className="start-levels" />
        <SuggestBox field="subject" label={study.level === "other" ? "What you’re doing" : "Subject"} list={SUBJECTS} stage={stage} value={study.subject} onType={subject} onTake={(v, from) => (set({ subject: v }, from), setMore(true))} onBlur={() => study.subject.trim() && !stage.typing() && setMore(true)} wrong={wrong === "subject"} maxLength={STUDY_CHARS} enterKeyHint="next" autoCapitalize="words" />
      </div>
      {more && (
        <div className="start-stack start-more">
          <SuggestBox field="place" label={study.level === "apprentice" ? "Employer or training provider (optional)" : "University or college (optional)"} list={PLACES} stage={stage} value={study.place} onType={(place) => set({ place })} onTake={(place, from) => set({ place }, from)} wrong={wrong === "place"} maxLength={STUDY_CHARS} enterKeyHint="done" autoCapitalize="words" />
          <p className="start-lab" aria-hidden>
            Finishing in
          </p>
          <Choices label="Finishing in" name="year" options={years} value={study.finished ? FINISHED : study.year} onChoose={year} className="start-years" />
          {study.finished && <TextBox field="year" label="Year you finished" value={study.year} onType={(v) => set({ year: v.replace(/\D/g, "") })} wrong={wrong === "year"} inputMode="numeric" maxLength={4} enterKeyHint="done" autoComplete="off" />}
        </div>
      )}
    </Panel>
  );
}
