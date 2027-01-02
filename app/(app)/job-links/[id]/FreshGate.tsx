"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@/components/ui/Button";
import { behind, editorMounted, FRESH_MS, isBehind, MARGIN_STEP_MS, marginLeft, settledSaves } from "@/components/portfolio-editor/pending";

/*
 * The sections of a job link's settings page, shown once they hold the newest copy of the link (decision 0031, "Saved
 * as the portfolio is"). The one-page editor's Link settings comes here, and a change the editor still has for the
 * link (made within useBuilder's 0.6s, or behind a save on its way) is sent only as the editor is taken off the page:
 * after this page has been drawn with the link as it was before that change. Its forms would show the older picks and
 * intro, and Save intro would store the older intro over the editor's.
 *
 * So the sections wait, as the portfolio's own gate does (PortfolioGate.tsx, useFresh): when the editor is still on the
 * page as this is first drawn (it is leaving), or the page's data may be older than a save this document has made
 * (pending.ts, isBehind). Once no save is on its way the page is asked for again, past the servers' clocks' margin,
 * and shown. Drawn any other way (in a new tab, from the step builder, after its own forms' redirects) there is nothing
 * to wait for, and it shows at once: at "steps", where no editor is ever on the page, the page is as it was.
 *
 * The sections are not drawn at all while it waits: drawn and held inert, they would mount IntroForm, which keeps the
 * first intro it is given. It imports nothing of the editor's but pending.ts, which is in the gate's own chunk.
 *
 * For the browser tests: `data-fresh-gate` says what it shows ("waiting", "failed", "shown"), and `data-gate-start`
 * why it started as it did: "editor" (the editor was still on the page), "behind" (a save on its way, or data loaded
 * before the newest save), or "fresh" (shown at once).
 */

type Start = "editor" | "behind" | "fresh";

export function FreshGate({ owner, loadedAt, children }: { owner: string; loadedAt: string; children: ReactNode }) {
  const router = useRouter();
  // Read as the page is first drawn: an editor that is leaving is still on the page then, and has not yet sent its change.
  const [start] = useState<Start>(() => (editorMounted() ? "editor" : isBehind(owner, loadedAt) ? "behind" : "fresh"));
  const [fresh, setFresh] = useState(start === "fresh");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (fresh) return;
    let live = true;
    const timer = setTimeout(() => live && setFailed(true), FRESH_MS);
    let later: ReturnType<typeof setTimeout> | undefined;
    // settledSaves first gives a leaving editor its moment to send what it still has, then waits for every save on its way.
    void settledSaves().then(() => {
      if (!live) return;
      const why = behind(owner, loadedAt);
      if (why === "fresh") return setFresh(true);
      // Loaded before the newest save landed, or just after it within the clocks' margin: asked for again, past the margin
      // and never sooner than MARGIN_STEP_MS. The new data comes with a later loadedAt, and this runs again.
      const wait = why === "margin" ? Math.max(marginLeft(), MARGIN_STEP_MS) : 0;
      if (wait > 0) later = setTimeout(() => live && router.refresh(), wait);
      else router.refresh();
    });
    return () => {
      // Gone (Back, another link) or new data: nothing more is asked for from here, so no other page is refreshed by it.
      live = false;
      clearTimeout(timer);
      clearTimeout(later);
    };
  }, [fresh, owner, loadedAt, router, attempt]);

  const shows = fresh ? "shown" : failed ? "failed" : "waiting";
  return (
    <div data-fresh-gate={shows} data-gate-start={start}>
      {fresh ? (
        children
      ) : failed ? (
        <div className="mt-6" data-stale-data>
          <Banner
            status="warning"
            role="alert"
            title="We could not fetch the newest copy of this link"
            description="Check your connection, then try again. Nothing you saved is lost."
            endContent={
              <Button
                size="sm"
                onClick={() => {
                  // The button goes with its banner, and the focus would go with the button.
                  document.getElementById("main")?.focus({ preventScroll: true });
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Try again
              </Button>
            }
          />
        </div>
      ) : (
        <p role="status" className="mt-6 text-graphite">
          Getting the newest copy of this link…
        </p>
      )}
    </div>
  );
}
