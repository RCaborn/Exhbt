import type { Metadata } from "next";
import { labEnabled, labGate } from "@/components/lab/server";

// Never indexed. The proof's name is in the title only where the lab answers.
export function generateMetadata(): Metadata {
  const robots = { index: false, follow: false };
  return labEnabled() ? { title: { default: "Finish proof", template: "%s · Design lab" }, robots } : { robots };
}
// The gate is read on each request, as in app/lab/design/layout.tsx.
export const dynamic = "force-dynamic";

/*
 * The finish proof (Rory, 28 Nov 2026: "can we unmatte it slightly"). It sits beside /lab/design, not
 * under it, on purpose: that layout wraps its pages in the proposed theme (themes/exhbt-next), and this
 * page has to show today's theme (themes/exhbt) exactly as the site draws it, as finish A.
 */
export default function FinishProofLayout({ children }: { children: React.ReactNode }) {
  labGate();
  return children;
}
