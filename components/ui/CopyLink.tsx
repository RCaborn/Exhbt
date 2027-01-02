"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";

const NOT_LET = "This browser won’t copy for us. Select the words and copy them.";

/** For a browser that keeps its clipboard from a page, but lets a selection be copied. It stands beside the button, since nothing outside an open dialog can be selected. */
function copySelected(beside: HTMLElement | null, text: string): boolean {
  if (!beside) return false;
  const had = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), { value: text, readOnly: true, className: "sr-only" });
  beside.append(field);
  field.select();
  let done = false;
  try {
    done = document.execCommand("copy");
  } catch {}
  field.remove();
  had?.focus({ preventScroll: true });
  return done;
}

/** "Copy link": copies an address (made absolute with this site's origin if it starts with /) and says so. `name`: what a screen reader calls it, where a page has several. `words`: what is copied is words, and no address. `onCopied`: once it is on the clipboard. */
export function CopyLink({ href, label = "Copy link", name = label, size = "md", variant, words, onCopied }: { href: string; label?: string; name?: string; size?: "sm" | "md"; variant?: "ink"; words?: boolean; onCopied?: () => void }) {
  const [done, setDone] = useState(false);
  const [refused, setRefused] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  async function copy() {
    const full = href.startsWith("/") ? `${window.location.origin}${href}` : href;
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      if (!copySelected(box.current, full)) {
        // The browser's own box holds one line, which is no place for words. They are on the page to be selected.
        if (words) setRefused(true);
        else window.prompt("Copy this link", full);
        return;
      }
    }
    setRefused(false);
    setDone(true);
    setTimeout(() => setDone(false), 2500);
    onCopied?.();
  }
  return (
    <span ref={box} className="inline-flex items-center gap-2">
      <Button size={size} variant={variant} onClick={copy} label={name}>
        {done ? <Check aria-hidden size={15} strokeWidth={2.25} className="tick-drawn" /> : <Copy aria-hidden size={15} strokeWidth={2.25} />}
        {label}
      </Button>
      <span role="status" className="sr-only">
        {done ? (words ? "Words copied" : "Link copied") : refused ? NOT_LET : ""}
      </span>
      {done && (
        <span aria-hidden className="text-sm text-graphite">
          Copied
        </span>
      )}
      {refused && !done && (
        <span aria-hidden className="text-sm text-graphite">
          {NOT_LET}
        </span>
      )}
    </span>
  );
}
