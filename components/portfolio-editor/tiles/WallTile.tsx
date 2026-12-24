"use client";

import "../css/wall.css";
import { Component, isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode, type RefObject } from "react";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { ArrowLeft, ArrowRight, ChartNoAxesColumn, EyeOff, GripVertical, Hash, Image, MoreHorizontal, Quote, SquareArrowOutUpRight, Type, Undo2, X } from "lucide-react";
import { useAtom } from "@/components/exhbt-editor/atom";
import type { TileProject, TileProps, WallSlot } from "@/components/portfolio/tiles/tile-ctx";
import { Button } from "@/components/ui/Button";
import type { TileShows, TileSize } from "@/lib/tiles/hang";
import { capFor, showing } from "@/lib/tiles/lay";
import { pageGlass, useUnderBar } from "../bar/under";
import { advertsOrder, overruled, removePick } from "../jobs/drafts";
import { J } from "../jobs/words";
import { useGoTo } from "../leaving";
import { usePortfolioApi, usePortfolioData, usePortfolioJob, usePortfolioUndo, useRuntime } from "../runtime";
import { hideTile } from "../sections/arrange";
import { useCoarse } from "../sections/ToolRow";
import { W } from "../sections/words";
import { useArranged } from "./arranged";
import { glide } from "./glide";
import { AT_FOOT, handOf, tileEl, type Hand } from "./hand";
import { H } from "./hand-words";
import { placeOver, type Over } from "./over";
import type { WallPage } from "./trying";

/*
 * A tile of the wall in the editor (decision 0050): the tile as the page draws it, and laid over it, taking no room, what
 * shapes it. At rest that is a dashed line round it and nothing else. Pressed, it has its tools: its size, what it shows,
 * its place, and More; a corner to pull and, under a finger, a handle to drag it by. What each does is hand.ts's.
 *
 * On a wide window the tools stand on the tile's top edge. Under 1,180 pixels they are at the foot of the screen, over
 * the buttons that are for the whole wall. Both are in the tile's own item in the list, so Tab goes from a tile to its tools and
 * on to the next tile; at the foot they are popovers, which the page's own boxes can't cut or move.
 */

/** What the page draws a tile with, for as long as it is the same by value: the wall is drawn again on every change, a tile only when it is one of the changed. */
function useSteady(child: ReactNode): ReactNode {
  const last = useRef<ReactElement<TileProps> | null>(null);
  if (!isValidElement<TileProps>(child)) return child;
  const was = last.current;
  const alike = (k: keyof TileProps) => {
    const [a, b] = [was!.props[k], child.props[k]];
    if (Object.is(a, b)) return true;
    // The wall makes these afresh each time: the project's by its parts, which are kept, and the places by value.
    return k === "tile" ? sameParts(was!.props.tile, child.props.tile) : (k === "wide" || k === "phone" || k === "pair") && JSON.stringify(a) === JSON.stringify(b);
  };
  if (was && was.type === child.type && ([...new Set([...Object.keys(was.props), ...Object.keys(child.props)])] as (keyof TileProps)[]).every(alike)) return was;
  last.current = child;
  return child;
}

const sameParts = (a: TileProject, b: TileProject) => ([...new Set([...Object.keys(a), ...Object.keys(b)])] as (keyof TileProject)[]).every((k) => Object.is(a[k], b[k]));

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (fn) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Where a tile stood just before the page changed, for the way to its new place (glide.ts). React gives that moment to a class alone. */
class Glides extends Component<{ of: RefObject<HTMLElement | null>; at: string; children: ReactNode }> {
  getSnapshotBeforeUpdate(): DOMRect | null {
    return this.props.of.current?.getBoundingClientRect() ?? null;
  }
  componentDidUpdate(before: { at: string }, _: unknown, from: DOMRect | null): void {
    if (from && this.props.of.current) glide(this.props.of.current, from, before.at !== this.props.at);
  }
  render(): ReactNode {
    return this.props.children;
  }
}

