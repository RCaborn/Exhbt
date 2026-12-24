"use client";

import "../css/phone.css";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "@astryxdesign/core/IconButton";
import { ArrowDown, ArrowUp, Eye, EyeOff, LayoutGrid, MoreHorizontal, Scaling, SquareArrowOutUpRight, Star, StarOff, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { usePortfolioApi, usePortfolioUi } from "../runtime";
import { Sheet } from "../ui/Sheet";
import { useOfferUndo } from "./PhoneUndo";

/*
 * On a phone, a section's or a tile's one 44px "More" button in place of its toolbar (decision 0031,
 * "On a phone"; brief I, step 1): F's frames draw it beside the grip where `usePhone()` is true. It opens
 * a sheet (E's `Sheet`, named "item", the whole screen on a phone) of the actions the frame gives it, in
 * their order, each a 44px row with its name. An action that is `off` stays in the list, dimmed, with its
 * reason under its name and read out with it (aria-disabled, so it keeps the focus and is not skipped).
 *
 * After an action the sheet closes and the focus goes back to this button; after Remove or Hide, whose
 * part has gone from the page, to the More of the part that took its place. Closed with nothing done
 * (Escape, its close button, a press outside it), the sheet gives the focus back to this button too:
 * it is the trigger `open` is given, which takes the focus before the sheet opens, Safari included
 * (runtime-core.ts, takeFocus). The frame's action says
 * what happened in the live region; a move, a remove or a hide also offers a one-tap Undo
 * (PhoneUndo.tsx), since under 48rem the bar keeps its Undo in the menu.
 */

export type ItemAction = {
  id: "up" | "down" | "remove" | "star" | "unstar" | "hide" | "show" | "open" | "size" | "rehang";
  label: string;
  /** Why it is off, read out and shown. */ off?: string;
  run(): void;
};

/** The words the button and the sheet draw. */
export const MORE = {
  button: (name: string) => `More for ${name}`,
  title: (name: string) => name,
  subtitle: "Choose what to do with it.",
};

const ICON: Record<ItemAction["id"], typeof ArrowUp> = {
  up: ArrowUp,
  down: ArrowDown,
  remove: X,
  star: Star,
  unstar: StarOff,
  hide: EyeOff,
  show: Eye,
  open: SquareArrowOutUpRight,
  size: Scaling,
  rehang: LayoutGrid,
};

/** The actions that take their part off the page: the focus then goes to the next part's More. */
const GOES: ReadonlySet<ItemAction["id"]> = new Set(["remove", "hide"]);
/** The actions a phone's one-tap Undo is offered after. */
const UNDOABLE: ReadonlySet<ItemAction["id"]> = new Set(["up", "down", "remove", "hide", "star", "unstar"]);

/** Every kind of frame a More is drawn in: a section's, a tile's, and a pick's on a job link's page (jobs/PickFrame.tsx). */
const FRAMES = "[data-section-frame], [data-tile-frame], [data-pick-frame]";
const KINDS = ["data-section-frame", "data-tile-frame", "data-pick-frame"] as const;
const kindOf = (f: HTMLElement) => KINDS.find((k) => f.hasAttribute(k))!;

/** The frame this More is in (a section's, a tile's or a pick's), its kind's selector, and the one after or before it. */
function nextMore(button: HTMLElement | null): (() => HTMLElement | null) | null {
  const own = button?.closest<HTMLElement>(FRAMES);
  if (!own) return null;
  const sel = `[${kindOf(own)}]`;
  const all = [...document.querySelectorAll<HTMLElement>(sel)].filter((f) => f.querySelector('[data-act="more"]'));
  const i = all.indexOf(own);
  const after = all.slice(i + 1).map(keyOf);
  const before = all.slice(0, i).reverse().map(keyOf);
  const find = (k: string) => document.querySelector<HTMLElement>(`${k} [data-act="more"]`);
  return () => {
    for (const k of [...after, ...before]) {
      const b = find(k);
      if (b) return b;
    }
    return null;
  };
}

const esc = (s: string) => globalThis.CSS?.escape?.(s) ?? s;
const keyOf = (f: HTMLElement) => {
  const kind = kindOf(f);
  return `[${kind}="${esc(f.getAttribute(kind)!)}"]`;
};

/** After the sheet's own focus return and the frame's (each a frame later): the focus where it belongs. */
function afterAll(fn: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(fn)));
}

