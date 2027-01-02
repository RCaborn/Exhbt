"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { countLeaving } from "@/components/site/count";
import { nameLines } from "@/lib/front/go-gallery";
import { APEX } from "@/lib/hosts";
import { addressPart, nameState } from "@/lib/link-suggest";
import { givenHash } from "@/lib/start/given";
import { carry, senderIn } from "@/lib/with";

const MAX = 40;

type Said = {
  /** The name as the start would take it, or "". */
  name: string;
  /** The first part of the address it would have, or null where it can't have one. */
  part: string | null;
  /** What to say about it under the field. */
  line: string;
  field: (el: HTMLInputElement | null) => void;
  typed: (el: HTMLInputElement) => void;
  go: (e: FormEvent) => void;
  to: string;
  sender: string | null;
};

const Ctx = createContext<Said | null>(null);
const useSaid = () => useContext(Ctx)!;

/**
 * The visitor's name, for every place on /go/gallery that shows it: over the door, on the banner, on the street sign and on
 * the last label. It stays in this page, as NameForm's does (components/front/home/NameForm.tsx): nothing is sent and nothing
 * is kept until a button is pressed, and then it goes to the start after the # of its address (lib/start/given.ts). There
 * are two fields, at the door and in the last room, and they hold the same words. Neither has a `name`, so a browser with
 * no script can't put what was typed in an address. `to` is the start, and `example` the address that is Alex's.
 */
export function GalleryName({ to, example, sender = null, children }: { to: string; example: string; sender?: string | null; children: ReactNode }) {
  const fields = useRef(new Set<HTMLInputElement>());
  const [words, setWords] = useState("");

  const say = useCallback((now: string, from?: HTMLInputElement) => {
    setWords(now);
    for (const f of fields.current) if (f !== from && f.value !== now) f.value = now;
  }, []);

  // Typed before this script had loaded, or put back by the browser's Back.
  useEffect(() => {
    const read = () => {
      const had = [...fields.current].find((f) => f.value);
      if (had) say(had.value, had);
    };
    read();
    addEventListener("pageshow", read);
    return () => removeEventListener("pageshow", read);
  }, [say]);

  const { name, address, why } = nameState(words, MAX);
  // Alex's own can't be claimed (lib/hosts.ts), so their name is answered by itself.
  const taken = addressPart(name) === example;
  const part = taken ? example : address;
  const line = !name
    ? "Type your name and it goes over the door."
    : taken
      ? "The example has this address. You pick yours when you start."
      : (why ?? `We’ll check ${address}.${APEX} is free when you start.`);

  const said = useMemo<Said>(
    () => ({
      name,
      part,
      line,
      to,
      sender,
      field: (el) => {
        if (el) fields.current.add(el);
      },
      typed: (el) => say(el.value, el),
      // With no name the start asks for one, so the button always leads somewhere.
      go: (e) => {
        e.preventDefault();
        countLeaving(to);
        location.assign(carry(to, sender ?? senderIn(location.search)) + (name ? givenHash({ name, link: address }) : ""));
      },
    }),
    [name, part, line, to, sender, address, say],
  );
  return <Ctx.Provider value={said}>{children}</Ctx.Provider>;
}

/** The name as the start would take it, or "": for the walk, which letters it over its way in. */
export const useName = (): string => useSaid().name;

/** A form whose button opens the start, with the name if there is one. With no script it opens the start, which asks. */
export function GoForm({ className, children }: { className?: string; children: ReactNode }) {
  const { to, go, sender } = useSaid();
  return (
    <form action={to} noValidate onSubmit={go} className={className}>
      {children}
      {sender && <input type="hidden" name="with" value={sender} />}
    </form>
  );
}

/** One of the two fields. `says` is the id of the line that answers it. */
export function NameField({ id, label, says, className }: { id: string; label: string; says?: string; className?: string }) {
  const { field, typed } = useSaid();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input ref={field} id={id} type="text" autoComplete="name" placeholder="Your name" maxLength={MAX} spellCheck={false} enterKeyHint="go" aria-describedby={says} className={className} onInput={(e) => typed(e.currentTarget)} />
    </>
  );
}

/** What the field's name comes to: the address it would have, and that it is only checked later. */
export function NameLine({ id }: { id: string }) {
  return (
    <p id={id} role="status" className="gal-line">
      {useSaid().line}
    </p>
  );
}

/** The name in running words, or `none` until there is one. */
export function Named({ none }: { none: string }) {
  return <>{useSaid().name || none}</>;
}

/**
 * Words as wide as their place, whatever their length: each line is measured in its own letters' heights, and the
 * stylesheet divides the room by that (--em). `guess` is near enough until it is measured, and all there is with no script.
 */
function Fitted({ lines, className, empty }: { lines: readonly string[]; className: string; empty?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const key = lines.join("\n");
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const size = parseFloat(getComputedStyle(el).fontSize);
      // The width of the layout, which a turned banner doesn't change.
      const em = Math.max(...[...el.children].map((l) => (l as HTMLElement).offsetWidth)) / size;
      if (em > 0) el.style.setProperty("--em", (em + 0.05).toFixed(3));
    };
    // Twice: at the new size the letters are rounded anew, and the second reading is the closer.
    measure();
    measure();
    void document.fonts.ready.then(measure);
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [key]);
  const longest = Math.max(...lines.map((l) => l.length));
  return (
    <span ref={box} className={className} data-empty={empty || undefined} data-lines={lines.length} style={{ "--em": (longest * 0.52 + 0.3).toFixed(2) } as CSSProperties}>
      {lines.map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </span>
  );
}

/** The lettering over the door: the name, on two lines where it is long. Until there is one, the outlines of where it goes. */
export function Lettering() {
  const { name } = useSaid();
  return <Fitted className="gal-letters" lines={name ? nameLines(name) : ["Your name"]} empty={!name} />;
}

/** The banner on the side of the building. */
export function BannerName() {
  const { name } = useSaid();
  return <Fitted className="gal-banner-name" lines={[name || "Your name"]} />;
}

/** The street's nameplate: the address. */
export function Plate() {
  const { part } = useSaid();
  return (
    <span className="gal-plate" data-mine={!!part || undefined}>
      <Fitted className="gal-plate-words" lines={[`${part ?? "your-name"}.${APEX}`]} />
    </span>
  );
}
