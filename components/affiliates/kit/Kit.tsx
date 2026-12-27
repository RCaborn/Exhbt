"use client";

import { useEffect, useRef, useState, type ComponentType, type MouseEvent, type ReactNode } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Search } from "lucide-react";
import { useTypedEarly } from "@/components/ui/typed-early";
import { coursesFor } from "@/lib/kit/courses";
import type { Carries } from "@/lib/kit/pieces";
import { widestFor } from "@/lib/kit/wall";
import type { Caption, KitWords } from "@/lib/kit/texts";
import type { SheetProps } from "./Sheet";

/* What the kit's page does once its script is there (decision 0063). */

export type Told = { who: Carries; captions: Caption[]; places: KitWords["places"] };

/** Marks the entry in the browser's history that a picture is open on, so that Back closes the picture and doesn't leave the kit. */
const ENTRY = "exhbt-kit";
const onEntry = () => !!history.state?.[ENTRY];
const inAddress = () => /^#kit-([a-z0-9-]+)$/.exec(location.hash)?.[1] ?? null;

/** Everything on the page. A picture pressed anywhere in it opens large, and what draws and shares comes with the first press. */
export function Kit({ children, ...told }: Told & { children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  /** What was opened last stays drawn while the sheet closes. */
  const [last, setLast] = useState<string | null>(null);
  /** Fetched by hand and not with React's lazy(): that keeps a failed fetch for good, and takes the whole page down with it. */
  const [Sheet, setSheet] = useState<ComponentType<SheetProps> | null>(null);
  const [says, setSays] = useState("");
  const asked = useRef(0);
  const close = () => {
    setOpen(null);
    if (onEntry()) history.back();
  };
  const show = async (id: string) => {
    if (inAddress() !== id || !onEntry()) history[onEntry() ? "replaceState" : "pushState"]({ ...history.state, [ENTRY]: true }, "", `#kit-${id}`);
    setLast(id);
    setOpen(id);
    if (Sheet) return;
    const mine = ++asked.current;
    setSays("");
    // On a slow line the first one takes a while, and a press that nothing answers is pressed again.
    const slow = setTimeout(() => setSays("Opening the picture"), 400);
    const said = await import("./Sheet").then((m) => (setSheet(() => m.default), ""), () => "The picture didn’t open. Check your connection and press it again.");
    clearTimeout(slow);
    if (mine !== asked.current) return;
    setSays(said);
    if (!said) return;
    close();
    setTimeout(() => mine === asked.current && setSays(""), 8000);
  };
  useEffect(() => {
    const there = () => {
      const id = inAddress();
      return id && document.querySelector(`[data-piece="${id}"]`) ? id : null;
    };
    // A link to one picture opens it over the page without it, which is where Back then goes.
    const first = there();
    if (first) {
      if (!onEntry()) history.replaceState(history.state, "", location.pathname + location.search);
      void show(first);
    }
    // Back closes a picture, and Forward opens it again.
    const moved = () => {
      const id = onEntry() ? there() : null;
      if (id) void show(id);
      else setOpen(null);
    };
    addEventListener("popstate", moved);
    return () => removeEventListener("popstate", moved);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the page arrives
  }, []);
  /** Also for a finger held on one, and a right click: the picture on the wall is saved without an address, and the large one with it. */
  function press(e: MouseEvent) {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[data-piece]");
    if (!link || (e.type === "click" && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey))) return;
    e.preventDefault();
    // Safari doesn't focus a link that is pressed, and the sheet gives the focus back to whatever had it.
    link.focus({ preventScroll: true });
    void show(link.dataset.piece!);
  }
  return (
    <div onClick={press} onContextMenu={press}>
      {children}
      <p role="status" className="aff-opening">{says}</p>
      {last && Sheet && <Sheet id={last} isOpen={open !== null} onGo={(id) => void show(id)} onClose={close} {...told} />}
    </div>
  );
}

/** The wall of courses, with a field that leaves only the ones they mean. Without a script the field asks the server. */
export function Courses({ courses, pictures, typed: first }: { courses: { id: string; name: string }[]; pictures: ReactNode[]; typed: string }) {
  const [typed, setTyped] = useState(first);
  const field = useTypedEarly(setTyped);
  const found = coursesFor(typed, courses);
  const some = found.length < courses.length;
  return (
    <>
      <form
        role="search"
        method="get"
        action="#courses"
        className="aff-find"
        onSubmit={(e) => {
          // The keyboard goes, so that what was found is in sight.
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <TextInput ref={field} label="Your course" type="search" htmlName="course" size="lg" startIcon={Search} value={typed} onChange={setTyped} hasClear placeholder="Geography, law, nursing" autoComplete="off" hasSpellCheck={false} enterKeyHint="search" width="100%" />
        <p role="status" className="aff-small">
          {!some ? "" : !found.length ? <>No picture for that one yet. The ones <a href="#any-course" className="link">for any course</a> fit it.</> : found.length === 1 ? found[0]!.name : `${found.length} pictures`}
        </p>
      </form>
      <div className="aff-wall" data-wide={widestFor(courses.length)} data-some={some || undefined}>
        {courses.map((c, i) => (
          <div key={c.id} hidden={some && !found.includes(c)}>
            {pictures[i]}
          </div>
        ))}
      </div>
    </>
  );
}
