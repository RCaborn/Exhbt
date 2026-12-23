"use client";

import { useCallback } from "react";
import { AIM_MAX_CHARS } from "@/lib/aim";
import { HEADINGS, type HeadingId } from "@/lib/start/headings";
import { Choices } from "./Choices";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";
import { TextBox } from "./TextBox";

export function Heading({ s, look, stage }: ScreenProps) {
  const choose = useCallback(
    (id: string, from: Element | null) => {
      const typed = !!stage.get().job.trim();
      stage.dispatch({ do: "heading", heading: id as HeadingId }, from);
      if (typed) stage.say("Your typed job was cleared.");
    },
    [stage],
  );
  return (
    <Panel q="Where are you heading?" go="Continue" onNext={() => stage.next("Noted. Only you can see this.")} problem={look.problem?.say}>
      <p className="start-hint">Pick the closest. Only you see it.</p>
      <div className="start-stack">
        <Choices label="Where are you heading?" name="heading" options={HEADINGS} value={s.job.trim() ? "" : (s.heading ?? "")} onChoose={choose} moveOnly={!!s.job.trim()} />
        <TextBox field="job" label="Or type the job you want" value={s.job} onType={(job) => stage.dispatch({ do: "job", job })} maxLength={AIM_MAX_CHARS} enterKeyHint="next" autoCapitalize="none" autoComplete="off" />
      </div>
    </Panel>
  );
}
