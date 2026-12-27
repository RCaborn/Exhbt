"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** A form whose second press waits for the first: a double click on a layout made two empty projects. The action itself is passed on, so it still works before the page's scripts do. */
export function OneAtATime({ action, children }: { action: (form: FormData) => Promise<void>; children: ReactNode }) {
  const sent = useRef(false);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (sent.current) e.preventDefault();
        sent.current = true;
      }}
    >
      {children}
      <Answered then={() => (sent.current = false)} />
    </form>
  );
}

/** In a form: once the server has answered (a layout it refuses comes back to this page), the next press counts again. */
export function Answered({ then }: { then: () => void }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !pending) then();
    was.current = pending;
  }, [pending, then]);
  return null;
}
