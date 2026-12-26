"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  ["/admin", "Board"],
  ["/admin/numbers", "All numbers"],
  ["/admin/accounts", "Accounts"],
  ["/admin/try", "Try what’s next"],
] as const;

/** The panel's pages, the one that is open marked. An account's own page is under Accounts. */
export function AdminNav() {
  const at = usePathname();
  return PAGES.map(([href, name]) => {
    const on = href === "/admin" ? at === href : at === href || at.startsWith(`${href}/`);
    return (
      <Link key={href} href={href} className={on ? "text-ink" : "link"} aria-current={on ? (at === href ? "page" : "true") : undefined}>
        {name}
      </Link>
    );
  });
}
