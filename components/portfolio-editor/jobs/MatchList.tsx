"use client";

import "../css/matches.css";
import { useState, type ReactNode } from "react";
import { ChevronDown, Eye } from "lucide-react";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import type { OwnMatch } from "@/lib/jobs/pick";
import { J } from "./words";

/*
 * What only the student sees of a job's page (decision 0049): how many of the advert's phrases their projects answer, one
 * thing no project shows, and behind that line every match with a box to tick or clear. Their answer wins over what code
 * printed. It stands over Copy link, in the editor (JobCanvas.tsx) and on the link's own page (job-links/[id]), so nobody
 * sends a link without passing it. No visitor's page has any of this.
 */
export function MatchList({
  matches,
  missing,
  titleOf,
  open = false,
  onAnswer,
}: {
  matches: readonly OwnMatch[];
  missing?: string;
  titleOf: (id: string) => string;
  /** Open when it is first drawn: on a link that isn't on yet. */
  open?: boolean;
  /** Without it the boxes can only be read: a plan without job links. */
  onAnswer?: (match: OwnMatch, yes: boolean) => void;
}): ReactNode {
  // Only where it starts: turning the link on never closes it under a finger.
  const [first] = useState(open);
  const line = (
    <>
      <Eye aria-hidden size={18} strokeWidth={2} />
      <span>{J.matches(matches.length, missing)}</span>
    </>
  );
  if (matches.length === 0) {
    return (
      <p className="pe-matches pe-matches-line" data-matches="none">
        {line}
      </p>
    );
  }
  return (
    <details className="pe-matches" data-matches="list" open={first}>
      <summary className="pe-matches-line">
        {line}
        <ChevronDown aria-hidden size={18} strokeWidth={2} className="pe-matches-chevron" />
      </summary>
      <fieldset>
        <legend>{J.tick}</legend>
        <div className="pe-matches-rows" data-count={matches.length}>
          {matches.map((m) => (
            <CheckboxInput key={m.id} label={m.asks} description={m.by ?? J.aSkill(titleOf(m.id))} value={m.on} isDisabled={!onAnswer} onChange={(yes) => onAnswer?.(m, yes)} data-match={m.id} />
          ))}
        </div>
      </fieldset>
    </details>
  );
}
