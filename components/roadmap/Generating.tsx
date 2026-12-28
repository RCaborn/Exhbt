"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { forgetAnswers } from "@/lib/roadmap/keep";

type Status = "working" | "slow" | "failed";

/**
 * Shown while a roadmap is being written. Asks the server to generate (idempotent),
 * then refreshes into the result. Failure offers a retry; the answers are kept.
 * They are with us now, so this tab's own copy goes (lib/roadmap/keep.ts).
 * `emailing`: we hold an address for this roadmap, so a copy is emailed once it's written (lib/roadmap-service.ts).
 * Logged out, the address is only asked for after this screen, so it says nothing about email.
 */
export function Generating({ id, role, emailing }: { id: string; role: string; emailing: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("working");
  const [attempt, setAttempt] = useState(0);
  const started = useRef(-1);
  const card = useRef<HTMLDivElement>(null);

  useEffect(forgetAnswers, []);
  useEffect(() => {
    if (started.current === attempt) return; // React strict-mode double run
    started.current = attempt;
    setStatus("working");
    const slow = setTimeout(() => setStatus((s) => (s === "working" ? "slow" : s)), 20_000);
    fetch(`/api/roadmap/${id}/generate`, { method: "POST" })
      .then((res) => (res.ok ? router.refresh() : setStatus("failed")))
      .catch(() => setStatus("failed"))
      .finally(() => clearTimeout(slow));
    return () => clearTimeout(slow);
  }, [id, attempt, router]);

  return (
    <div className="min-h-[calc(100svh-var(--site-head))] bg-mist px-4 py-16 sm:px-8 sm:py-24">
      {/* A card that lies in the page: the satin finish's ground and soft shadow, from the theme (decision 0034). */}
      <div
        ref={card}
        tabIndex={-1}
        className="mx-auto max-w-[40rem] rounded-[24px] border border-line bg-surface p-8 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-12"
        aria-live="polite"
      >
        {status === "failed" ? (
          <>
            <h1 className="">That didn&rsquo;t work</h1>
            <p className="mt-4 text-graphite">
              We couldn&rsquo;t build your roadmap just now. Your answers are saved, so trying again only takes a
              moment.
            </p>
            <div className="mt-8">
              <Button variant="primary" size="lg" onClick={() => {
                  // The button goes with its words, and the focus would go with the button.
                  card.current?.focus({ preventScroll: true });
                  setAttempt((a) => a + 1);
                }}>
                Try again
              </Button>
            </div>
          </>
        ) : (
          <>
            <h1>
              Building your roadmap to <span className="highlight">{role.length > 70 ? `${role.slice(0, 67).trimEnd()}…` : role}</span>
            </h1>
            <div className="mt-8 h-2 overflow-hidden rounded-full bg-wash" role="progressbar" aria-label="Building your roadmap" aria-busy="true">
              <span className="block h-full w-1/3 rounded-full bg-jade motion-safe:animate-[indeterminate_1.6s_ease-in-out_infinite]" />
            </div>
            <p className="mt-6 text-graphite">
              {status === "slow"
                ? "Still working. Longer answers take a little more time."
                : "Reading your answers and comparing them with the job. Usually under a minute."}
            </p>
            {emailing && <p className="hint mt-2">We&rsquo;ll also email you a copy.</p>}
          </>
        )}
      </div>
    </div>
  );
}
