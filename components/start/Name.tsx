"use client";

import { PROFILE_LIMITS } from "@/lib/portfolio-profile";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";
import { TextBox } from "./TextBox";

export function Name({ s, look, stage }: ScreenProps) {
  return (
    <Panel q="What's your name?" go="Continue" onNext={() => stage.next("Your name is on your page.")} problem={look.problem?.say}>
      <p id="start-hint" className="start-hint">
        Five questions, then a free account, and you have an exhbt, a portfolio page built from your own work.
      </p>
      <div className="start-stack">
        <TextBox field="name" big label="What's your name?" value={s.name} onType={(name) => stage.dispatch({ do: "name", name })} wrong={look.problem?.field === "name"} aria-describedby="start-hint" autoComplete="name" autoCapitalize="words" enterKeyHint="next" hasSpellCheck={false} maxLength={PROFILE_LIMITS.nameChars} />
      </div>
      <p className="start-small start-after">A first name is enough.</p>
    </Panel>
  );
}
