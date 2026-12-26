"use client";

import { useRef, type ReactNode } from "react";
import { Undo2, WandSparkles } from "lucide-react";
import { REDRAW_WORDS, canRedraw, hasMine, mineAgain, roadOf } from "@/lib/graph-redraw";
import { useEnv, useRuntime } from "../../context";
import { labelOf } from "../../labels";
import { useDoc, useStoreInternal } from "../../store";
import { useFlatUnderBar } from "../../under";

/*
 * The two presses of "Is this your graph?" on the page itself (decision 0058), each a chip drawn over its part, so
 * neither takes room. "Draw it in our style" stands on a picture that is a graph from the person's report, only for a
 * person who gets the new graphs. "Use my picture again" stands on the graph that took its place, for as long as it
 * keeps the picture.
 */

/** On the picture's bottom edge: opens the sheet. Until a picture that isn't a page of a stored PDF can be read too, only a graph drawn in a PDF offers it. */
export function DrawPress({ sectionId }: { sectionId: string }): ReactNode {
  const env = useEnv(), { uiApi } = useRuntime();
  const chip = useRef<HTMLButtonElement>(null);
  useFlatUnderBar(chip);
  const offered = useDoc((d) => {
    const s = d.sections.find((x) => x.id === sectionId);
    return canRedraw(d, s) && roadOf(s.picked) === "pdf";
  });
  const label = useDoc((d) => labelOf(d, sectionId));
  if (!env.redraw || !offered) return null;
  return (
    <button ref={chip} type="button" className="xe-fig-chip xe-fig-corner glass-clear glass-look glass-many" data-edit-only data-testid="redraw-press" aria-label={`${REDRAW_WORDS.press}: ${label}`} onClick={() => uiApi.open("redraw", sectionId)}>
      <WandSparkles aria-hidden size={13} strokeWidth={2.25} />
      {REDRAW_WORDS.press}
    </button>
  );
}

/** On the redrawn graph's bottom edge, at its start: puts the student's own picture back, as one undo entry. */
export function MineBack({ sectionId }: { sectionId: string }): ReactNode {
  const store = useStoreInternal(), { uiApi } = useRuntime();
  const chip = useRef<HTMLButtonElement>(null);
  useFlatUnderBar(chip);
  const kept = useDoc((d) => hasMine(d.sections.find((x) => x.id === sectionId)));
  const index = useDoc((d) => d.sections.findIndex((x) => x.id === sectionId));
  const label = useDoc((d) => labelOf(d, sectionId));
  if (!kept) return null;
  return (
    <button
      ref={chip}
      type="button"
      className="xe-fig-chip xe-fig-corner xe-redraw-back glass-clear glass-look glass-many"
      data-testid="redraw-back"
      // Where publishing is held because the kept picture was never ticked as theirs to share, the way there is this press.
      data-path={`sections.${index}.mine.picked.shareOk`}
      aria-label={`${REDRAW_WORDS.back}: ${label}`}
      onClick={(e) => {
        // The graph under it opens its own sheet on a press.
        e.stopPropagation();
        const next = mineAgain(store.get(), sectionId);
        if (!next) return;
        store.patchDoc(() => next, "use your own picture again");
        uiApi.say(REDRAW_WORDS.backSaid);
      }}
    >
      <Undo2 aria-hidden size={13} strokeWidth={2.25} />
      {REDRAW_WORDS.back}
    </button>
  );
}
