"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS as Dnd } from "@dnd-kit/utilities";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { IconButton } from "@astryxdesign/core/IconButton";
import { EyeOff, GripVertical, MoreHorizontal, Scaling, Star } from "lucide-react";
import { usePhone } from "@/components/exhbt-editor/phone/usePhone";
import type { HomeTileSlot } from "@/components/portfolio/home-ctx";
import type { Left } from "@/lib/exhbt/numbers";
import { pageGlass, useUnderBar } from "../bar/under";
import { useGoTo } from "../leaving";
import { ItemMore, type ItemAction } from "../phone/ItemMore";
import { usePortfolioApi, usePortfolioData, usePortfolioState, useRuntime } from "../runtime";
import { hideTile, moveTile, setStar } from "../sections/arrange";
import { EASE, gripAttributes, MOVE_MS, useReducedMotion } from "../sections/drag";
import { placeRow, placeTile, useSpot } from "../sections/place";
import { refocus } from "../sections/SectionFrame";
import { ToolRow } from "../sections/ToolRow";
import { W } from "../sections/words";
import { useShownLook } from "../home";
import { useArranged } from "./arranged";
import { draftState, DraftTick } from "./DraftBadge";
import { unhung } from "./first";
import { handOf } from "./hand";
import { H } from "./hand-words";
import { useTileNodes } from "./TileBoard";

/*
 * An exhbt on the editing page (brief F, step 4). The whole card or row opens the exhbt in its editor
 * (a link laid over it, so the toolbar beside it stays its own control); over its corner, the owner's
 * controls: the star (it goes in the band), Hide, the grip, and More with Move up and Move down. On
 * Free, where nothing can be published, a "Draft" chip over its top edge says only its owner sees it;
 * it is still arranged (the server's rule). An AI draft with something left to check says so beside it, and a
 * card wears a dashed line until nothing is (decision 0048; DraftBadge.tsx).
 *
 * In the band, the exhbt is not dragged (the band is not a drop target) and its star and Hide are on the
 * band's own section toolbar (SectionFrame.tsx), so the corner holds one toolbar.
 *
 * The page puts it inside the card's <li>, and the card is `h-full`: the frame passes the height through.
 */
export function TileFrame(props: HomeTileSlot & { children: ReactNode }): ReactNode {
  return props.where === "band" ? <BandTile {...props} /> : <WorkTile {...props} />;
}

/** `band`: in the coloured band the chip is glass; over a card's edge it lies on the page's own ground, and is solid. */
function Chip({ band, kind, title, children }: { band: boolean; kind: "draft" | "left"; title?: string; children: ReactNode }): ReactNode {
  const chip = useRef<HTMLSpanElement>(null);
  const under = useUnderBar(chip);
  return (
    <span ref={chip} className={band ? `pe-chip ${pageGlass("glass-bar", under)}` : "pe-chip"} data-pe-chip={kind} title={title}>
      {children}
    </span>
  );
}

/**
 * "Draft", and on an AI draft with checks (decision 0048) what is left beside it: how many numbers, or that it hasn't been
 * read, or a tick. In words, because the corner holds the tile's tools and there is no link here to explain a bare number.
 */
function DraftChips({ band = false, left }: { band?: boolean; left: Left | null }): ReactNode {
  const draft = (
    <Chip band={band} kind="draft" title={W.draftTip}>
      {W.draft}
    </Chip>
  );
  if (!left) return draft;
  const state = draftState(left);
  return (
    <div className="pe-chips" data-owner="draft" data-draft={state}>
      {draft}
      {state === "done" ? (
        <DraftTick className="" />
      ) : (
        <Chip band={band} kind="left">
          {state === "numbers" ? W.numbersToCheck(left.numbers) : W.readThrough}
        </Chip>
      )}
    </div>
  );
}

function BandTile({ id, children }: HomeTileSlot & { children: ReactNode }): ReactNode {
  const arranged = useArranged();
  const title = arranged.title(id);
  return (
    <div className="pe-tile pe-tile-band" data-tile-frame={id}>
      {children}
      <Link href={`/exhbts/${id}/edit`} className="pe-open" aria-label={W.open(title)} data-pe-open />
      {!arranged.live(id) && <DraftChips band left={arranged.left(id)} />}
    </div>
  );
}

