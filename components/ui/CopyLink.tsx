"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** "Copy link": copies an address (made absolute with this site's origin if it starts with /) and says so. `name`: what a screen reader calls it, where a page has several. `words`: what is copied is words, and no address. `onCopied`: once it is on the clipboard. */
export function CopyLink({ href, label = "Copy link", name = label, size = "md", variant, words, onCopied }: { href: string; label?: string; name?: string; size?: "sm" | "md"; variant?: "ink"; words?: boolean; onCopied?: () => void }) {
  const [done, setDone] = useState(false);
  async function copy() {
    const full = href.startsWith("/") ? `${window.location.origin}${href}` : href;
    try {
      await navigator.clipboard.writeText(full);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch {
      window.prompt("Copy this link", full);
      return;
    }
    onCopied?.();
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button size={size} variant={variant} onClick={copy} label={name}>
        {done ? <Check aria-hidden size={15} strokeWidth={2.25} className="tick-drawn" /> : <Copy aria-hidden size={15} strokeWidth={2.25} />}
        {label}
      </Button>
      <span role="status" className="sr-only">
        {done ? (words ? "Words copied" : "Link copied") : ""}
      </span>
      {done && (
        <span aria-hidden className="text-sm text-graphite">
          Copied
        </span>
      )}
    </span>
  );
}
