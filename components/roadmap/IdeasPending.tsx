"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { CONTACT_EMAIL, contactMailto } from "@/lib/business";
import type { IdeasStatus } from "@/lib/roadmap/ideas";

type Phase = "working" | "failed" | "timeout" | "limit";

/** How long to wait for the ideas before saying so and offering another go. */
const GIVE_UP_MS = 90_000;
const POLL_MS = 2_000;

/**
 * What the run does, in order. A plain list: no step is ticked or marked as the current one, and no clock moves it on
 * (docs/decisions/0039). The server says only where the run stands (idle, pending, ready, failed or limit), never which
 * step it is on, and the ideas come from one AI call, so a tick on any step would be a guess.
 */
const STEPS = ["Reading your roadmap", "Matching projects to your gaps", "Writing your three ideas"];

/** The box's heading and hint, which the hidden region in the roadmap's card also says as each run begins. */
const TITLE = "Writing your project ideas";
const HINT = "This usually takes under a minute. You can stay on this page; it updates by itself.";
/** What the region says as the ideas come onto the page in this box's place. */
const ARRIVED = "Your project ideas are ready.";

/**
 * The Projects page while the ideas aren't there yet (docs/decisions/0019): a progress state with
 * the shape of the cards to come, never an empty page. It makes sure the ideas have been started
 * (idempotent), asks every couple of seconds, and refreshes into the ideas the moment they exist.
 * A failure or a long wait gets a plain message and "Try again".
 */
export function IdeasPending({
  id,
  initial,
  region,
  heading,
}: {
  id: string;
  initial: Exclude<IdeasStatus, "ready">;
  /** The id of the hidden region in the roadmap's card that the wait speaks through (RoadmapViews.tsx). */
  region: string;
  /** The id of the page's heading, which takes the focus at Try again: unlike the button, it's still there when the ideas come. */
  heading: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(initial === "failed" ? "failed" : initial === "limit" ? "limit" : "working");
  const [attempt, setAttempt] = useState(0);
  const [arrived, setArrived] = useState(false);
  // The region's element, found as the effect below starts a run: none on the server or in the first draw here, so the two match.
  const [host, setHost] = useState<HTMLElement | null>(null);
  const ran = useRef<string | null>(null);

  useEffect(() => {
    if (phase !== "working") return;
    const key = `${attempt}`;
    if (ran.current === key) return; // React strict-mode double run
    ran.current = key;
    // Two frames on, so the words are always a change to a region already drawn: after Back or Forward the card, the region
    // and this box all arrive at once, and a region that arrives holding its words may not be read out.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setHost(document.getElementById(region)));
    });

    let stopped = false;
    const url = `/api/roadmap/${id}/ideas`;
    const settle = (status: string | undefined): boolean => {
      if (stopped) return true;
      if (status === "ready") {
        stopped = true;
        setArrived(true);
        router.refresh();
        return true;
      }
      if (status === "failed") setPhase("failed");
      else if (status === "limit") setPhase("limit");
      else return false;
      stopped = true;
      return true;
    };

    const begun = Date.now();
    let timer: ReturnType<typeof setInterval> | undefined;
    const poll = async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (res.ok && settle((await res.json()).status)) return;
      } catch {
        // A dropped request: the next poll tries again.
      }
      if (!stopped && Date.now() - begun > GIVE_UP_MS) {
        stopped = true;
        setPhase("timeout");
      }
    };

    // Start them if nobody has (the call is idempotent), then watch.
    fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ retry: attempt > 0 }),
    })
      .then(async (res) => (res.ok ? settle((await res.json()).status) : false))
      .catch(() => false)
      .then((done) => {
        if (!done && !stopped) timer = setInterval(poll, POLL_MS);
      });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      clearInterval(timer);
      // Strict mode runs the cleanup and the effect again; let the second run start properly.
      ran.current = null;
    };
  }, [id, phase, attempt, router, region]);

  const retry = () => {
    // The button goes with its box, and the focus would go with the button. No scroll: the wait is drawn where the box was.
    document.getElementById(heading)?.focus({ preventScroll: true });
    setAttempt((a) => a + 1);
    setPhase("working");
  };

  if (phase !== "working") {
    return (
      <div className="mt-8 rounded-[16px] border border-line bg-surface p-6 sm:p-8" role="alert">
        <h2 className="text-[1.375rem]">
          {phase === "timeout" ? "This is taking longer than it should" : "We couldn’t write your project ideas"}
        </h2>
        <p className="mt-3 max-w-[38rem] text-graphite">
          {phase === "limit"
            ? <>
                We’ve tried a few times and it still hasn’t worked, so we’ve stopped trying. Your roadmap and answers are saved. Email{" "}
                <a href={contactMailto()} className="link">{CONTACT_EMAIL}</a> and ask us to look into it.
              </>
            : phase === "timeout"
              ? "Your roadmap and answers are saved, so you can try again."
              : "That’s on our side. Your roadmap and answers are saved, so trying again only takes a moment."}
        </p>
        {phase !== "limit" && (
          <div className="mt-6">
            <Button variant="primary" size="lg" onClick={retry}>
              Try again
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-8" aria-busy="true">
      {/* The box arrives already filled, so a screen reader may say nothing of it. Its heading and hint go into the hidden
          region in the roadmap's card as well, which is in the page and empty first, however the person got here, so the
          words come as a change to a region already there. As the ideas come, it says that they have. The words are in it
          only while this box shows. The region has no role, so it adds no status of its own beside the box, and it's
          outside this busy container. */}
      {host && createPortal(arrived ? ARRIVED : `${TITLE}. ${HINT}`, host)}
      <div className="rounded-[16px] border border-line bg-surface p-5 sm:p-6" role="status" aria-live="polite">
        <p className="font-semibold">{TITLE}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-wash" aria-hidden="true">
          <span className="block h-full w-1/3 rounded-full bg-jade motion-safe:animate-[indeterminate_1.6s_ease-in-out_infinite]" />
        </div>
        <ol className="mt-4 space-y-1.5 text-graphite">
          {STEPS.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ol>
        <p className="hint mt-4">{HINT}</p>
      </div>
      {/* The shape of the idea cards to come, flat as they are inside this card (IdeaCard.tsx), so only the words change. */}
      <ul aria-hidden="true" className="mt-4 space-y-4">
        {[0, 1, 2].map((i) => (
          <li key={i} className="rounded-[16px] border border-line p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="h-6 w-2/3 rounded bg-wash motion-safe:animate-pulse" />
              <div className="h-6 w-16 rounded-full bg-wash motion-safe:animate-pulse" />
            </div>
            <div className="mt-4 h-4 w-full rounded bg-wash motion-safe:animate-pulse" />
            <div className="mt-2 h-4 w-4/5 rounded bg-wash motion-safe:animate-pulse" />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="h-10 rounded bg-wash motion-safe:animate-pulse" />
              <div className="h-10 rounded bg-wash motion-safe:animate-pulse" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