function WorkTile({ id, where, index, count, children }: HomeTileSlot & { children: ReactNode }): ReactNode {
  const api = usePortfolioApi();
  const { isPublic } = usePortfolioData().builder.plan;
  const phone = usePhone();
  const goTo = useGoTo();
  const reduced = useReducedMotion();
  const arranged = useArranged();
  const nodes = useTileNodes();
  nodes?.set(id, children);
  const frame = useRef<HTMLDivElement | null>(null);
  const tools = useRef<HTMLDivElement | null>(null);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    transition: reduced ? null : { duration: MOVE_MS, easing: EASE },
    attributes: { roleDescription: "draggable project" },
  });
  const spot = useSpot(
    frame,
    () => {
      const el = frame.current;
      const t = tools.current;
      if (!el || !t) return null;
      const list = el.closest("ul, ol");
      const wrap = el.closest("[data-section]") ?? list;
      const box = wrap?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      const pad = wrap ? parseFloat(getComputedStyle(wrap).paddingRight) || 0 : 0;
      const bounds = new DOMRect(box.left, box.top, box.width - pad, box.height);
      const neighboursOf = (f: HTMLElement) => (list ? [...list.children].filter((li) => !li.contains(f)) : []);
      if (where !== "row") return placeTile(el, t, bounds, neighboursOf(el));
      const rows = list ? [...list.querySelectorAll<HTMLElement>(":scope > li > [data-tile-frame]")] : [el];
      return placeRow(el, t, bounds, rows, neighboursOf);
    },
    [id, index, count, phone, where],
  );

  const title = arranged.title(id);
  const left = arranged.left(id);
  const at = `[data-tile-frame="${CSS_ESCAPE(id)}"]`;
  const first = index === 0;
  const last = index === count - 1;

  const move = (by: -1 | 1) => {
    const { work, known } = arranged;
    const to = work.indexOf(id) + by;
    api.change((s) => moveTile(s, work, known, id, to), W.movedTile(title));
    api.say(W.saidMoved(title, to + 1, work.length));
    refocus(`${at} [data-act="more"]`);
  };
  const star = () => {
    api.change((s) => setStar(s, id, true), W.starred(title));
    api.say(W.saidStarred(title));
    refocus(`[data-section-frame="featured"] [data-act="star"]`);
  };
  const hide = () => {
    const { work } = arranged;
    const next = work[work.indexOf(id) + 1] ?? work[work.indexOf(id) - 1];
    api.change((s) => hideTile(s, id), W.hid(title));
    api.say(W.saidHid(title));
    refocus(next ? `[data-tile-frame="${CSS_ESCAPE(next)}"] [data-pe-tools] button` : `[data-hidden-row] [data-show="${CSS_ESCAPE(id)}"]`);
  };

  const grip = (
    <IconButton
      ref={setActivatorNodeRef}
      {...gripAttributes(attributes)}
      {...listeners}
      data-act="grip"
      className="pe-grip"
      variant="ghost"
      label={W.grip(title)}
      tooltip={W.gripTip(title)}
      icon={<GripVertical aria-hidden size={18} strokeWidth={2} />}
    />
  );

  // Where tiles are offered and nothing is hung yet, asking for a size hangs the page.
  const sizes = useSizes();
  const size = sizes && (() => sizes(id));
  const actions: ItemAction[] = [
    ...(size ? [{ id: "size" as const, label: H.changeSize, run: size }] : []),
    { id: "open", label: W.open(title), run: () => goTo(`/exhbts/${id}/edit`) },
    { id: "star", label: W.star(title), run: star },
    { id: "hide", label: W.hide(title), run: hide },
    { id: "up", label: W.tileUp, off: first ? W.tileFirst : undefined, run: () => move(-1) },
    { id: "down", label: W.tileDown, off: last ? W.tileLast : undefined, run: () => move(1) },
  ];

  return (
    <div
      ref={(el) => {
        frame.current = el;
        setNodeRef(el);
      }}
      className={`pe-frame pe-tile pe-tile-${where}`}
      data-tile-frame={id}
      data-dragging={isDragging ? "true" : undefined}
      data-dashed={where === "card" && left && draftState(left) !== "done" ? "" : undefined}
      style={{ transform: Dnd.Translate.toString(transform), transition: transition ?? undefined }}
    >
      {children}
      <Link href={`/exhbts/${id}/edit`} className="pe-open" aria-label={W.open(title)} data-pe-open />
      {!arranged.live(id) && <DraftChips left={left} />}
      <ToolRow ref={tools} spot={spot} kind="tile" label={W.tileTools(title)}>
        {phone ? (
          <>
            {grip}
            <ItemMore name={title} actions={actions} />
          </>
        ) : (
          <>
            <IconButton data-act="star" variant="ghost" aria-pressed={false} label={W.star(title)} tooltip={W.starTip} onClick={star} icon={<Star aria-hidden size={16} strokeWidth={2} />} />
            <IconButton data-act="hide" variant="ghost" label={W.hide(title)} tooltip={isPublic ? W.hideTip : W.hideTipPrivate} onClick={hide} icon={<EyeOff aria-hidden size={16} strokeWidth={2} />} />
            {size && <IconButton data-act="size" variant="ghost" label={`${H.changeSize}: ${title}`} tooltip={H.changeSize} onClick={size} icon={<Scaling aria-hidden size={16} strokeWidth={2} />} />}
            {grip}
            <DropdownMenu
              className="glass-look"
              hasChevron={false}
              alignment="end"
              items={[
                { id: "up", label: W.tileUp, description: first ? W.tileFirst : undefined, isDisabled: first, onClick: () => move(-1) },
                { id: "down", label: W.tileDown, description: last ? W.tileLast : undefined, isDisabled: last, onClick: () => move(1) },
              ]}
              renderTrigger={(p) => <IconButton {...p} data-act="more" variant="ghost" label={W.tileMore(title)} tooltip={W.tileMore(title)} icon={<MoreHorizontal aria-hidden size={16} strokeWidth={2} />} />}
            />
          </>
        )}
      </ToolRow>
    </div>
  );
}

/** The way to a page's first sizes, on a page that could have them and hasn't: null anywhere else. */
export function useSizes(): ((id?: string) => void) | null {
  const rt = useRuntime();
  const data = usePortfolioData();
  const offered = usePortfolioState(unhung);
  const parts = useShownLook().parts;
  return offered && parts ? (id) => handOf(rt).start(data, id) : null;
}

const CSS_ESCAPE = (s: string) => globalThis.CSS?.escape?.(s) ?? s;
