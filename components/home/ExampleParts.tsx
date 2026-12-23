"use client";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Item } from "@astryxdesign/core/Item";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Button } from "@/components/ui/Button";
import { Dock } from "./Dock";
import "./example-parts.css";

/*
 * The example exhbt beside the list of its parts, on Home and on What is an exhbt (decision 0036).
 *
 * The press. Beside the picture the list's own rows are the choices (ExampleChoices). Where the section is stacked,
 * the list stays as it is and a row of pills in a glass dock over the picture chooses (ExamplePicture, Dock). The chosen part wears an
 * ink outline (ExampleMark) round the elements example-parts.css names for it. Until someone points, the first part
 * is marked. Every press of a row or a pill, the chosen one's too, also brings its part into sight at once: Home's
 * cropped window on a phone scrolls to it, and the page moves only as far as it must. The choices are for the screen;
 * print shows the list.
 *
 * The scroll is example-parts.css. data-assemble turns it on the first time the picture is out of sight, so nothing
 * changes as the page loads; without script it never turns on and the picture is whole.
 */

export type ExamplePart = {
  id: string;
  name: string;
  body: string;
  /** Named in the list but not drawn in this example (the made-up example leaves the link to the work out). */
  off?: boolean;
};

type Parts = {
  page: "home" | "guide";
  parts: ExamplePart[];
  chosen: string;
  /** Someone has chosen a part. Until then the first part is marked but arrives with the others. */
  pointed: boolean;
  /** How many times someone has pressed a choice: each press brings the chosen part into sight. */
  shown: number;
  choose: (id: string) => void;
};

/** Read only inside <ExampleParts>. */
const PartsContext = createContext<Parts>(null!);

/** The element round the list and the picture (the section's grid), so the page's markup inside it is unchanged. */
export function ExampleParts({ page, parts, className, children }: { page: Parts["page"]; parts: ExamplePart[]; className: string; children: React.ReactNode }) {
  const [{ chosen, pointed, shown }, set] = useState({ chosen: parts[0]!.id, pointed: false, shown: 0 });
  const choose = (id: string) => set((s) => ({ chosen: id, pointed: true, shown: s.shown + 1 }));
  return (
    <PartsContext value={{ page, parts, chosen, pointed, shown, choose }}>
      <div className={className}>{children}</div>
    </PartsContext>
  );
}

/**
 * Beside the picture: the list's own rows, as one choice. A row's press reaches choose even when its part is already
 * chosen (onClick rides on the radio), so it brings that part back into sight. A part this example does not draw is
 * not a choice: its row keeps its place and its words, in the list's own colours, with an empty slot where the radio
 * would be. Its words go in as elements and it has no padding, as RadioListItem does for its own rows, so they wrap
 * and line up as theirs do (Item cuts a plain string to one line).
 */
export function ExampleChoices({ className }: { className: string }) {
  const { page, parts, chosen, choose } = useContext(PartsContext);
  return (
    <div className={`${className} print:hidden`}>
      <RadioList label="Point to a part" value={chosen} onChange={choose} htmlName={`example-part-${page}`}>
        {parts.map((p) =>
          p.off ? (
            <Item key={p.id} label={<span>{p.name}</span>} description={<span>{p.body}</span>} align="first-line" startContent={<span className="size-6" />} style={{ padding: 0 }} />
          ) : (
            <RadioListItem key={p.id} value={p.id} label={p.name} description={p.body} align="first-line" onClick={() => choose(p.id)} />
          ),
        )}
      </RadioList>
    </div>
  );
}

/** The dock over the picture, and the room it needs, only below the width where the list sits beside the picture. */
const STACKED = {
  lg: { grid: "max-lg:grid max-lg:grid-cols-[minmax(0,1fr)] max-lg:*:[grid-area:1/1]", dock: "lg:hidden", picture: "max-lg:mb-7 print:mb-0" },
  xl: { grid: "max-xl:grid max-xl:grid-cols-[minmax(0,1fr)] max-xl:*:[grid-area:1/1]", dock: "xl:hidden", picture: "max-xl:mb-7 print:mb-0" },
} as const;

/**
 * The picture's frame, with the pills in a dock over it where the section is stacked (`stackedBelow` is the width the
 * list sits beside the picture from). The frame carries the state example-parts.css reads.
 */
