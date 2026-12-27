"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { otherHostUrl } from "@/lib/hosts";
import { carry, senderIn } from "@/lib/with";
import { countLeaving } from "./count";

/**
 * The site's link: Next's own, except where the page it leads to lives on our other host (the tool's pages from www, the
 * front page from the app). There Next would ask this host for the page's data, be sent on to the other, have the answer
 * refused because it is another origin, and only then load the page: on the live site that lost most of a second on each
 * press of "Log in" (measured 23 Dec 2026), and a request that failed for every such link in view. So the browser goes
 * straight to the other address, and nothing is asked for ahead. On one host (development, previews) it is Next's link.
 * The address stays as written, so the page can be made once for every host and a link opened in a new tab still works.
 *
 * An address under /api/ is a file the server makes, such as Account's data download. It goes the same way: Next would
 * ask for it as a page as soon as its button came into view, and the server would make all of it, once more at the press.
 *
 * Somebody who came by an affiliate's link has the sender's name in the address (decision 0062), and it goes on with them to
 * whichever page they press for. Read at the press, since a page is made once for everybody.
 */
export function SiteLink({ prefetch, onNavigate, ...rest }: ComponentProps<typeof NextLink>) {
  const to = typeof window !== "undefined" && typeof rest.href === "string" ? rest.href : null;
  const away = to && (to.startsWith("/api/") ? to : otherHostUrl(window.location, to));
  if (!away)
    return (
      <NextLink
        prefetch={prefetch}
        onNavigate={(e) => {
          const on = to?.startsWith("/") ? carry(to, senderIn(window.location.search)) : to;
          if (on === to) return onNavigate?.(e);
          e.preventDefault();
          window.location.assign(on!);
        }}
        {...rest}
      />
    );
  return (
    <NextLink
      {...rest}
      prefetch={false}
      onNavigate={(e) => {
        e.preventDefault();
        countLeaving(to);
        const on = to.startsWith("/api/") ? away : carry(away, senderIn(window.location.search));
        if (rest.replace) window.location.replace(on);
        else window.location.assign(on);
      }}
    />
  );
}
