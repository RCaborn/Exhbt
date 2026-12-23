"use client";

import { useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";
import { ArrowDown, ArrowUp, ChevronDown, GripVertical, X } from "lucide-react";
import type { TextSlot } from "@/components/portfolio/page-ctx";
import type { ExhbtDoc } from "@/lib/exhbt/blocks";
import { moveTurn, turnAt } from "@/lib/exhbt/story";
import { atom, useAtom } from "../atom";
import { useEnv, useRuntime } from "../context";
import { holdFocus, notePointer } from "../drag/grip";
import { BlockText, InlineText } from "../fields/InlineText";
import { IssueNote, issueId, useFieldIssue } from "../fields/issues";
import { usePhone } from "../phone/usePhone";
import { useDoc, useStoreInternal } from "../store";
import { STORY } from "./story-words";

/*
 * A project told as a story, on the editing page (decision 0053). The switch above the steps chooses the drawing. Told
 * as one, the steps run down a line as a visitor sees them, the last box is what was found, and each step opens to two
 * more boxes: the person's own sentence about it, and "Where it turned". A story turns once, so once one step has the
 * turn the others don't offer it, and it moves between steps by its grip (FlowList.tsx), from the keyboard, or with its
 * two arrows. A closed step shows what a visitor sees before pressing anything.
 *
 * The switch and the fields are here for everyone whose project is stored as a story, and for others only where
 * EXHBT_STORY is on (`offers`, from the edit page).
 */

const isStory = (d: ExhbtDoc) => d.story === true;
export const useStory = () => useDoc(isStory);

/** The drag's name for the turn, beside the boxes' own keys. */
export const TURN_ID = "the-turn";

/** The steps open in this visit, by their lasting keys. */
const opened = atom<ReadonlySet<string>>(new Set());
const setOpen = (key: string, on: boolean) =>
  opened.set((was) => {
    const now = new Set(was);
    if (on) now.add(key);
    else now.delete(key);
    return now;
  });

const later = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn));
export const turnGrip = () => document.querySelector<HTMLElement>('[data-editor="page"] [data-turn-grip]');

/** Whether the switch is there: a story is offered, or the project was one when it was opened, so the way back never goes. */
export function useStorySwitch(): boolean {
  const env = useEnv();
  const story = useStory();
  const [was] = useState(story);
  const some = useDoc((d) => d.flow.length > 0);
  return some && (story || was || env.offers?.story === true);
}

/**
 * "Boxes" or "Story", over the flowchart's top edge, as an aim's switch sits over the aim. A phone's edge has room for
 * one chip beside the "+", "Add a title" and the section's grip, so there "Story" is on or off.
 */
export function StorySwitch() {
  const store = useStoreInternal();
  const { uiApi } = useRuntime();
  const story = useStory();
  const phone = usePhone();
  const pick = (on: boolean) => {
    if (on === story) return;
    store.patchDoc((d) => {
      const next = { ...d };
      if (on) next.story = true;
      else delete next.story;
      return next;
    }, `switch to ${on ? STORY.story : STORY.boxes}`);
    // The step before what was found opens, so the two new boxes are seen once without looking for them.
    const keys = store.flowKeys();
    if (on && !store.get().flow.some((s) => s.said || s.turn) && keys.length > 1) setOpen(keys[keys.length - 2]!, true);
    uiApi.say(on ? STORY.nowStory : STORY.nowBoxes);
  };
  return (
    <span className="xe-above xe-story-switch" data-edit-only role="group" aria-label={STORY.how}>
      {!phone && (
        <button type="button" className="xe-chip" aria-pressed={!story} onClick={() => pick(false)}>
          {STORY.boxes}
        </button>
      )}
      <button type="button" className="xe-chip" aria-pressed={story} onClick={() => pick(phone ? !story : true)}>
        {STORY.story}
      </button>
    </span>
  );
}

/** A box's own words. In a story the last box is called what it is: what was found. */
export function FlowWords(o: TextSlot) {
  const last = useDoc((d) => isStory(d) && o.path === `flow.${d.flow.length - 1}.step`);
  return last ? <InlineText {...o} label={STORY.found} placeholder={STORY.found} /> : <InlineText {...o} />;
}

/** One of a story's fields. Emptied, it leaves nothing behind in the stored project. */
function Words({ path, value, label, placeholder }: { path: string; value: string; label: string; placeholder: string }) {
  const store = useStoreInternal();
  const issue = useFieldIssue(path);
  const id = path.replace(/\./g, "-");
  return (
    <span className="xe-field">
      <BlockText path={path} value={value} label={label} placeholder={placeholder} id={id} issue={issue} onText={(t) => (t ? store.setAt(path, t) : store.unsetAt(path))} />
      <IssueNote id={issueId(id)} text={issue} />
    </span>
  );
}

/** What a story adds to one box: its chevron, the person's sentence, and the turn. */
export function StoryParts({ index, count, boxKey }: { index: number; count: number; boxKey: string }) {
  const story = useStory();
  return story ? <Parts index={index} count={count} boxKey={boxKey} /> : null;
}

