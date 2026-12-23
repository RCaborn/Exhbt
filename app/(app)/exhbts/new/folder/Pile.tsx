"use client";

import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { ChevronDown } from "lucide-react";
import { More, type MenuItem } from "@/components/ui/Menu";
import { join, joinAll, leaveOut, makeProject, moveTo, putOnTop, sending, tick } from "@/lib/folder/edit";
import type { FolderFile, Pile as PileOf, Sorted } from "@/lib/folder/types";
import { PileArt } from "./PileArt";
import { countLine, PROJECTS, SAY, sendsLine } from "./words";

/** What a change gives the page: the new sort, what the live region says, and where the focus goes (the first that is there). */
export type Change = (next: Sorted, say: string | null, focus?: string[]) => void;

/** The most projects a menu lists. */
const IN_A_MENU = 12;
export const countOf = (pile: string) => `[data-count="${pile}"]`;
export const menuOf = (file: number) => `[data-file="${file}"] button`;
/** The other projects as a menu lists them, the ticked ones first. */
export const othersFirst = (s: Sorted, but?: string) =>
  s.piles
    .filter((p) => p.id !== but)
    .sort((a, b) => Number(b.ticked) - Number(a.ticked))
    .slice(0, IN_A_MENU);

/** What is written on a pile's top sheet: the file's own title, or its name. */
export const titleOf = (f: FolderFile) => f.title ?? f.name.replace(/\.[^.]+$/, "");
const dateOf = (f: FolderFile) => (f.modified ? new Date(f.modified).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

/** One project: its paper, its tick, what it holds and what it sends, and its files when they are asked for. */
export function Pile({ pile, sorted, byId, open, onOpen, change }: { pile: PileOf; sorted: Sorted; byId: Map<number, FolderFile>; open: boolean; onOpen: (open: boolean) => void; change: Change }) {
  const main = byId.get(pile.stacks[0]![0]!)!;
  const send = sending(sorted, pile.id);
  const name = (id: number) => byId.get(id)!.name;
  const line = countLine(pile);
  const ids = { sends: `${pile.id}-sends`, hint: `${pile.id}-hint`, files: `${pile.id}-files` };
  const hint = pile.thin ? PROJECTS.thin : pile.already ? PROJECTS.already : null;
  const menu: MenuItem[] = othersFirst(sorted, pile.id).map((o) => ({
    label: PROJECTS.join(o.name),
    onSelect: () => change(join(sorted, pile.id, o.id), SAY.joined(pile.name, o.name), [countOf(o.id)]),
  }));
  if (sorted.piles.length > 2) menu.push({ label: PROJECTS.joinAll, onSelect: () => change(joinAll(sorted, pile.id), SAY.joinedAll(pile.name), [countOf(pile.id)]) });

  return (
    <li className="pile" data-pile={pile.name} data-off={pile.ticked ? undefined : ""}>
      <PileArt title={titleOf(main)} kind={main.kind} behind={pile.stacks.flat().length - 1} onPress={() => onOpen(!open)} />
      <div className="pile-words">
        <div className="pile-name">
          {pile.thin ? (
            <p className="pile-label">{pile.name}</p>
          ) : (
            <CheckboxInput
              label={pile.name}
              value={pile.ticked}
              onChange={(on) => change(tick(sorted, pile.id, on), null)}
              aria-describedby={[pile.ticked && ids.sends, hint && ids.hint].filter(Boolean).join(" ") || undefined}
              className="pile-tick"
            />
          )}
          {menu.length > 0 && (
            <span className="pile-more">
              <More label={PROJECTS.more(pile.name)} items={menu} />
            </span>
          )}
        </div>
        <button type="button" className="folder-open" data-count={pile.id} aria-expanded={open} aria-controls={ids.files} aria-label={`${line}, ${pile.name}`} onClick={() => onOpen(!open)}>
          <span>{line}</span>
          <ChevronDown aria-hidden size={16} className="folder-chevron" />
        </button>
        {!pile.thin && (
          <p id={ids.sends} className="pile-sends">
            {sendsLine(send.words.map(name), send.headings.map(name))}
          </p>
        )}
        {hint && (
          <p id={ids.hint} className="pile-hint">
            {hint}
          </p>
        )}
        <ul id={ids.files} className="file-list" hidden={!open}>
          {open && <Files pile={pile} sorted={sorted} byId={byId} words={send.words} headings={send.headings} change={change} />}
        </ul>
      </div>
    </li>
  );
}

function Files({ pile, sorted, byId, words, headings, change }: { pile: PileOf; sorted: Sorted; byId: Map<number, FolderFile>; words: number[]; headings: number[]; change: Change }) {
  const others = othersFirst(sorted, pile.id);
  const all = pile.stacks.flat();
  return pile.stacks.flatMap((stack) =>
    stack.map((id, depth) => {
      const f = byId.get(id)!;
      // The next file still here once this one has gone, or the pile's own button. The top file takes its older versions with it.
      const going = depth === 0 ? stack : [id];
      const next = [...all.slice(all.indexOf(id) + 1), ...all].find((x) => !going.includes(x));
      const focus = [...(next === undefined ? [] : [menuOf(next)]), countOf(pile.id)];
      const alone = depth === 0 && pile.stacks.length === 1;
      const items: MenuItem[] = [
        ...(depth ? [{ label: PROJECTS.putOnTop, onSelect: () => change(putOnTop(sorted, id), SAY.onTop(f.name), [menuOf(id)]) }] : []),
        ...others.map((o) => ({ label: PROJECTS.moveTo(o.name), onSelect: () => change(moveTo(sorted, [id], o.id), SAY.moved(f.name, o.name), [...focus, countOf(o.id)]) })),
        ...(alone ? [] : [{ label: PROJECTS.makeProject, onSelect: () => change(makeProject(sorted, [id]), SAY.made(f.title ?? f.name), focus) }]),
        { label: PROJECTS.leaveOut, onSelect: () => change(leaveOut(sorted, id), SAY.out(f.name), [...focus, "[data-left-out]"]) },
      ];
      return <FileRow key={id} file={f} older={depth > 0} note={words.includes(id) ? null : headings.includes(id) ? PROJECTS.headingsOnly : PROJECTS.notSent} items={items} />;
    }),
  );
}

/** One file, with its date, what is said of it, and its menu. */
export function FileRow({ file, older = false, note, items }: { file: FolderFile; older?: boolean; note: React.ReactNode; items: MenuItem[] }) {
  const date = dateOf(file);
  return (
    <li className="file-row" data-older={older || undefined} data-file={file.id}>
      <div className="file-words">
        <p className="file-name">{file.name}</p>
        {(date || note) && (
          <p className="file-note">
            {date}
            {date && note ? " · " : null}
            {note}
          </p>
        )}
      </div>
      {items.length > 0 && <More label={PROJECTS.more(file.name)} items={items} />}
    </li>
  );
}
