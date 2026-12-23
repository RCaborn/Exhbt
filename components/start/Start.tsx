"use client";

import type { StartKnown } from "@/lib/start-types";

/** The start's screens go here (decision 0045). `known` is what the server knows about whoever is asking. */
export function Start({ known }: { known: StartKnown }) {
  return <main id="main" data-start={known.account ? "signed-in" : "signed-out"} />;
}
