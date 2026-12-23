"use client";

import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { closestCenter, DndContext, DragOverlay, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS as Dnd } from "@dnd-kit/utilities";
import { IconButton } from "@astryxdesign/core/IconButton";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { usePhone } from "@/components/exhbt-editor/phone/usePhone";
import type { JobPickSlot } from "@/components/portfolio/job-ctx";
import type { JobPageData } from "@/components/portfolio/JobLinkView";
import { ProjectCard } from "@/components/portfolio/PortfolioHome";
import { LiftedPick } from "@/components/portfolio/themes/pages-lazy";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { ItemMore, type ItemAction } from "../phone/ItemMore";
import { useOfferUndo } from "../phone/PhoneUndo";
import { usePortfolioApi, useRuntime } from "../runtime";
import { announcementsFor, DraggingContext, EASE, gripAttributes, MOVE_MS, useDragSensors, useReducedMotion } from "../sections/drag";
import { placeTile, useSpot } from "../sections/place";
import { refocus } from "../sections/SectionFrame";
import { ToolRow } from "../sections/ToolRow";
import { movePick, removePick } from "./drafts";
import { J } from "./words";

/*
 * The picks of a job link's page, arranged where they sit: the editor's own drag (dnd-kit, with the sensors,
 * the timing and the announcements the sections and tiles use: sections/drag.ts), and on each pick a corner
 * toolbar (the grip, Move up, Move down, Take out), or on a phone the grip and one More. A move or a drop
 * writes the link's draft through `changeJob`, as a step Undo can take back.
 *
 * The order the page draws is the live picks' (a pick that is no longer live is not on the employer's page,
 * so it is not on the board: the owner sees it after the last pick, to take out). A move goes to the place of
 * the pick it passes, so a pick that is not drawn keeps its place among the rest.
 */

type Board = { jobId: string; ids: string[]; title(id: string): string };
const BoardContext = createContext<Board | null>(null);

function useBoard(): Board {
  const b = useContext(BoardContext);
  if (!b) throw new Error("A pick's frame needs its board (jobs/PickBoard.tsx).");
  return b;
}

/** The place in the draft of the drawn pick `by` places from `id`, or -1 when there is none. */
function placeBy(rt: ReturnType<typeof useRuntime>, jobId: string, ids: readonly string[], id: string, by: -1 | 1): number {
  const other = ids[ids.indexOf(id) + by];
  if (!other) return -1;
  return (rt.jobs.get()[jobId]?.picks ?? []).findIndex((p) => p.exhbtId === other);
}

export function PickBoard({ jobId, items, theme, children }: { jobId: string; items: JobPageData["items"]; theme: PortfolioTheme; children: ReactNode }): ReactNode {
  const api = usePortfolioApi();
  const rt = useRuntime();
  const sensors = useDragSensors();
  const phone = usePhone();
  const offerUndo = useOfferUndo();
  const reduced = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  const dragging = useRef(false);
  const ids = useMemo(() => items.map((it) => it.id), [items]);
  const latest = useRef({ ids, items });
  latest.current = { ids, items };
  const board = useMemo<Board>(() => ({ jobId, ids, title: (id) => items.find((it) => it.id === id)?.project.title ?? "" }), [jobId, ids, items]);
  const announcements = useMemo(
    () =>
      announcementsFor(
        () => latest.current.ids,
        (id) => latest.current.items.find((it) => it.id === id)?.project.title ?? "",
      ),
    [],
  );

  function onStart(e: DragStartEvent) {
    dragging.current = true;
    setActive(String(e.active.id));
  }
  function onEnd({ active: a, over }: DragEndEvent) {
    dragging.current = false;
    setActive(null);
    if (!over || a.id === over.id) return;
    const id = String(a.id);
    const to = (rt.jobs.get()[jobId]?.picks ?? []).findIndex((p) => p.exhbtId === String(over.id));
    const title = board.title(id);
    const drop = () => api.changeJob(jobId, (d) => movePick(d, id, to), J.moved(title));
    // On a phone a drop gets the one-tap Undo, as the portfolio's do (phone/PhoneUndo.tsx).
    if (phone) offerUndo(drop);
    else drop();
  }
  function onCancel() {
    dragging.current = false;
    setActive(null);
  }

  const lifted = active ? items.find((it) => it.id === active) : undefined;
  return (
    <BoardContext value={board}>
      <DraggingContext value={dragging}>
        <DndContext
          id={`portfolio-editor-picks-${jobId}`}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={onStart}
          onDragEnd={onEnd}
          onDragCancel={onCancel}
          accessibility={{ announcements, screenReaderInstructions: { draggable: J.picksHelp } }}
        >
          <SortableContext items={ids} strategy={rectSortingStrategy}>
            {children}
          </SortableContext>
          {/* In the body, so its fixed place is the window's; in the look's own variables, as a container of its own. */}
          {createPortal(
            <DragOverlay dropAnimation={reduced ? null : { duration: MOVE_MS, easing: EASE }}>
              {lifted ? (
                <div {...lookAttrs(theme)} style={themeStyle(theme)} className="pe-lifted pe-lifted-tile @container text-[color:var(--pf-ink)]" data-testid="lifted-pick" inert aria-hidden>
                  {theme.parts ? <LiftedPick project={lifted.project} theme={theme} /> : <ProjectCard project={lifted.project} inert />}
                </div>
              ) : null}
            </DragOverlay>,
            document.body,
          )}
        </DndContext>
      </DraggingContext>
    </BoardContext>
  );
}

