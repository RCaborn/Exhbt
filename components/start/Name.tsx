"use client";

import { PROFILE_LIMITS } from "@/lib/portfolio-profile";
import { Panel } from "./Panel";
import { OFFLINE, type ScreenProps } from "./stage";
import { TextBox } from "./TextBox";

export function Name({ screen, s, look, stage }: ScreenProps) {
  // They were quicker than the rest of the start (./late.ts), and it takes them on as it comes.
  const waits = screen !== "name";
  return (
    <Panel q="What’s your name?" go="Continue" busy={waits} onNext={() => stage.next("Your name is on your page.")} problem={look.problem?.say ?? (waits && !navigator.onLine ? OFFLINE : null)}>
      <p id="start-hint" className="start-hint">
        Five questions, then a free account, and you have an exhbt, a portfolio page built from your own work.
      </p>
      <noscript>
        <p className="start-hint">This page needs JavaScript. Turn it on in your browser, then open the page again.</p>
      </noscript>
      <div className="start-stack">
        <TextBox field="name" big label="What’s your name?" value={s.name} onType={(name) => stage.dispatch({ do: "name", name })} wrong={look.problem?.field === "name"} aria-describedby="start-hint" autoComplete="name" autoCapitalize="words" enterKeyHint="next" hasSpellCheck={false} maxLength={PROFILE_LIMITS.nameChars} />
      </div>
      <p className="start-small start-after">A first name is enough.</p>
    </Panel>
  );
}