export function ItemMore({ name, actions }: { name: string; actions: ItemAction[] }): ReactNode {
  const api = usePortfolioApi();
  const button = useRef<HTMLButtonElement | null>(null);
  // Every section and tile draws a sheet named "item": this one opens only when its own More was pressed.
  const [mine, setMine] = useState(false);
  const open = usePortfolioUi((u) => u.sheet === "item");
  // Closed from anywhere (Escape, the scrim, its close button): it is no longer this one's.
  useEffect(() => {
    if (!open) setMine(false);
  }, [open]);
  // The sheet is drawn only while this More is in use, and a moment after, while it slides away: a page
  // has one More per section and tile, and a closed Drawer each drawn again on every key cost a phone
  // about half of a keystroke's time (brief I's typing profile).
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (mine) return setHeld(true);
    const t = setTimeout(() => setHeld(false), 450);
    return () => clearTimeout(t);
  }, [mine]);
  // The sheet is drawn at the editor's root, not in the frame: a move puts the frame's node back in the
  // page, and a dialog moved while it closes stays on the screen, empty.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHost(button.current?.closest<HTMLElement>('[data-editor="portfolio"]') ?? document.body);
  }, []);
  const id = useId();
  const offerUndo = useOfferUndo();

  const act = (a: ItemAction) => {
    if (a.off) return api.say(a.off);
    // Worked out before the part goes: its frame is still on the page now.
    const next = GOES.has(a.id) ? nextMore(button.current) : null;
    const own = button.current?.closest<HTMLElement>(FRAMES);
    const ownKey = own ? keyOf(own) : null;
    setMine(false);
    api.close();
    if (UNDOABLE.has(a.id)) offerUndo(a.run);
    else a.run();
    if (a.id === "open") return;
    afterAll(() => {
      const target = next ? next() : ownKey ? document.querySelector<HTMLElement>(`${ownKey} [data-act="more"]`) : button.current;
      (target ?? button.current)?.focus({ preventScroll: false });
    });
  };

  return (
    <>
      <IconButton
        ref={button}
        data-act="more"
        className="pe-more"
        variant="ghost"
        label={MORE.button(name)}
        aria-haspopup="dialog"
        aria-expanded={mine && open}
        onClick={() => {
          setMine(true);
          // The button is the trigger: `open` gives it the focus before the sheet opens, as the other browsers give a
          // pressed button and Safari does not, so the sheet gives the focus back to it (runtime-core.ts, takeFocus).
          api.open("item", button.current);
        }}
        icon={<MoreHorizontal aria-hidden size={18} strokeWidth={2} />}
      />
      {host &&
        (mine || held) &&
        createPortal(
          <Sheet name="item" when={mine} title={MORE.title(name)} subtitle={MORE.subtitle}>
            <ul className="pe-item-actions" aria-label={MORE.button(name)} data-item-actions>
              {actions.map((a) => {
                const Icon = ICON[a.id];
                const why = a.off ? `${id}-${a.id}-why` : undefined;
                return (
                  <li key={a.id} data-action={a.id} data-off={a.off ? "true" : undefined}>
                    <Button
                      size="md"
                      className="pe-item-action"
                      label={a.label}
                      aria-describedby={why}
                      // Off, but still a stop for Tab and a screen reader, which reads its reason with its name.
                      {...(a.off ? ({ "aria-disabled": true, tabIndex: 0 } as object) : {})}
                      onClick={() => act(a)}
                    >
                      <Icon aria-hidden size={18} strokeWidth={2} className="shrink-0" />
                      <span className="pe-item-action-words">
                        <span>{a.label}</span>
                        {a.off && (
                          <span id={why} className="pe-item-action-why">
                            {a.off}
                          </span>
                        )}
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          </Sheet>,
          host,
        )}
    </>
  );
}
