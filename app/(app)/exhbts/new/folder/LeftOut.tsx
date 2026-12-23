"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { MenuItem } from "@/components/ui/Menu";
import { DRAFT_WITH_AI } from "@/lib/add-exhbt";
import { makeProject, moveTo } from "@/lib/folder/edit";
import type { FolderFile, LeftKind, Sorted } from "@/lib/folder/types";
import { countOf, FileRow, menuOf, othersFirst, type Change } from "./Pile";
import { cantRead, LEFT, leftOutLine, makeFromThese, ON_ITS_OWN, PROJECTS, SAY, type Mode } from "./words";

/** The groups with one button for the lot: a whole project may be there. */
const FOR_THE_LOT: LeftKind[] = ["unsure", "others", "personal", "confidential"];
/** Files listed in a group before "Show all". A year's lectures can be hundreds, and each row can have a menu. */
const AT_FIRST = 20;
const LINE = "[data-left-out]";

/** What was left out: one line that opens into a list by kind. A file that can be read can be put in a project from here. */
export function LeftOut({ sorted, byId, mode, open, onOpen, change }: { sorted: Sorted; byId: Map<number, FolderFile>; mode: Mode; open: boolean; onOpen: (open: boolean) => void; change: Change }) {
  const ids = new Map(sorted.left.map((g) => [g.kind, g.ids]));
  const total = sorted.left.reduce((n, g) => n + g.ids.length, 0);
  if (!total) return null;
  return (
    <section className="left-out">
      <div className="left-line">
        <span className="left-cards" aria-hidden="true">
          {Array.from({ length: Math.min(4, total) }, (_, i) => (
            <span key={i} />
          ))}
        </span>
        <button type="button" className="folder-open" data-left-out="" aria-expanded={open} aria-controls="left-out-list" onClick={() => onOpen(!open)}>
          <span>{leftOutLine(Object.fromEntries(sorted.left.map((g) => [g.kind, g.ids.length])))}</span>
          <ChevronDown aria-hidden size={16} className="folder-chevron" />
        </button>
      </div>
      <div id="left-out-list" className="left-groups" hidden={!open}>
        {open &&
          LEFT.map((g) => {
            const files = ids.get(g.kind)?.map((id) => byId.get(id)!) ?? [];
            return files.length > 0 && <Group key={g.kind} {...g} files={files} sorted={sorted} mode={mode} change={change} />;
          })}
      </div>
    </section>
  );
}

const readable = (f: FolderFile) => f.state === "ready" && f.kind !== "image" && f.kind !== "closed";

function Group({ kind, heading, under, files, sorted, mode, change }: { kind: LeftKind; heading: string; under?: string; files: FolderFile[]; sorted: Sorted; mode: Mode; change: Change }) {
  const [all, setAll] = useState(false);
  const lot = FOR_THE_LOT.includes(kind) ? files.filter(readable) : [];
  const others = othersFirst(sorted);
  const shown = all ? files : files.slice(0, AT_FIRST);
  return (
    <div className="left-group" data-left={kind}>
      <h2 className="left-heading">{heading}</h2>
      {under && <p className="left-under">{under}</p>}
      <ul className="file-list">
        {shown.map((f, i) => {
          const next = files[i + 1] ?? files[i - 1];
          const focus = [...(next ? [menuOf(next.id)] : []), LINE];
          const items: MenuItem[] = readable(f)
            ? [
                ...others.map((o) => ({ label: PROJECTS.moveTo(o.name), onSelect: () => change(moveTo(sorted, [f.id], o.id), SAY.moved(f.name, o.name), [...focus, countOf(o.id)]) })),
                { label: PROJECTS.makeProject, onSelect: () => change(makeProject(sorted, [f.id]), SAY.made(f.title ?? f.name), focus) },
              ]
            : [];
          return <FileRow key={f.id} file={f} note={whyNot(f, mode)} items={items} />;
        })}
      </ul>
      {(shown.length < files.length || lot.length > 1) && (
        <div className="left-buttons">
          {shown.length < files.length && (
            <Button size="sm" onClick={() => setAll(true)}>
              {PROJECTS.all(files.length)}
            </Button>
          )}
          {lot.length > 1 && (
            <Button size="sm" onClick={() => change(makeProject(sorted, lot.map((f) => f.id)), SAY.made(lot[0]!.title ?? lot[0]!.name), [LINE])}>
              {makeFromThese(lot.length)}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Why a file can't be read, with a way to add it by itself where the one-file form would take it. */
function whyNot(file: FolderFile, mode: Mode): React.ReactNode {
  const said = cantRead(file, mode);
  if (!said?.alone) return said?.why ?? null;
  return (
    <>
      {said.why}{" "}
      <a href={DRAFT_WITH_AI} target="_blank" rel="noopener" className="link">
        {said.why.endsWith("or") ? ON_ITS_OWN.toLowerCase() : ON_ITS_OWN}
      </a>
    </>
  );
}
