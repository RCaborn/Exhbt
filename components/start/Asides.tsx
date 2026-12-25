"use client";

import { useState } from "react";
import { clearGraph } from "@/lib/start/keep";
import { firstName } from "@/lib/start/state";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";
import { outOf } from "./trouble";

/** The screens over the one they were on. Each is a sentence and a choice, so the sheet is solid. */

export function Welcome({ s, stage }: ScreenProps) {
  const first = firstName(s);
  const again = { label: "Start again", onClick: () => stage.dispatch({ do: "aside", aside: "clear" }) };
  // On a shared computer they can be somebody else's, so they are asked before anything goes on an account.
  if (s.whose) {
    return (
      <Panel glass="solid" q="Are these your answers?" go="Carry on" onNext={() => stage.dispatch({ do: "mine" })} ways={[again]}>
        <p className="start-hint">{s.name.trim() ? `${s.name.trim()} gave them` : "They were given"} in this browser before you signed in. Carry on and they go on your account.</p>
      </Panel>
    );
  }
  return (
    <Panel glass="solid" q={first ? `Welcome back, ${first}` : "Welcome back"} go="Carry on" onNext={() => stage.dispatch({ do: "aside", aside: null })} ways={[again]}>
      <p className="start-hint">Your answers are where you left them.</p>
    </Panel>
  );
}

export function Pause({ stage }: ScreenProps) {
  const home = stage.known.account ? "/portfolio" : "/";
  return (
    <Panel
      glass="solid"
      q="Keep your answers for 7 days?"
      go="Keep them"
      onNext={() => stage.leave(home)}
      ways={[
        { label: "Clear them", onClick: () => void clearGraph().then(() => stage.leave(home, false)) },
        { label: "Carry on", onClick: stage.back },
      ]}
    >
      <p className="start-hint">They stay in this browser only. On a shared computer, clear them.</p>
    </Panel>
  );
}

export function Clear({ s, stage }: ScreenProps) {
  return <Panel glass="solid" q={`Clear ${s.whose ? "these" : "your"} answers and files from this browser?`} go="Keep them" onNext={stage.back} ways={[{ label: "Clear them", onClick: stage.clear }]} />;
}

export function Moved({ stage }: ScreenProps) {
  return (
    <Panel glass="solid" q="You’ve carried on in another tab" go="Use this tab" onNext={stage.takeOver}>
      <p className="start-hint">Your answers are the same in both.</p>
    </Panel>
  );
}

/** Inside another app's own browser, which can't keep a file and can't sign in with Google. */
export function InApp({ stage }: ScreenProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    const link = `${location.origin}/build`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Some of these browsers have no clipboard for a page, but let a selection be copied.
      const t = Object.assign(document.createElement("span"), { textContent: link, className: "start-to-copy" });
      document.body.append(t);
      getSelection()?.selectAllChildren(t);
      const done = document.execCommand("copy");
      t.remove();
      if (!done) return setFailed(true);
    }
    setCopied(true);
    stage.say("Link copied.");
  };
  return (
    <Panel glass="solid" q="Open this in Safari or Chrome" go={copied ? "Copied" : "Copy link"} onNext={() => void copy()} problem={failed ? `This app won’t let us copy it. Type ${location.host}/build into Safari or Chrome.` : null}>
      <p className="start-hint">This app&rsquo;s browser can&rsquo;t keep your file.</p>
    </Panel>
  );
}

/** The answers are being stored, and there is nothing of theirs to show meanwhile. */
export function Saving({ s, stage }: ScreenProps) {
  const trouble = outOf(s, stage, navigator.onLine);
  return <Panel q="Saving your answers" {...(trouble ?? { go: "Saving", busy: true })} />;
}
