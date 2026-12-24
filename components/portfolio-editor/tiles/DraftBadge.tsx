import "../css/draft-badge.css";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { Left } from "@/lib/exhbt/numbers";
import { W } from "../sections/words";

/*
 * An AI draft on the owner's page until nothing is left to check (decision 0048). DraftBadge goes round a card and knows
 * nothing about what is in it: a dashed line, and at the top right corner an ink circle with how many numbers wait, or a
 * tick once nothing does. The circle is hidden from a screen reader, because the link under the card says the same in
 * words. Where there is no such link (Free's tiles, the band) a chip says it: LeftChip. Rows take neither line nor circle.
 *
 * Only the owner's page ever draws any of it (`data-owner`): a visitor's is made from the published copies.
 * No hooks and no "use client", as OwnerView.tsx.
 */

export type DraftState = "numbers" | "read" | "done";
export const draftState = (l: Left): DraftState => (l.numbers > 0 ? "numbers" : l.read || l.we ? "read" : "done");

/** The link to the project's editor, saying what is left to do there. */
export const draftLink = (l: Left): string => ({ numbers: W.checkNumbers(l.numbers), read: W.readThrough, done: W.finish })[draftState(l)];

/** More than the circle holds is said as this many and a plus. */
const MOST = 99;

export function DraftBadge({ left, className = "", children }: { left: Left; className?: string; children: ReactNode }): ReactNode {
  const state = draftState(left);
  return (
    <div className={`pe-draft ${className}`} data-owner="draft" data-draft={state} data-dashed={state === "done" ? undefined : ""}>
      {children}
      <span className="pe-chip" data-pe-chip="draft">
        {W.draft}
      </span>
      {state === "numbers" && (
        <span aria-hidden className="pe-count" data-draft-count>
          {left.numbers > MOST ? `${MOST}+` : left.numbers}
        </span>
      )}
      {state === "done" && <DraftTick className="pe-count" />}
    </div>
  );
}

export function DraftTick({ className }: { className: string }): ReactNode {
  return (
    <span className={`pe-draft-tick ${className}`} data-draft-tick>
      <Check aria-hidden size={14} strokeWidth={3} />
      <span className="sr-only">{W.nothingLeft}</span>
    </span>
  );
}
