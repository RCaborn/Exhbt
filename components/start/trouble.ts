import { troubleOf } from "@/lib/start/build-words";
import type { StartState } from "@/lib/start/state";
import type { PanelProps } from "./Panel";
import type { Stage } from "./stage";

/** What a panel shows and offers while something has gone wrong, or null while nothing has. There is always a way out to their page. */
export function outOf(s: StartState, stage: Stage, online: boolean): Pick<PanelProps, "problem" | "go" | "onNext" | "ways"> | null {
  const t = troubleOf(s, online);
  if (!t) return null;
  const open = { label: "Open my exhbt", onClick: () => stage.leave("/portfolio") };
  const again = () => {
    stage.dispatch({ do: "again" });
    document.getElementById("start-q")?.focus({ preventScroll: true });
  };
  if (!t.again) return { problem: t.say, ...(t.open ? { go: open.label, onNext: open.onClick } : {}) };
  return { problem: t.say, go: "Try again", onNext: again, ways: t.open ? [open] : undefined };
}
