import type { ReactNode } from "react";
import { SiteLink } from "@/components/site/SiteLink";

/** Rows that are links, in large type with an arrow. `lone` is for one row close under what it belongs to. */
export function Rows({ children, lone }: { children: ReactNode; lone?: boolean }) {
  return (
    <ul className="front-rows" data-lone={lone || undefined}>
      {children}
    </ul>
  );
}

/** One row. The whole width can be pressed. */
export function Row({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <SiteLink href={href}>
        <span>{children}</span>
        <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
          <path d="M5 14h18M16 7l7 7-7 7" />
        </svg>
      </SiteLink>
    </li>
  );
}
