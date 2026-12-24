"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ExhbtDoc, SectionOf } from "@/lib/exhbt/blocks";
import { graphsAsDrafted } from "@/lib/exhbt/draft-blocks";
import { FORMAT_RULES, formatOf } from "@/lib/exhbt/formats";
import { insertBlock } from "@/lib/exhbt/layouts";
import { withNewNumbers } from "@/lib/exhbt/numbers";
import { roomFor } from "@/lib/exhbt/sections";
import { takeGraph, useGraphNews } from "@/lib/graph-making";
import { useEnv, useUiState } from "../context";
import { useStoreInternal } from "../store";
import { graphPlace } from "./DraftedGraph";

/*
 * The graph that is still being made when its project opens (decision 0046, lib/graph-making.ts), in the small line at
 * the foot of the window, out of the page's flow. When it is ready it takes the drafted chart's place as one undo entry.
 * It goes in by itself only where that moves nothing on the screen: its place is out of sight and nobody has touched
 * the chart there. Otherwise the line offers it and the person presses.
 */
export function GraphArriving(): ReactNode {
  const env = useEnv();
  const news = useGraphNews(env.id);
  const [placed, setPlaced] = useState<string | null>(null);
  if (placed) return <InPlace id={placed} done={() => setPlaced(null)} />;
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

/** What the new graph takes the place of: the chart the draft drew, or the graph cut from the person's report. Two graphs never show one finding. */
const oldGraph = (d: ExhbtDoc) => d.sections.find((s) => s.kind === "graph" && !s.recipe) ?? d.sections.find((s) => s.kind === "image" && s.picked?.kind === "graph");

/** The project with the graph in it and the id it has there, or null when this layout has no room for one. */
export function withGraph(d: ExhbtDoc, graph: Graph): { doc: ExhbtDoc; id: string } | null {
  const old = oldGraph(d), f = formatOf(d);
  const at = old ? { doc: d, id: old.id } : FORMAT_RULES[f].kinds.includes("graph") && roomFor(d.sections, "graph", f) > 0 ? insertBlock(d, "graph", graphPlace(d)) : null;
  if (!at) return null;
  const next = { ...at.doc, sections: at.doc.sections.map((s) => (s.id === at.id ? { ...graph, id: at.id } : s)) };
  return { doc: d.checks ? withNewNumbers(d, next, []) : next, id: at.id };
}

const drawn = (id: string) => document.querySelector<HTMLElement>(`[data-editor="page"] [data-section-id="${CSS.escape(id)}"]`);

function Ready({ section, onPlaced }: { section: Graph; onPlaced: (id: string) => void }) {
  const env = useEnv(), store = useStoreInternal();
  const visitor = useUiState((s) => s.visitor), sheet = useUiState((s) => s.sheet);
  const tried = useRef(false);

  /** Puts it in, holding whatever is on the screen where it is. */
  function place() {
    const next = withGraph(store.get(), section);
    takeGraph(env.id);
    if (!next) return;
    const held = [...document.querySelectorAll<HTMLElement>('[data-editor="page"] [data-section-id]')].find((e) => e.getBoundingClientRect().bottom > 80), top = held?.getBoundingClientRect().top;
    store.patchDoc(() => next.doc, "add the graph from your files");
    onPlaced(next.id);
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
    const asDrafted = !!old && graphsAsDrafted({ sections: [old] }, kept?.drafted ?? kept?.graphs);
    if (box && asDrafted && (box.top > window.innerHeight || box.bottom < 0)) place();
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

function InPlace({ id, done }: { id: string; done: () => void }) {
  useEffect(() => {
    const t = setTimeout(done, SHOWN_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- its time starts once
  }, [id]);
  return (
    <Line>
      Your graph is in.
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
