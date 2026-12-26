"use client";

import "../../css/redraw-sheet.css";
import { lazy, Suspense, useRef, useState, type ReactNode } from "react";
import { again } from "../../again";
import { useEnv, useUiState } from "../../context";
import { Sheet } from "../../ui/Sheet";
import { REDRAW_WORDS as WORDS } from "@/lib/graph-redraw";

/*
 * "Is this your graph?" (decision 0058), one of the editor's own sheets: a native dialog with the focus kept inside it,
 * Escape and the way back to what opened it (ui/Sheet.tsx). It stands in the middle on a wide screen, since it holds two
 * graphs side by side, and fills a narrow one as every sheet does. Everything in it, the readers included, is fetched on the
 * press: the editor carries this file and its few lines of style, and no more.
 */
const Redraw = lazy(() => again(() => import("./Redraw")).catch(() => ({ default: () => <p>This couldn&apos;t be fetched. Close it and try again.</p> })));

export function RedrawSheet(): ReactNode {
  const redraw = useEnv().redraw;
  const sectionId = useUiState((s) => (s.sheet?.name === "redraw" ? s.sheet.sectionId : undefined));
  const [title, setTitle] = useState<string>(WORDS.title);
  const last = useRef(sectionId);
  if (sectionId) last.current = sectionId;
  // Only for a person who gets the new graphs: for everybody else nothing of the sheet is on the page, not even shut.
  if (!redraw) return null;
  return (
    // After a yes the press that opened it is gone with the picture: the focus goes to the way back on the graph that took its
    // place. Otherwise it goes to the press itself, which Safari never focused when it was pressed.
    <Sheet name="redraw" title={title} returnTo={() => document.querySelector<HTMLElement>(`[data-section-id="${last.current}"] :is([data-testid="redraw-back"], [data-testid="redraw-press"])`)}>
      {sectionId && (
        <Suspense fallback={<p role="status">{WORDS.reading}</p>}>
          <Redraw key={sectionId} sectionId={sectionId} onTitle={setTitle} />
        </Suspense>
      )}
    </Sheet>
  );
}
