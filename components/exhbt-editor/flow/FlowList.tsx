"use client";

import "../css/flow.css";
import "../css/story.css";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import {
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext, verticalListSortingStrategy, type SortingStrategy } from "@dnd-kit/sortable";
import { marksShown, MineMark } from "@/components/exhbt/MineMark";
import { useReducedMotion } from "@/components/ui/useReducedMotion";
import { turnAt } from "@/lib/exhbt/story";
import { useRuntime } from "../context";
import { FLOW_BOX_STYLE } from "../drag/options";
import { IssueNote, useFieldIssue } from "../fields/issues";
import { useStoreInternal } from "../store";
import { EASE, MOVE_MS } from "./FlowBox";
import { lineAt, placeAt, within, type Span } from "./geometry";
import { putTurn, StorySwitch, TURN_ID, turnGrip, useStory, useStorySwitch } from "./Story";
import { STORY } from "./story-words";

/*
 * The flowchart's list on the editing page (decision 0026, "Dragging"): what MethodFlow's <ol> sits in.
 * It holds the drag for the boxes inside the flowchart (dragging the flowchart itself, as a section, is
 * the drag board's), the anchor "Things to fix" jumps to for the count issue (data-path="flow"), and
 * that issue's outline and message, which take no room.
 *
 * A box is carried in one of two ways, by FLOW_BOX_STYLE (drag/options.ts). Rory chose sliding on
 * 22 Nov 2026 ("Boxes sliding is better"); the line stays one constant away for this release.
 *  - "slide" (the default): the box itself follows the pointer, lifted, and the other boxes slide aside
 *    to show where it will land (dnd-kit's sortable list, 180ms, transforms only); on the drop every box
 *    goes from where it was drawn to its place, the dropped one from where it was let go.
 *  - "line": the flowchart stays still; a copy the size of the box follows the pointer; a line in the
 *    gap shows where it will go; on the drop the boxes move to their places, 180ms, transforms only.
 * The flowchart is a row or a column by its container's width (MethodFlow), so the axis is read from
 * the list itself and the boxes sort along it. The place comes from the pointer and the boxes as they
 * were at pick-up, and another place must be nearer by 10px before it takes over, so it cannot flicker.
 * Mouse after 6px, touch after a 150ms press, the keyboard from the grip; every step is said in the
 * editor's one live region. Under reduced motion nothing animates.
 *
 * In a story (decision 0053, Story.tsx) the list is always a column, and the turn is carried the same way, from step to
 * step: it follows the pointer up and down, a line shows the step it would go after, and it never goes after what was found.
 */

type Axis = "row" | "column";

/** What the drag knows from pick-up to drop. Measured once, in the page's own coordinates (scrolling doesn't move it). */
type Plan = {
  key: string;
  from: number;
  /** The place shown now, or null when the pointer has left the flowchart. */
  target: number | null;
  keys: string[];
  axis: Axis;
  mode: "pointer" | "keys";
  /** Carried by a mouse (not a finger or the keyboard). */
  mouse: boolean;
  /** Each box along the axis, and the flowchart across it. */
  spans: Span[];
  across: Span;
  /** Whether the pointer has left the box's own place yet (nothing is said until it has). */
  left: boolean;
};

/** What a turn's drag knows: the step it is on, the one it would go to, and where the turn would sit after each step it can go to. */
type TurnPlan = { left?: true; from: number; target: number; spots: Span[]; steps: number[]; keys: string[]; wide: Span };

/** What is drawn while a box is carried. */
type View = {
  mode: Plan["mode"];
  /** The line, in the layer's coordinates, when it shows. */
  line: { x: number; y: number; w: number; h: number } | null;
  copy: { w: number; h: number; box: { x: number; y: number; w: number; h: number }; step: string; detail: string; last: boolean; mine: boolean };
};

const HOW = "To move this box, press Space or Enter, then use the arrow keys. Press Space or Enter again to drop it, or Escape to cancel.";
const SILENT: Announcements = { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined };
const NEXT = new Set(["ArrowRight", "ArrowDown"]);
const BACK = new Set(["ArrowLeft", "ArrowUp"]);
/** Line style: no box moves while one is carried. */
const still: SortingStrategy = () => null;
const DROP: DropAnimation = { duration: MOVE_MS, easing: EASE, sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: "0" } } }) };
const LINE = 4;