const SORTABLE = { roleDescription: "draggable project" };
const esc = (s: string) => globalThis.CSS?.escape?.(s) ?? s;

/**
 * One pick as its own <li data-card>, the item that is dragged, with the classes the page gives it, so it is
 * laid out exactly as the employer's is; its toolbar is drawn over it and takes no room.
 */
export function PickFrame({ jobId, id, index, count, title, className, style, children }: JobPickSlot & { jobId: string; children: ReactNode }): ReactNode {
  const api = usePortfolioApi();
  const rt = useRuntime();
  const phone = usePhone();
  const reduced = useReducedMotion();
  const { ids } = useBoard();
  const frame = useRef<HTMLLIElement | null>(null);
  const tools = useRef<HTMLDivElement | null>(null);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    transition: reduced ? null : { duration: MOVE_MS, easing: EASE },
    attributes: SORTABLE,
  });
  const spot = useSpot(
    frame,
    () => {
      const el = frame.current;
      const t = tools.current;
      if (!el || !t) return null;
      const list = el.closest("ol");
      const box = (el.closest("section") ?? list)?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      const neighbours = list ? [...list.children].filter((li) => li !== el) : [];
      return placeTile(el, t, box, neighbours);
    },
    [id, index, count, phone],
  );

  const at = `[data-pick-frame="${esc(id)}"]`;
  const first = index === 0;
  const last = index === count - 1;

  const move = (by: -1 | 1, act: string) => {
    const to = placeBy(rt, jobId, ids, id, by);
    if (to < 0) return;
    api.changeJob(jobId, (d) => movePick(d, id, to), J.moved(title));
    api.say(J.saidMoved(title, index + by + 1, count));
    refocus(`${at} [data-act="${act}"]`);
  };
  const remove = () => {
    const next = ids[ids.indexOf(id) + 1] ?? ids[ids.indexOf(id) - 1];
    api.changeJob(jobId, (d) => removePick(d, id), J.removed(title));
    api.say(J.saidRemoved(title));
    // The focus goes to the pick that takes its place, or to "Pick an exhbt" when none is left.
    refocus(next ? `[data-pick-frame="${esc(next)}"] [data-pe-tools] button` : '[data-pe-add="pick"] button');
  };

  const grip = (
    <IconButton
      ref={setActivatorNodeRef}
      {...gripAttributes(attributes)}
      {...listeners}
      data-act="grip"
      className="pe-grip"
      variant="ghost"
      label={J.grip(title)}
      tooltip={J.gripTip(title)}
      icon={<GripVertical aria-hidden size={18} strokeWidth={2} />}
    />
  );
  const actions: ItemAction[] = [
    { id: "up", label: J.up(title), off: first ? J.first : undefined, run: () => move(-1, "more") },
    { id: "down", label: J.down(title), off: last ? J.last : undefined, run: () => move(1, "more") },
    { id: "remove", label: J.remove(title), run: remove },
  ];

  return (
    <li
      ref={(el) => {
        frame.current = el;
        setNodeRef(el);
      }}
      data-card={id}
      data-pick-frame={id}
      className={`${className} pe-frame pe-tile pe-pick`}
      data-dragging={isDragging ? "true" : undefined}
      style={{ ...style, transform: Dnd.Translate.toString(transform), transition: transition ?? undefined }}
    >
      {children}
      <ToolRow ref={tools} spot={spot} kind="tile" label={J.pickTools(title)}>
        {phone ? (
          <>
            {grip}
            <ItemMore name={title} actions={actions} />
          </>
        ) : (
          <>
            {grip}
            <IconButton data-act="up" variant="ghost" label={J.up(title)} tooltip={first ? J.first : J.up(title)} isDisabled={first} onClick={() => move(-1, "up")} icon={<ArrowUp aria-hidden size={16} strokeWidth={2} />} />
            <IconButton data-act="down" variant="ghost" label={J.down(title)} tooltip={last ? J.last : J.down(title)} isDisabled={last} onClick={() => move(1, "down")} icon={<ArrowDown aria-hidden size={16} strokeWidth={2} />} />
            <IconButton data-act="remove" variant="ghost" label={J.remove(title)} tooltip={J.removeTip} onClick={remove} icon={<X aria-hidden size={16} strokeWidth={2.25} />} />
          </>
        )}
      </ToolRow>
    </li>
  );
}