export function ExamplePicture({ className, stackedBelow, children }: { className: string; stackedBelow: keyof typeof STACKED; children: React.ReactNode }) {
  const { page, parts, chosen, pointed, choose } = useContext(PartsContext);
  const label = useId();
  const frame = useRef<HTMLDivElement>(null);
  const [assemble, setAssemble] = useState(false);
  useEffect(() => {
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) {
        setAssemble(true);
        sight.disconnect();
      }
    });
    sight.observe(frame.current!.querySelector("[data-exhbt-page]")!);
    return () => sight.disconnect();
  }, []);
  // The example is kept out of search snippets (decision 0038). What is an exhbt draws it with no Preview round it.
  return (
    <div data-nosnippet="" className={`min-w-0 ${STACKED[stackedBelow].grid}`}>
      <Dock label={<span id={label}>Point to a part</span>} className={STACKED[stackedBelow].dock}>
        <div role="group" aria-labelledby={label} className="flex shrink-0 gap-1">
          {parts
            .filter((p) => !p.off)
            .map((p) => (
              <Button key={p.id} variant={p.id === chosen ? "ink" : "ghost"} aria-pressed={p.id === chosen} onClick={() => choose(p.id)}>
                {p.name}
              </Button>
            ))}
        </div>
      </Dock>
      <div ref={frame} data-example-parts={page} data-chosen={chosen} data-pointed={pointed || undefined} data-assemble={assemble || undefined} className={`${className} ${STACKED[stackedBelow].picture}`}>
        {children}
      </div>
    </div>
  );
}

/**
 * Home's cropped window must not stop with ticks in it and the note above them cut off (decision 0038): no one can
 * scroll it back to read the note. So it moves on until the ticks are out of it or, where that would lose the part's
 * top, back until the note is in it. Only the window moves. Says whether it moved on, which leaves the part higher on
 * the page. Where the mark has no inert window round it (What is an exhbt), or the window has no ticks, it does nothing.
 */
function keepNote(mark: HTMLElement): boolean {
  const win = mark.closest<HTMLElement>("[inert]");
  const [note, ticks] = [win?.querySelector("[data-checks-note]"), win?.querySelector("[data-checks]")];
  if (!win || !note || !ticks) return false;
  const [w, n, t, m] = [win.getBoundingClientRect(), note.getBoundingClientRect(), ticks.getBoundingClientRect(), mark.getBoundingClientRect()];
  // The ticks are taken to run on below their list by the outline's scroll margin: a link's underline is drawn below
  // its line, so an edge just under the list would still show a sliver of it.
  const margin = parseFloat(getComputedStyle(mark).scrollMarginTop) || 0;
  const cut = n.top < w.top - 0.5 && t.bottom + margin > w.top && t.top < w.bottom;
  if (!cut) return false;
  const down = Math.ceil(t.bottom + margin - w.top);
  if (m.top - down - margin >= w.top && win.scrollTop + down <= win.scrollHeight - win.clientHeight) {
    win.scrollTop += down;
    return true;
  }
  win.scrollTop -= Math.ceil(w.top - n.top);
  return false;
}

/**
 * The outline round the chosen part: one box round every element example-parts.css names for it, measured in the
 * page's own pixels from the box it is drawn in (its parent, which must be positioned), so it sits right in a zoomed
 * picture and the window clips it as it clips the page. It is measured again whenever that box changes size. Each
 * press brings it into sight, at once and no further than it must: the window first, where Home's is cropped. That
 * window is checked for the ticks' note after each press and again whenever it or its page changes size after one (a
 * phone turned, a window narrowed), when only the window moves (keepNote).
 */
export function ExampleMark() {
  const { chosen, shown } = useContext(PartsContext);
  const mark = useRef<HTMLSpanElement>(null);
  // Whether someone has pressed a choice yet: until then a change of size is left to the page.
  const pressed = useRef(false);
  useLayoutEffect(() => {
    const el = mark.current!;
    const box = el.parentElement!;
    const place = () => {
      let [top, left, bottom, right] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const part of box.querySelectorAll<HTMLElement>("*")) {
        if (!part.offsetWidth || getComputedStyle(part).getPropertyValue("--example-part").trim() !== chosen) continue;
        let [x, y] = [0, 0];
        for (let at: Element | null = part; at instanceof HTMLElement && at !== box; at = at.offsetParent) {
          x += at.offsetLeft;
          y += at.offsetTop;
        }
        [top, left] = [Math.min(top, y), Math.min(left, x)];
        [bottom, right] = [Math.max(bottom, y + part.offsetHeight), Math.max(right, x + part.offsetWidth)];
      }
      el.toggleAttribute("data-placed", top < Infinity);
      Object.assign(el.style, { top: `${top}px`, left: `${left}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    };
    place();
    const resized = new ResizeObserver(() => {
      place();
      // Laid out again after a press, the window can hold the ticks with their note cut off above them.
      if (pressed.current) keepNote(el);
    });
    resized.observe(box);
    const win = el.closest("[inert]");
    if (win) resized.observe(win);
    return () => resized.disconnect();
  }, [chosen]);
  useLayoutEffect(() => {
    pressed.current = shown > 0;
    if (!shown) return;
    const el = mark.current!;
    el.scrollIntoView({ block: "nearest", behavior: "instant" });
    if (keepNote(el)) el.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [shown]);
  return <span ref={mark} aria-hidden className="example-mark" />;
}