const reducedNow = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const axisOf = (ol: Element | null): Axis => (ol && getComputedStyle(ol).flexDirection.startsWith("row") ? "row" : "column");

export function FlowList({ children }: { children: ReactNode }) {
  const store = useStoreInternal();
  const { uiApi } = useRuntime();
  const issue = useFieldIssue("flow");
  const style = FLOW_BOX_STYLE;
  const reduced = useReducedMotion();
  const dndId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const plan = useRef<Plan | null>(null);
  const turnPlan = useRef<TurnPlan | null>(null);
  const [turnLine, setTurnLine] = useState<View["line"]>(null);
  const story = useStory();
  const offersSwitch = useStorySwitch();
  const [axis, setAxis] = useState<Axis>("column");
  const [look, setLook] = useState<Element | null>(null);
  const [view, setView] = useState<View | null>(null);
  const keys = store.flowKeys();

  // The list is a row or a column by its container's width (and how many boxes it has): read it from the list.
  useLayoutEffect(() => {
    const el = wrap.current;
    const ol = el?.querySelector(":scope > ol") ?? null;
    if (!el || !ol) return;
    setLook(el.closest("[data-look]"));
    const read = () => setAxis(axisOf(ol));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(ol);
    return () => watch.disconnect();
  }, []);

  // One place at a time along the flowchart, whichever way it runs: right and down go on, left and up go back.
  // Each step moves the box by the distance between the two places, measured at pick-up along the
  // flowchart's axis, so it never waits for dnd-kit to have measured the boxes (an arrow pressed at once).
  const byKey = useCallback<KeyboardCoordinateGetter>((event, { currentCoordinates }) => {
    const by = NEXT.has(event.code) ? 1 : BACK.has(event.code) ? -1 : 0;
    const t = turnPlan.current;
    if (t && by) {
      event.preventDefault();
      const cur = t.steps.indexOf(t.target);
      const to = Math.max(0, Math.min(t.steps.length - 1, cur + by));
      if (to === cur) return undefined;
      t.target = t.steps[to]!;
      return { x: currentCoordinates.x, y: currentCoordinates.y + t.spots[to]!.start - t.spots[cur]!.start };
    }
    const p = plan.current;
    if (!by || !p) return undefined;
    event.preventDefault();
    const cur = p.target ?? p.from;
    const to = Math.max(0, Math.min(p.keys.length - 1, cur + by));
    if (to === cur) return undefined;
    p.target = to;
    const mid = (s: Span) => (s.start + s.end) / 2;
    const d = mid(p.spans[to]!) - mid(p.spans[cur]!);
    return p.axis === "row" ? { x: currentCoordinates.x + d, y: currentCoordinates.y } : { x: currentCoordinates.x, y: currentCoordinates.y + d };
  }, []);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: byKey, scrollBehavior: reduced ? "auto" : "smooth" }),
  );

  // The place: from the keys as they were moved, or from the pointer against the boxes as they were at pick-up.
  const detect = useCallback<CollisionDetection>(({ pointerCoordinates, collisionRect }) => {
    const t = turnPlan.current;
    if (t) {
      if (pointerCoordinates) {
        const at = placeAt(t.spots, pointerCoordinates.y + window.scrollY, t.steps.indexOf(t.target));
        t.target = t.steps[at ?? t.steps.indexOf(t.target)]!;
      }
      return [{ id: t.keys[t.target]! }];
    }
    const p = plan.current;
    if (!p) return [];
    if (p.mode === "pointer") {
      const pt = pointerCoordinates ?? { x: collisionRect.left + collisionRect.width / 2, y: collisionRect.top + collisionRect.height / 2 };
      const x = pt.x + window.scrollX;
      const y = pt.y + window.scrollY;
      const [along, across] = p.axis === "row" ? [x, y] : [y, x];
      p.target = within(across, p.across.start, p.across.end) ? placeAt(p.spans, along, p.target) : null;
    }
    return p.target === null ? [] : [{ id: p.keys[p.target]! }];
  }, []);

  /** The line for a place, in the layer's coordinates. */
  const lineFor = (p: Plan, to: number | null, origin: { x: number; y: number }): View["line"] => {
    const at = to === null ? null : lineAt(p.spans, p.from, to);
    if (at === null) return null;
    return p.axis === "row"
      ? { x: at - LINE / 2 - origin.x, y: p.across.start - origin.y, w: LINE, h: p.across.end - p.across.start }
      : { x: p.across.start - origin.x, y: at - LINE / 2 - origin.y, w: p.across.end - p.across.start, h: LINE };
  };
  const origin = useRef({ x: 0, y: 0 });

  const boxesNow = (list: readonly string[]) =>
    list.map((k) => wrap.current?.querySelector<HTMLElement>(`[data-flow-step="${CSS.escape(k)}"]`) ?? null);

  /** The turn picked up. False when the thing picked up is a box. */
  function turnStart(id: unknown): boolean {
    if (id !== TURN_ID) return false;
    const { flow } = store.get();
    const from = turnAt(flow);
    const list = [...store.flowKeys()];
    const lis = boxesNow(list);
    const piece = wrap.current?.querySelector(".xe-turn[data-dragging], .xe-turn[data-turn]")?.getBoundingClientRect();
    if (from < 0 || !piece || lis.some((li) => !li)) return true;
    // Every step but what was found, and none that has a turn of its own.
    const steps = flow.flatMap((s, i) => (i === from || (i < flow.length - 1 && !s.turn) ? [i] : []));
    const spots = steps.map((i) => {
      const box = lis[i]!.querySelector(":scope > .xp-flow-box")!.getBoundingClientRect();
      const end = box.bottom + window.scrollY - (i === from ? piece.height : 0);
      return { start: end, end: end + piece.height };
    });
    turnPlan.current = { from, target: from, spots, steps, keys: list, wide: { start: piece.left + window.scrollX, end: piece.right + window.scrollX } };
    const l = layer.current?.getBoundingClientRect();
    origin.current = { x: (l?.left ?? 0) + window.scrollX, y: (l?.top ?? 0) + window.scrollY };
    uiApi.say("Picked up the turn.");
    return true;
  }

  function turnOver(): boolean {
    const t = turnPlan.current;
    if (!t) return false;
    const spot = t.spots[t.steps.indexOf(t.target)]!;
    setTurnLine(t.target === t.from ? null : { x: t.wide.start - origin.current.x, y: spot.start - LINE / 2 - origin.current.y, w: t.wide.end - t.wide.start, h: LINE });
    // Over its own place at the start, "Picked up the turn" is still being said (a box does the same).
    if (!t.left && t.target === t.from) return true;
    t.left = true;
    uiApi.say(`The turn would go after box ${t.target + 1}.`);
    return true;
  }

  /** The turn let go, or put back: it goes from where it was drawn to its place, as a box does. */
  function turnEnd(drop: boolean): boolean {
    const t = turnPlan.current;
    if (!t) return false;
    turnPlan.current = null;
    const piece = () => wrap.current?.querySelector<HTMLElement>(".xe-turn[data-turn]");
    const was = piece()?.getBoundingClientRect();
    let moved = false;
    flushSync(() => {
      setTurnLine(null);
      if (drop) moved = putTurn(store, t.from, t.target);
    });
    uiApi.say(moved ? STORY.turnAfter(t.target + 1) : drop ? "Turn dropped where it was." : "Moving the turn cancelled. It's back where it was.");
    // A frame later the drag has let go of it, so this is its place.
    requestAnimationFrame(() => {
      turnGrip()?.focus({ preventScroll: true });
      const el = piece();
      const now = el?.getBoundingClientRect();
      if (!el || !was || !now || reducedNow() || Math.abs(was.top - now.top) < 0.5) return;
      el.animate([{ transform: `translateY(${was.top - now.top}px)` }, { transform: "translateY(0px)" }], { duration: MOVE_MS, easing: EASE });
    });
    return true;
  }

  function onDragStart({ active, activatorEvent }: DragStartEvent) {
    if (turnStart(active.id)) return;
    const list = [...store.flowKeys()];
    const key = String(active.id);
    const from = list.indexOf(key);
    const lis = boxesNow(list);
    const ol = wrap.current?.querySelector(":scope > ol") ?? null;
    if (from < 0 || lis.some((li) => !li) || !ol) return;
    const ax = axisOf(ol);
    const sx = window.scrollX;
    const sy = window.scrollY;
    const rects = lis.map((li) => (li!.querySelector(":scope > .xp-flow-box") ?? li!).getBoundingClientRect());
    const olRect = ol.getBoundingClientRect();
    const spans = rects.map((r) => (ax === "row" ? { start: r.left + sx, end: r.right + sx } : { start: r.top + sy, end: r.bottom + sy }));
    const across = ax === "row" ? { start: olRect.top + sy, end: olRect.bottom + sy } : { start: olRect.left + sx, end: olRect.right + sx };
    const mode = typeof KeyboardEvent !== "undefined" && activatorEvent instanceof KeyboardEvent ? "keys" : "pointer";
    const mouse = typeof MouseEvent !== "undefined" && activatorEvent instanceof MouseEvent;
    plan.current = { key, from, target: from, keys: list, axis: ax, mode, mouse, spans, across, left: false };
    const l = layer.current?.getBoundingClientRect();
    origin.current = { x: (l?.left ?? 0) + sx, y: (l?.top ?? 0) + sy };
    const li = lis[from]!.getBoundingClientRect();
    const box = rects[from]!;
    const step = store.get().flow[from];
    setView({
      mode,
      line: null,
      copy: { w: li.width, h: li.height, box: { x: box.left - li.left, y: box.top - li.top, w: box.width, h: box.height }, step: step?.step ?? "", detail: step?.detail ?? "", last: from === list.length - 1, mine: Boolean(step?.mine) && marksShown(store.get().flow) },
    });
    uiApi.say(`Picked up box ${from + 1} of ${list.length}.`);
  }

  function onDragOver({ over }: DragOverEvent) {
    if (turnOver()) return;
    const p = plan.current;
    if (!p) return;
    const to = over ? p.keys.indexOf(String(over.id)) : null;
    setView((v) => v && { ...v, line: style === "line" ? lineFor(p, to, origin.current) : null });
    if (!p.left && to === p.from) return;
    p.left = true;
    uiApi.say(to === null ? "The box isn't over a place." : `The box would go to place ${to + 1} of ${p.keys.length}.`);
  }

  /**
   * The drop's motion (180ms, transforms only, none under reduced motion): each box is measured where
   * it is drawn now, the change is made at once (`change`, with the drag's end), and each box then goes
   * from where it was drawn to its place. In slide style that is every box still on its way, the
   * dropped one from where it was let go; in line style the boxes that make way, as the carried copy
   * takes the dropped box itself.
   */
  function settle(p: Plan, change: () => void) {
    const before = new Map(boxesNow(p.keys).map((el, i) => [p.keys[i]!, el?.getBoundingClientRect()]));
    flushSync(change);
    if (reducedNow()) return;
    for (const el of boxesNow(store.flowKeys())) {
      const k = el?.dataset.flowStep;
      if (!el || !k || (style === "line" && k === p.key)) continue;
      const a = before.get(k);
      const b = el.getBoundingClientRect();
      if (!a || (Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5)) continue;
      el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "translate(0px, 0px)" }], { duration: MOVE_MS, easing: EASE });
    }
  }

  /**
   * After a drag by mouse, the grip of the box carried has the focus, as a drag from the keyboard leaves it and as a
   * browser that focuses a pressed button already leaves it (React gives it back after the drop moves the box). Safari
   * never focuses a pressed button: the focus was on this list. And Safari's engine can lose the hover of a box that the
   * drop has moved in the page with the pointer on it, until the pointer leaves the box. With neither the hover nor the
   * focus, the box's grip and Remove stayed hidden under the pointer, and a press on the grip went to the box: it did
   * not lift (the WebKit runs under Safari's rule about the focus; docs/briefs/edit-on-page/r3-notes-from-earlier-agents.md).
   * A mouse's press now gives the grip the focus in Safari too (drag/grip.ts); this makes sure of it after the drop.
   */
  function keepGrip(p: Plan) {
    if (p.mouse) boxesNow([p.key])[0]?.querySelector<HTMLElement>("[data-flow-grip]")?.focus({ preventScroll: true });
  }

  function onDragEnd({ over }: DragEndEvent) {
    if (turnEnd(true)) return;
    const p = plan.current;
    plan.current = null;
    if (!p) return setView(null);
    const to = over ? p.keys.indexOf(String(over.id)) : -1;
    if (to < 0 || to === p.from) {
      // Slide style: the boxes moved aside go back, and the box from where it was let go. (Line style: the copy goes back.)
      if (style === "slide") settle(p, () => setView(null));
      else setView(null);
      keepGrip(p);
      return uiApi.say("Box dropped where it was.");
    }
    settle(p, () => {
      setView(null);
      store.flowMove(p.key, to);
    });
    keepGrip(p);
    uiApi.say(`Box dropped in place ${to + 1} of ${p.keys.length}.`);
  }

  function onDragCancel() {
    if (turnEnd(false)) return;
    const p = plan.current;
    plan.current = null;
    if (p && style === "slide") settle(p, () => setView(null));
    else setView(null);
    if (p) keepGrip(p);
    if (p) uiApi.say("Moving the box cancelled. It's back where it was.");
  }

  const strategy = style === "line" ? still : axis === "row" ? horizontalListSortingStrategy : verticalListSortingStrategy;
  const accessibility = useMemo(() => ({ announcements: SILENT, screenReaderInstructions: { draggable: HOW } }), []);
  const line = view?.line;
  // The copy is carried by a pointer; from the keyboard the box itself is lifted and the line moves (css/flow.css).
  const copy = view && style === "line" && view.mode === "pointer" ? view.copy : null;

  return (
    <div
      ref={wrap}
      className="xe-flow"
      data-path="flow"
      tabIndex={-1}
      data-axis={axis}
      data-story={story || undefined}
      data-switch={offersSwitch || undefined}
      data-turn-drag={turnLine ? "" : undefined}
      data-flow-style={style}
      data-flow-drag={view?.mode}
      data-invalid={issue ? "" : undefined}
      aria-describedby={issue ? "flow-issue" : undefined}
    >
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={detect}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
        accessibility={accessibility}
      >
        {offersSwitch && <StorySwitch />}
        <SortableContext items={keys as string[]} strategy={strategy}>
          {children}
        </SortableContext>
        {look &&
          createPortal(
            <div ref={layer} className="xe-flow-layer" data-edit-only aria-hidden>
              {turnLine && <div data-flow-line className="xe-flow-line" style={{ left: turnLine.x, top: turnLine.y, width: turnLine.w, height: turnLine.h }} />}
              {line && <div data-flow-line className="xe-flow-line" style={{ left: line.x, top: line.y, width: line.w, height: line.h }} />}
              {/* Line style only: in slide style the box itself is carried (an overlay, even an empty one, would hold it in place). */}
              {style === "line" && (
                <DragOverlay zIndex={1} dropAnimation={reduced ? null : DROP}>
                  {copy ? (
                    <div className="xe-flow-carried" style={{ width: copy.w, height: copy.h }}>
                      <div data-flow-copy data-last={copy.last || undefined} data-mine={copy.mine || undefined} className="xp-flow-box xe-flow-copy px-3 py-3" style={{ left: copy.box.x, top: copy.box.y, width: copy.box.w, height: copy.box.h }}>
                        <span className="block text-[0.8125rem] leading-snug font-semibold break-words">{copy.step || (copy.last ? "The result" : "What you did")}</span>
                        {copy.detail && <span className="xp-flow-detail mt-1 block text-[0.8125rem] leading-snug">{copy.detail}</span>}
                        {copy.mine && <MineMark />}
                      </div>
                    </div>
                  ) : null}
                </DragOverlay>
              )}
            </div>,
            look,
          )}
      </DndContext>
      <IssueNote id="flow-issue" text={issue} />
    </div>
  );
}
