"use client";

import { useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { MAX_KEPT_FILES } from "@/lib/folder/limits";
import type { FolderFile, Sorted } from "@/lib/folder/types";
import { LeftOut } from "./LeftOut";
import { Pile, type Change } from "./Pile";
import { PROJECTS, type Mode } from "./words";

/** The piles shown before "Show all". */
const AT_FIRST = 12;

/** What the one-file form could make something of, when no project was found: what nobody was sure of, and pictures and scans. */
function askable({ left }: Sorted, byId: Map<number, FolderFile>): number[] {
  return left.flatMap(({ kind, ids }) => {
    if (kind === "unsure" || kind === "others" || kind === "pictures") return ids;
    return kind === "closed" ? ids.filter((id) => ["scan", "no-pdf"].includes(byId.get(id)!.state)) : [];
  });
}

/** The folder, sorted: a pile of paper for each project, what was left out, and the button that sends the ticked ones. */
export function Projects({
  top,
  sorted,
  byId,
  room,
  mode,
  again,
  change,
  onDraft,
  onAddAll,
}: {
  top: RefObject<HTMLHeadingElement | null>;
  sorted: Sorted;
  byId: Map<number, FolderFile>;
  room: number;
  mode: Mode;
  /** "Choose another folder", the main button when there is nothing else to press. */
  again: (main?: boolean) => ReactNode;
  change: Change;
  onDraft: () => void;
  onAddAll: (ids: number[]) => void;
}) {
  const { piles, files } = sorted;
  const none = piles.length === 0;
  const [open, setOpen] = useState<string | null>(null);
  const [leftOpen, setLeftOpen] = useState(none);
  const [all, setAll] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  // Said when nobody chose for them. It stays while they pick, so nothing jumps under the pointer.
  const [pick] = useState(() => (none || piles.some((p) => p.ticked) ? null : PROJECTS.pick(room, piles.length)));
  const ticked = piles.filter((p) => p.ticked);
  // One they made themselves is shown wherever it falls.
  const shown = all ? piles : piles.filter((p, i) => i < AT_FIRST || p.id.startsWith("made-"));
  const asked = none ? askable(sorted, byId) : [];
  const canAdd = asked.length > 0 && asked.length <= MAX_KEPT_FILES;
  const changed: Change = (...to) => {
    setWrong(null);
    change(...to);
  };

  return (
    <section className="folder-projects">
      <div className="folder-intro">
        <h1 ref={top} tabIndex={-1} className="folder-heading">
          {PROJECTS.heading(piles.length, files.length)}
        </h1>
        {pick && !none && <p className="folder-lead">{pick}</p>}
        {piles.length > AT_FIRST && <p>{PROJECTS.likely}</p>}
      </div>
      {!none && (
        <ul className="piles">
          {shown.map((p) => (
            <Pile key={p.id} pile={p} sorted={sorted} byId={byId} open={open === p.id} onOpen={(on) => setOpen(on ? p.id : null)} change={changed} />
          ))}
        </ul>
      )}
      {shown.length < piles.length && (
        <div>
          <Button onClick={() => setAll(true)}>{PROJECTS.all(piles.length)}</Button>
        </div>
      )}
      <LeftOut sorted={sorted} byId={byId} mode={mode} open={leftOpen} onOpen={setLeftOpen} change={changed} />
      <div className="folder-foot">
        {none ? canAdd && <p>{PROJECTS.addAllLine(asked.length)}</p> : <p>{PROJECTS.leaves(ticked.map((p) => p.name))}</p>}
        {wrong && <Notice status="error" title={wrong} />}
        <div className="folder-buttons">
          {none && canAdd && (
            <Button variant="primary" size="lg" onClick={() => onAddAll(asked)}>
              {PROJECTS.addAll(asked.length)}
            </Button>
          )}
          {!none && (
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                if (ticked.length === 0) setWrong(PROJECTS.none);
                else if (ticked.length > room) setWrong(PROJECTS.over(room, ticked.length));
                else onDraft();
              }}
            >
              {PROJECTS.draft(ticked.length)}
            </Button>
          )}
          {again(none && !canAdd)}
        </div>
      </div>
    </section>
  );
}
