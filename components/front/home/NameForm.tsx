"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { countLeaving } from "@/components/site/count";
import { Button } from "@/components/ui/Button";
import { APEX } from "@/lib/hosts";
import { addressPart, nameState } from "@/lib/link-suggest";
import { givenHash } from "@/lib/start/given";
import { carry, senderIn } from "@/lib/with";

const MAX = 40;
/** The example's address in ems, near enough until it is measured. Kept a hair wide, so it never runs over. */
const WIDE = 9.3;

/** There is one of these on a page. */
const id = "your-name";

/** Its first letters, as an exhbt's round has them. */
function lettersOf(name: string): string {
  const words = name.split(" ").filter((w) => /\p{L}/u.test(w));
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => [...(w ?? "")][0] ?? "").join("").toUpperCase();
}

/**
 * A name typed here is seen as an address and as a page. It stays in this page: nothing is sent and nothing is kept until
 * the button is pressed, and then it goes to the start (lib/start/given.ts). The field has no `name`, so a browser with no
 * script can't put what was typed in an address either: its button opens the start, which asks. `to` is the start,
 * and `example` the address that is Alex's. `sender` goes along: with no script as a field of the form, whose own address a
 * browser would lose.
 */
export function NameForm({ to, action, example, note, sender = null, children }: { to: string; action: string; example: string; note?: ReactNode; sender?: string | null; children: ReactNode }) {
  const field = useRef<HTMLInputElement>(null);
  const shown = useRef<HTMLParagraphElement>(null);
  const [typed, setTyped] = useState("");
  const [asked, setAsked] = useState(false);

  // Typed before this script had loaded, or put back by the browser's Back.
  useEffect(() => {
    const read = () => setTyped(field.current?.value ?? "");
    read();
    addEventListener("pageshow", read);
    return () => removeEventListener("pageshow", read);
  }, []);

  const { name, address, why } = nameState(typed, MAX);
  // Alex's own can't be claimed (lib/hosts.ts), so their name is asked about by itself.
  const taken = addressPart(name) === example;
  const part = taken ? example : address;
  const line = !name ? (asked ? "Type your name to start." : "") : taken ? "The example has this one. You pick yours next." : (why ?? "We’ll check it’s free when you start.");

  // The address fills the width whatever its length, so it is measured: again when a face arrives or the window changes.
  useEffect(() => {
    const p = shown.current!;
    const ems = () => [...p.children].reduce((sum, e) => sum + e.getBoundingClientRect().width, 0) / parseFloat(getComputedStyle(p).fontSize);
    // Twice, because some screens round each letter's width and it comes out a little different at the new size.
    const measure = () => {
      let em = 0;
      for (let i = 0; i < 2; i++) {
        em = Math.max(em, ems());
        if (em) p.style.setProperty("--em", (em + 0.03).toFixed(3));
      }
    };
    measure();
    void document.fonts.ready.then(measure);
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [part]);

  const go = (e: FormEvent) => {
    e.preventDefault();
    if (name) {
      countLeaving(to);
      return location.assign(carry(to, sender ?? senderIn(location.search)) + givenHash({ name, link: address }));
    }
    setAsked(true);
    field.current?.focus();
  };

  return (
    <>
      <p ref={shown} className="front-url" data-mine={!!part || undefined} style={{ "--em": WIDE } as React.CSSProperties}>
        <b>{part ?? "your-name"}</b>
        <span>.{APEX}</span>
      </p>
      <form action={to} noValidate onSubmit={go} className="front-name">
        <label htmlFor={id} className="sr-only">
          Your name
        </label>
        <input
          ref={field}
          id={id}
          type="text"
          autoComplete="name"
          placeholder="Your name"
          maxLength={MAX}
          spellCheck={false}
          aria-describedby={`${id}-line`}
          aria-invalid={(asked && !name) || undefined}
          onInput={(e) => {
            setTyped(e.currentTarget.value);
            setAsked(false);
          }}
        />
        <Button type="submit" size="lg" variant="ink">
          {action}
        </Button>
        {sender && <input type="hidden" name="with" value={sender} />}
      </form>
      <p id={`${id}-line`} role="status" className="front-name-line">
        {line}
      </p>
      {note}
      <div className="front-yours">
        <div className="front-yours-who" aria-hidden>
          <span data-empty={!name || undefined}>{lettersOf(name)}</span>
          <p data-empty={!name || undefined}>{name || "Your page"}</p>
        </div>
        {children}
      </div>
    </>
  );
}
