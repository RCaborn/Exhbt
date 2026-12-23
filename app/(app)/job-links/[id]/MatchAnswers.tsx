"use client";

import { useOptimistic, useTransition } from "react";
import { MatchList } from "@/components/portfolio-editor/jobs/MatchList";
import type { OwnMatch } from "@/lib/jobs/pick";
import { answerJobMatch } from "../actions";

/** The matches for the student to check, on the link's own page (decision 0049). A tick shows at once and is saved behind it. */
export function MatchAnswers({ id, matches, missing, titles, open, canEdit }: { id: string; matches: OwnMatch[]; missing?: string; titles: Record<string, string>; open: boolean; canEdit: boolean }) {
  const [, start] = useTransition();
  const [shown, answer] = useOptimistic(matches, (now, next: { id: string; yes: boolean }) => now.map((m) => (m.id === next.id ? { ...m, on: next.yes } : m)));
  return (
    <MatchList
      matches={shown}
      missing={missing}
      titleOf={(exhbt) => titles[exhbt] ?? ""}
      open={open}
      onAnswer={
        canEdit
          ? (m, yes) =>
              start(async () => {
                answer({ id: m.id, yes });
                await answerJobMatch(id, m.id, yes);
              })
          : undefined
      }
    />
  );
}
