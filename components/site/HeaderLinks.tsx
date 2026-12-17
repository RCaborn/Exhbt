"use client";

import { usePathname } from "next/navigation";
import { TopNavItem } from "@astryxdesign/core/TopNav";

/** The page you are on: its own address, or any page under it. */
export function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The header's row of links, the "Main" navigation, as Astryx TopNavItems. The page you're on is marked:
 * aria-current for screen readers (TopNavItem's isSelected), and the theme's jade underline for everyone else.
 * `className` says below which width the row gives way to the Menu button (SiteHeader).
 */
export function HeaderLinks({
  items,
  className = "",
}: {
  items: { href: string; label: string }[];
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className={`site-links ${className}`}>
      <ul>
        {items.map((n) => (
          <li key={n.href}>
            <TopNavItem href={n.href} label={n.label} isSelected={isCurrent(pathname, n.href)} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
