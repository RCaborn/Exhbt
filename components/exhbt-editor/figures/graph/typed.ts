"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** How long after the last key a field's words go to the project. */
const AFTER = 400;

/**
 * A field whose words only reach the project once they pass a check. It shows what is stored until somebody types in it,
 * then what they typed, and sends that a moment after the last key, on leaving the field, and as the sheet or the page
 * goes. `send` answers why it was refused, or "". The first change since the field was entered is the one Undo names, so
 * one visit to a field is one step back.
 */
export function useTyped<T>(stored: T, same: (a: T, b: T) => boolean, send: (v: T, first: boolean) => string) {
  const [draft, setDraft] = useState<{ v: T } | null>(null);
  const [why, setWhy] = useState("");
  // `sent` is what the project took since this was last drawn. Until it is drawn again, `stored` is what was there before.
  const now = useRef({ waiting: null as { v: T } | null, sent: null as { v: T } | null, first: true, timer: 0 });
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
    now.current.sent = null;
  });

  const flush = useCallback((): string => {
    const n = now.current;
    clearTimeout(n.timer);
    if (!n.waiting) return "";
    const { v } = n.waiting;
    n.waiting = null;
    const no = latest.current(v, n.first);
    if (!no) {
      n.first = false;
      n.sent = { v };
    }
    return no;
  }, []);

  useEffect(() => {
    const go = () => void flush();
    window.addEventListener("pagehide", go, true);
    window.addEventListener("beforeunload", go, true);
    return () => {
      window.removeEventListener("pagehide", go, true);
      window.removeEventListener("beforeunload", go, true);
      go();
    };
  }, [flush]);

  const type = (v: T) => {
    const n = now.current;
    setDraft({ v });
    clearTimeout(n.timer);
    n.waiting = same(v, n.sent ? n.sent.v : stored) ? null : { v };
    if (!n.waiting) return setWhy("");
    n.timer = window.setTimeout(() => setWhy(flush()), AFTER);
  };
  const leave = () => {
    const waited = now.current.waiting !== null, no = flush();
    now.current.first = true;
    if (waited) setWhy(no);
    // What was refused stays in the field, with why beside it.
    if (!(waited ? no : why)) setDraft(null);
  };
  return { value: draft ? draft.v : stored, why, type, leave };
}
