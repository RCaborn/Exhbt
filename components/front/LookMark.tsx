"use client";

import { useLinkStatus } from "next/link";
import type { CSSProperties } from "react";

/** A look's round: its ground and its two shades. It takes the ring as soon as it is pressed, while the page is on its way. */
export function LookMark({ style }: { style: CSSProperties }) {
  const { pending } = useLinkStatus();
  return <i aria-hidden data-pending={pending || undefined} style={style} />;
}
