"use client";

import type { ReactNode } from "react";
import { StepCards } from "@/components/exhbt/StepCards";
import { withMarks } from "@/lib/exhbt/marks";
import { useDoc, useStore } from "../store";
import { Sheet } from "../ui/Sheet";

/*
 * "Mark your steps" (decision 0048), from the flowchart's tools: the cards the drafting page shows, for the project as it is
 * now. Each tap is one undo entry. The rules, and what a mark asks the person to check, are lib/exhbt/marks.ts's.
 */
export function StepsSheet(): ReactNode {
  return (
    <Sheet name="steps" title="Tap the steps you did">
      <Steps />
    </Sheet>
  );
}

function Steps() {
  const store = useStore();
  const flow = useDoc((d) => d.flow);
  return (
    <StepCards
      label="Your steps"
      steps={flow.map((s) => s.step)}
      mine={flow.flatMap((s, i) => (s.mine ? [i] : []))}
      onChange={(mine) => store.patchDoc((d) => withMarks(d, mine), "mark a step")}
    />
  );
}
