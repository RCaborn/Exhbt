"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LIMITS, type SectionOf } from "@/lib/exhbt/blocks";
import { givesWay } from "@/lib/exhbt/draft-blocks";
import { oldGraph, withGraph, type GraphIn } from "@/lib/exhbt/graph-in";
import { takeGraph, useGraphNews } from "@/lib/graph-making";
import { useEnv, useUiState } from "../context";
import { useStoreInternal } from "../store";

/*
 * The graph that is still being made when its project opens (decision 0046, lib/graph-making.ts), in the small line at
 * the foot of the window, out of the page's flow. When it is ready it takes the drafted chart's place as one undo entry.
 * It goes in by itself only where that moves nothing on the screen and takes nothing of theirs: its place is out of sight
 * and holds the chart as the draft drew it. Otherwise the line offers it and the person presses.
 */
export function GraphArriving(): ReactNode {
  const env = useEnv();
  const news = useGraphNews(env.id);
  const [placed, setPlaced] = useState<Placed | null>(null);
  if (placed) return <InPlace {...placed} done={() => setPlaced(null)} />;
  if (news?.state === "making") return <Line>Making a graph from your files…</Line>;
  return news?.state === "ready" ? <Ready section={news.section} onPlaced={setPlaced} /> : null;
}

const Line = ({ children }: { children: ReactNode }) => (
  <p role="status" className="glass-ink pointer-events-auto flex items-center gap-3" data-testid="graph-line">
    {children}
  </p>
);
const Press = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="relative min-h-6 font-semibold underline underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-2.5 after:content-['']" onClick={onClick}>
    {label}
  </button>
);

type Graph = SectionOf<"graph">;
type Placed = Pick<GraphIn, "id" | "cut">;

const drawn = (id: string) => document.querySelector<HTMLElement>(`[data-editor="page"] [data-section-id="${CSS.escape(id)}"]`);

function Ready({ section, onPlaced }: { section: Graph; onPlaced: (p: Placed) => void }) {
  const env = useEnv(), store = useStoreInternal();
  const visitor = useUiState((s) => s.visitor), sheet = useUiState((s) => s.sheet);
  const tried = useRef(false);

  /** Puts it in, holding whatever is on the screen where it is. */
  function place() {
    const next = withGraph(store.get(), section, env.draftTools?.aiVersion);
    takeGraph(env.id);
    if (!next) return;
    const held = [...document.querySelectorAll<HTMLElement>('[data-editor="page"] [data-section-id]')].find((e) => e.getBoundingClientRect().bottom > 80), top = held?.getBoundingClientRect().top;
    store.patchDoc(() => next.doc, "add the graph from your files");
    onPlaced({ id: next.id, cut: next.cut });
    requestAnimationFrame(() => {
      if (held?.isConnected && top !== undefined) window.scrollBy({ top: held.getBoundingClientRect().top - top, behavior: "instant" });
    });
  }

  useEffect(() => {
    if (tried.current || visitor || sheet) return;
    tried.current = true;
    const d = store.get(), old = oldGraph(d), box = old && drawn(old.id)?.getBoundingClientRect();
    // The draft's own graphs say whether this one has been changed since.
    const kept = env.draftTools?.aiVersion;
    if (box && givesWay(old, kept?.drafted ?? kept?.graphs) && (box.top > window.innerHeight || box.bottom < 0)) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it is ready and nothing is over the page
  }, [visitor, sheet]);

  if (visitor) return null;
  return withGraph(store.get(), section) ? (
    <Line>
      Your graph is ready.
      <Press
        label="Add it"
        onClick={place}
      />
    </Line>
  ) : null;
}

const SHOWN_MS = 20_000;

function InPlace({ id, cut, done }: Placed & { done: () => void }) {
  useEffect(() => {
    const t = setTimeout(done, SHOWN_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- its time starts once
  }, [id]);
  return (
    <Line>
      {cut > 0 ? `Your graph is in. We took ${cut} ${cut === 1 ? "word" : "words"} out to keep the page to ${LIMITS.totalWords}.` : "Your graph is in."}
      <Press
        label="Show it"
        onClick={() => {
          const el = drawn(id);
          el?.scrollIntoView({ block: "center" });
          el?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
          done();
        }}
      />
    </Line>
  );
}
