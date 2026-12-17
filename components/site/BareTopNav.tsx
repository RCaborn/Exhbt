"use client";

import { TopNav, type TopNavProps } from "@astryxdesign/core/TopNav";

/**
 * Astryx's TopNav with its own landmark turned off: role "none" and no name. TopNav makes the whole bar a
 * navigation named "Top navigation"; the site's one "Main" navigation is HeaderLinks inside it (SiteHeader.tsx).
 *
 * This is a client component on purpose. Set from a server component, `aria-label={undefined}` is dropped on
 * the way to the browser, so TopNav put its default name back, and a named element can't be role "none": the
 * browser ignored the role, the bar became a second navigation, and axe flagged presentation-role-conflict.
 */
export function BareTopNav(props: Omit<TopNavProps, "role" | "aria-label" | "label">) {
  return <TopNav {...props} role="none" aria-label={undefined} />;
}