function Parts({ index, count, boxKey }: { index: number; count: number; boxKey: string }) {
  const at = `flow.${index}`;
  const said = useDoc((d) => d.flow[index]?.said ?? "");
  const turn = useDoc((d) => d.flow[index]?.turn ?? "");
  const why = useDoc((d) => d.flow[index]?.turnSaid ?? "");
  // The turn is offered to a step only while no step has it, and never to what was found.
  const free = useDoc((d) => turnAt(d.flow) < 0);
  const pressed = useAtom(opened, (s) => s.has(boxKey));
  const issues = [useFieldIssue(`${at}.said`), useFieldIssue(`${at}.turn`), useFieldIssue(`${at}.turnSaid`)];
  const [held, setHeld] = useState(false);
  const found = index === count - 1;
  // Something to fix inside keeps the step open, so "Things to fix" finds its field.
  const open = pressed || issues.some(Boolean);
  const n = index + 1;
  const offers = open && free && !found;
  const has = Boolean(turn || why);
  const name = found || (!free && !has) ? STORY.openSaid(n) : STORY.open(n);
  return (
    <span className="xe-story" data-edit-only="story">
      <button type="button" className="xe-story-open" data-story-open={n} data-full={said || why ? "" : undefined} aria-expanded={open} aria-label={name} data-tip={name} onClick={() => setOpen(boxKey, !open)}>
        <ChevronDown aria-hidden size={18} strokeWidth={2.25} />
      </button>
      {open && (
        <span className="xe-story-said">
          <Words path={`${at}.said`} value={said} label={STORY.saidLabel(n)} placeholder={found ? STORY.saidFound : STORY.said} />
        </span>
      )}
      {(offers || has || held) && (
        // Kept while the cursor is in it, so clearing its words doesn't take the field away mid-word.
        <Turn index={index} count={count} set={Boolean(turn)} onHeld={setHeld}>
          <span className="xe-turn-words">
            <Words path={`${at}.turn`} value={turn} label={STORY.turn} placeholder={STORY.turn} />
          </span>
          {open && (turn || why) && (
            <span className="xe-turn-said">
              <Words path={`${at}.turnSaid`} value={why} label={STORY.turnSaidLabel} placeholder={STORY.turnSaid} />
            </span>
          )}
        </Turn>
      )}
    </span>
  );
}

/** The turn, where the line bends, with its grip and its three buttons once it has words. */
function Turn({ index, count, set, onHeld, children }: { index: number; count: number; set: boolean; onHeld(on: boolean): void; children: ReactNode }) {
  const store = useStoreInternal();
  const { uiApi } = useRuntime();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } = useDraggable({ id: TURN_ID, disabled: !set, attributes: { roleDescription: "draggable turn" } });
  const move = (to: number, button: string) => {
    if (!putTurn(store, index, to)) return;
    uiApi.say(STORY.turnAfter(to + 1));
    // The button pressed is drawn again beside the turn's new step, and keeps the focus. At the end of the line it is the other one.
    later(() => {
      const all = document.querySelector('[data-editor="page"] .xe-turn-tools');
      const same = all?.querySelector<HTMLButtonElement>(`[data-turn-move="${button}"]`);
      (same && !same.disabled ? same : all?.querySelector<HTMLElement>("[data-turn-move]:not(:disabled)"))?.focus();
    });
  };
  const remove = () => {
    store.patchDoc((d) => ({ ...d, flow: d.flow.map((s, i) => (i === index ? withoutTurn(s) : s)) }), "remove the turn");
    uiApi.say(STORY.turnGone);
    later(() => document.querySelector<HTMLElement>(`[data-editor="page"] [data-story-open="${index + 1}"]`)?.focus());
  };
  return (
    <span
      ref={setNodeRef}
      className="xe-turn"
      data-turn={set || undefined}
      data-dragging={isDragging || undefined}
      style={transform ? { transform: `translate3d(0, ${transform.y}px, 0)` } : undefined}
      // Its words, not its buttons: a button pressed to move the turn is gone from here before it can say it lost the focus.
      onFocus={(e) => onHeld(!e.target.closest(".xe-turn-tools"))}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onHeld(false)}
    >
      {children}
      {set && (
        <span className="xe-turn-tools" role="group" aria-label={STORY.turnTools}>
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="xe-flow-chip xe-flow-grip"
            data-turn-grip
            {...attributes}
            {...listeners}
            aria-label={STORY.turnDrag}
            data-tip={STORY.turnDrag}
            onPointerDown={notePointer}
            onMouseDown={(e: ReactMouseEvent<HTMLElement>) => {
              listeners?.onMouseDown?.(e);
              holdFocus(e);
            }}
          >
            <GripVertical aria-hidden size={15} strokeWidth={2.25} />
          </button>
          <button type="button" className="xe-flow-chip" data-turn-move="up" disabled={index === 0} aria-label={STORY.turnUp} data-tip={STORY.turnUp} onClick={() => move(index - 1, "up")}>
            <ArrowUp aria-hidden size={14} strokeWidth={2.25} />
          </button>
          <button type="button" className="xe-flow-chip" data-turn-move="down" disabled={index >= count - 2} aria-label={STORY.turnDown} data-tip={STORY.turnDown} onClick={() => move(index + 1, "down")}>
            <ArrowDown aria-hidden size={14} strokeWidth={2.25} />
          </button>
          <button type="button" className="xe-flow-chip" data-turn-remove aria-label={STORY.turnRemove} data-tip={STORY.turnRemove} onClick={remove}>
            <X aria-hidden size={14} strokeWidth={2.5} />
          </button>
        </span>
      )}
    </span>
  );
}

function withoutTurn<S extends { turn?: string; turnSaid?: string }>(s: S): S {
  const next = { ...s };
  delete next.turn;
  delete next.turnSaid;
  return next;
}

/** The turn put after another step, as one undo entry. False where it can't go: nowhere, its own place, or a step that has a turn of its own. */
export function putTurn(store: ReturnType<typeof useStoreInternal>, from: number, to: number): boolean {
  const flow = store.get().flow;
  if (from === to || !flow[from]?.turn || !flow[to] || flow[to].turn) return false;
  store.patchDoc((d) => ({ ...d, flow: moveTurn(d.flow, from, to) }), "move the turn");
  return true;
}