export function WallTile({ page, slot, children }: { page: WallPage; slot: WallSlot; children: ReactNode }): ReactNode {
  const { id, index, count, title, size } = slot;
  const hand = handOf(useRuntime());
  const data = usePortfolioData();
  const { live } = useArranged();
  const li = useRef<HTMLLIElement>(null);
  const chosen = useAtom(hand.chosen, (c) => c?.id === id && c.page === page);
  const carried = useAtom(hand.carried, (c) => (c?.id === id && c.page === page ? c.kind : null));
  const drawn = useSteady(children);
  const tile = isValidElement<Partial<TileProps>>(children) ? children.props.tile : undefined;
  const has = tile?.has;
  const steps = tile?.work.steps.length ?? 0;

  useLayoutEffect(() => {
    hand.know(data);
    hand.tell(id, { title, has: has ?? ["words"], steps });
  }, [hand, data, id, title, has, steps]);
  // Asked a moment later: React's development build takes every part off and puts it back once.
  useEffect(() => () => queueMicrotask(() => tileEl(id) ?? hand.gone(page, id)), [hand, page, id]);

  const onKey = (e: KeyboardEvent<HTMLLIElement>) => {
    // What a menu or a sheet of its own is asked is not the tile's.
    if (!e.currentTarget.contains(e.target as Node) || (e.target as HTMLElement).closest("[role=menu], dialog")) return;
    if (!hand.onKey(page, id, e)) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const down = (part: "cover" | "corner" | "grip") => (e: PointerEvent) => hand.down(page, id, part, e.nativeEvent);

  return (
    <Glides of={li} at={JSON.stringify([index, size, slot.wide, slot.phone])}>
      <li
        ref={li}
        data-card={id}
        data-wall-tile={id}
        data-tile-frame={id}
        data-pick-frame={page === null ? undefined : id}
        data-away={carried ? (carried === "keys" ? "keys" : "hand") : undefined}
        className={`${slot.className} pe-wall-tile`.trim()}
        style={slot.style}
        onKeyDownCapture={onKey}
      >
        {drawn}
        {carried && carried !== "keys" && (
          <span aria-hidden className="pe-wall-spot">
            {H.sizeTip(size, true)}
          </span>
        )}
        {/* The editor finds a part's first button by this name, to give it the focus (runtime-core.ts, OwnerParts.tsx). */}
        <div data-pe-tools="wall" className="contents">
          <button
            type="button"
            data-wall-cover
            className="pe-wall-cover"
            aria-label={H.tile(title, size, index + 1, count)}
            aria-pressed={chosen}
            onPointerDown={down("cover")}
            onDragStart={(e) => e.preventDefault()}
            onClick={() => hand.pressed() && hand.choose(page, chosen ? null : id)}
          />
          {chosen && <Shaping hand={hand} page={page} slot={slot} has={has ?? ["words"]} cap={capFor(has ?? ["words"], steps)} down={down} />}
        </div>
        {page === null && !live(id) && (
          <span className="pe-chip" data-pe-chip="draft" title={W.draftTip}>
            {W.draft}
          </span>
        )}
      </li>
    </Glides>
  );
}

type ShapingProps = { hand: Hand; page: WallPage; slot: WallSlot; has: readonly TileShows[]; /** The largest it can be. */ cap: TileSize; down(part: "corner" | "grip"): (e: PointerEvent) => void };

function Shaping({ hand, page, slot, has, cap, down }: ShapingProps): ReactNode {
  const foot = useMedia(AT_FOOT);
  const coarse = useCoarse();
  const tools = useRef<HTMLDivElement>(null);
  const bench = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ tools: Over | null; handle: Over | null } | null>(null);
  const { size, wide, phone } = slot;

  // A press anywhere else puts the tools away. A click, so that a finger can scroll the page and keep them.
  useEffect(() => {
    const away = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (hand.pressed() && t.isConnected && !t.closest("[data-wall-tile], dialog, [popover], [data-astryx-layer-root], [data-bar]")) hand.choose(page, null);
    };
    document.addEventListener("click", away);
    return () => document.removeEventListener("click", away);
  }, [hand, page]);

  // At the foot both are in the browser's top layer, the tile's tools over the tray. A tile that changes places is put back in the page, which closes them, so they are opened after every draw.
  useLayoutEffect(() => {
    onTop(bench.current);
    onTop(tools.current);
  });

  // The tools and the handle stand on the tile's top edge, where they cover no words.
  const spot = JSON.stringify([slot.index, size, wide, phone, slot.shows, foot, coarse]);
  useLayoutEffect(() => {
    // By the tools' own place in the page: a tile that is drawn with its tools already up hasn't been handed over by React yet.
    const el = tools.current?.closest<HTMLElement>("[data-wall-tile]");
    if (!el) return;
    const run = () => {
      const next = { tools: placeOver(el, foot ? null : tools.current), handle: placeOver(el, handle.current) };
      setAt((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    run();
    const watch = new ResizeObserver(run);
    watch.observe(el);
    return () => watch.disconnect();
  }, [spot, foot]);

  return (
    <>
      <span aria-hidden data-wall-corner className="pe-wall-corner" onPointerDown={down("corner")} />
      {(coarse || foot) && <span aria-hidden data-wall-handle ref={handle} className="pe-wall-handle" style={at?.handle ? spotStyle(at.handle) : undefined} onPointerDown={down("grip")} />}
      <Tools hand={hand} page={page} slot={slot} has={has} cap={cap} foot={foot} coarse={coarse} at={at?.tools ?? null} of={tools} down={down("grip")} />
      <Bench hand={hand} page={page} of={bench} />
    </>
  );
}
const spotStyle = (o: Over): CSSProperties => ({ left: `${o.x}px`, top: `${o.y}px` });

const onTop = (el: HTMLElement | null) => {
  if (el?.popover && typeof el.showPopover === "function" && !el.matches(":popover-open")) el.showPopover();
};

const SEE: Record<TileShows, typeof Hash> = { graph: ChartNoAxesColumn, picture: Image, number: Hash, quote: Quote, words: Type };
/** A size as a part of the wall: what of a square it fills. */
const FILLS: Record<TileSize, [number, number]> = { 1: [6, 6], 2: [8, 12], 3: [13, 12], 4: [17, 17] };
const SizeSign = ({ z }: { z: TileSize }) => (
  <svg aria-hidden width={21} height={21} viewBox="0 0 21 21">
    <rect x={1} y={1} width={19} height={19} rx={3.5} fill="none" stroke="currentColor" strokeWidth={1.4} opacity={0.55} />
    <rect x={2} y={2} width={FILLS[z][0]} height={FILLS[z][1]} rx={2} fill="currentColor" />
  </svg>
);
const icon = (Icon: typeof Hash) => <Icon aria-hidden size={18} strokeWidth={2} />;

function Tools({ hand, page, slot, has, cap, foot, coarse, at, of, down }: { hand: Hand; page: WallPage; slot: WallSlot; has: readonly TileShows[]; cap: TileSize; foot: boolean; coarse: boolean; at: Over | null; of: RefObject<HTMLDivElement | null>; down(e: PointerEvent): void }): ReactNode {
  const { id, title, size } = slot;
  const under = useUnderBar(of);
  const goTo = useGoTo();
  const api = usePortfolioApi();
  const Sees = SEE[slot.shows];
  const off = () => {
    const next = nextTile(id);
    if (page === null) {
      api.change((s) => hideTile(s, id), W.hid(title));
      api.say(W.saidHid(title));
    } else {
      api.changeJob(page, (d) => removePick(d, id), J.removed(title));
      api.say(J.saidRemoved(title));
    }
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(next ?? (page === null ? "[data-hidden-row] button" : '[data-pe-add="pick"] button'))?.focus()));
  };

  return (
    <div
      ref={of}
      popover={foot ? "manual" : undefined}
      data-wall-tools
      data-foot={foot ? "" : undefined}
      data-placed={foot || at ? "" : undefined}
      className={`pe-wall-tools ${foot ? "" : `${pageGlass("glass-clear", under)}${under ? "" : " glass-behind glass-pill"}`}`}
      style={!foot && at ? spotStyle(at) : undefined}
    >
      <Toolbar
        label={H.tools(title)}
        size={coarse || foot ? "md" : "sm"}
        gap={0.5}
        className="pe-tools-row"
        startContent={
          <>
            {!foot && <IconButton data-act="grip" className="pe-grip" variant="ghost" label={H.grip} tooltip={H.grip} icon={icon(GripVertical)} onPointerDown={down} />}
            <span role="radiogroup" aria-label={H.sizes} className="pe-wall-sizes">
              {([1, 2, 3, 4] as const).map((z) => {
                const can = z <= cap;
                return (
                  <IconButton
                    key={z}
                    data-size={z}
                    variant="ghost"
                    role="radio"
                    aria-checked={z === size}
                    aria-disabled={can ? undefined : true}
                    label={H.size(z, showing(has, z, slot.shows), can)}
                    tooltip={H.sizeTip(z, can)}
                    icon={<SizeSign z={z} />}
                    onClick={() => hand.resize(page, id, z)}
                  />
                );
              })}
            </span>
            <Button data-act="see" className="pe-wall-see" variant="ghost" size={coarse || foot ? "md" : "sm"} label={H.seeName(slot.shows)} onClick={() => hand.see(page, id)}>
              {icon(Sees)} <span className="pe-wall-word">{H.see[slot.shows]}</span>
            </Button>
            <IconButton data-act="up" variant="ghost" label={H.earlier} tooltip={H.earlier} icon={icon(ArrowLeft)} onClick={() => hand.shift(page, id, -1)} />
            <IconButton data-act="down" variant="ghost" label={H.later} tooltip={H.later} icon={icon(ArrowRight)} onClick={() => hand.shift(page, id, 1)} />
            <DropdownMenu
              className="glass-look"
              hasChevron={false}
              alignment="end"
              items={[
                { id: "open", label: W.open(title), icon: <SquareArrowOutUpRight aria-hidden size={16} />, onClick: () => goTo(`/exhbts/${id}/edit`) },
                page === null ? { id: "hide", label: W.hide(title), icon: <EyeOff aria-hidden size={16} />, onClick: off } : { id: "remove", label: J.remove(title), icon: <X aria-hidden size={16} />, onClick: off },
              ]}
              renderTrigger={(p) => <IconButton {...p} data-act="more" variant="ghost" label={H.more(title)} tooltip={H.more(title)} icon={icon(MoreHorizontal)} />}
            />
          </>
        }
      />
    </div>
  );
}

