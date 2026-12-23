import type { ReactNode } from "react";

/**
 * A flowchart's steps as cards to tap, for group work: a tapped one is "Mine" (decision 0048). The drafting page and the
 * editor's sheet both draw it. A group of plain buttons, because no Astryx part holds several lines of text in a card
 * that can be pressed.
 *
 * `steps` is the steps by name, `mine` the places of the marked ones, and `onChange` gives the whole new list. `label`
 * names the group, as in "Your steps in Small planets". A step with no words yet is left out, and its place is kept.
 *
 * The last card is ink, as the flowchart's last box is, until it is marked. The line "Mine" stands on is kept free on
 * every card, and so is the room its words take in semibold, so a tap moves nothing. The cards fit as many to a line as their space holds, and two on a phone.
 */
export function StepCards({ steps, mine, onChange, label }: { steps: string[]; mine: number[]; onChange(mine: number[]): void; label: string }): ReactNode {
  return (
    <div role="group" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(9rem, 45%), 1fr))" }}>
      {steps.map((step, i) => {
        if (!step.trim()) return null;
        const on = mine.includes(i);
        const look = on ? "border-mint bg-mint text-ink forced-colors:border-[Highlight]" : i === steps.length - 1 ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink hover:border-field";
        return (
          <button
            key={`${i}-${step}`}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? mine.filter((m) => m !== i) : [...mine, i].sort((a, b) => a - b))}
            className={`flex min-h-24 cursor-pointer flex-col justify-between gap-2 rounded-[10px] border-2 p-3 text-left text-[0.9375rem] leading-snug break-words ${look}`}
          >
            {/* The unseen copy is always semibold, so the words keep the lines they need once marked. */}
            <span
              data-step={step}
              className={`grid w-full min-w-0 before:invisible before:col-start-1 before:row-start-1 before:min-w-0 before:font-semibold before:content-[attr(data-step)] ${on ? "font-semibold" : ""}`}
            >
              <span className="col-start-1 row-start-1 min-w-0">{step}</span>
            </span>
            <span className="block min-h-5 text-sm font-semibold">{on ? "Mine" : null}</span>
          </button>
        );
      })}
    </div>
  );
}