/** The cover of the tile that takes this one's place when it goes. */
function nextTile(id: string): string | null {
  const all = [...(tileEl(id)?.parentElement?.querySelectorAll<HTMLElement>(":scope > [data-wall-tile]") ?? [])].map((t) => t.dataset.wallTile!);
  const next = all[all.indexOf(id) + 1] ?? all[all.indexOf(id) - 1];
  return next ? `[data-wall-tile="${CSS.escape(next)}"] [data-wall-cover]` : null;
}

/** What is for the whole wall: other sizes for every project, the advert's own order on a page for a job, Undo and Done. Over it, for a moment, what the last press did. */
function Bench({ hand, page, of }: { hand: Hand; page: WallPage; of: RefObject<HTMLDivElement | null> }): ReactNode {
  const { label } = usePortfolioUndo();
  return (
    <div ref={of} popover="manual" data-wall-bench role="group" aria-label={H.bench} className="pe-wall-bench glass-bar glass-look">
      <Said hand={hand} />
      <Button variant="ghost" size="sm" onClick={() => hand.rehang(page)}>
        {H.rehang}
      </Button>
      {page !== null && <Advert hand={hand} page={page} />}
      <Button variant="ghost" size="sm" label={H.undoFor(label)} aria-disabled={label ? undefined : true} onClick={hand.undo}>
        <Undo2 aria-hidden size={16} strokeWidth={2.25} />
        {H.undo}
      </Button>
      <Button
        variant="primary"
        className="glass-mint"
        size="sm"
        onClick={() => {
          const id = hand.chosen.get()?.id;
          hand.choose(page, null);
          if (id) tileEl(id)?.querySelector<HTMLElement>("[data-wall-cover]")?.focus({ preventScroll: true });
        }}
      >
        {H.done}
      </Button>
    </div>
  );
}

/** Said aloud by the editor's own live region; these are the same words for the eye. */
function Said({ hand }: { hand: Hand }): ReactNode {
  const { text, on } = useAtom(hand.note);
  return (
    <span aria-hidden data-wall-note data-on={on ? "" : undefined} className="pe-wall-note">
      {text}
    </span>
  );
}

function Advert({ hand, page }: { hand: Hand; page: string }): ReactNode {
  const api = usePortfolioApi();
  const matched = usePortfolioData().jobPages.links.find((l) => l.id === page)?.matched;
  const draft = usePortfolioJob(page);
  const changed = useMemo(() => Boolean(draft && overruled(draft, matched)), [draft, matched]);
  if (!matched || !changed) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        hand.still(() => api.changeJob(page, (d) => advertsOrder(d, matched), J.putBack));
        hand.say(J.saidPutBack);
      }}
    >
      {J.advertsOrder}
    </Button>
  );
}
