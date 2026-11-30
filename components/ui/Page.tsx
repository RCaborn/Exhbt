import type { ReactNode } from "react";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";

import { EDGE, MEASURE } from "./page-frame";

/**
 * The frame of a signed-in page (decision 0033): the header's left edge, one of two widths, one heading,
 * one line saying what the screen is for, and flat sections. Built from Astryx Heading and Text.
 * A server component, so a server page can use it.
 */
export function Page({
  title,
  lead,
  back,
  action,
  measure = "form",
  children,
}: {
  /** The page's one heading: an <h1>. */
  title: string;
  /** One line under it. */
  lead?: ReactNode;
  /** Above the heading. Leave it out where the page keeps its own way back. */
  back?: { href: string; label: string };
  /** At the end of the heading's row: the page's one main action. */
  action?: ReactNode;
  /** "form": settings and forms. "list": rows and tables. */
  measure?: "form" | "list";
  children: ReactNode;
}): ReactNode {
  return (
    <div className={`${EDGE} pt-10 pb-16`} data-measure={measure}>
      <div className={MEASURE[measure]}>
        {back && (
          <div className="mb-2">
            <Text as="p" size="sm" weight="medium">
              <Link href={back.href} className="link">
                {back.label}
              </Link>
            </Text>
          </div>
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <Heading level={1}>{title}</Heading>
          {action}
        </div>
        {lead && (
          <div className="mt-2">
            <Text as="p" color="secondary">
              {lead}
            </Text>
          </div>
        )}
        <div className="page-body mt-6 flex flex-col gap-8 [&>*]:min-w-0">{children}</div>
      </div>
    </div>
  );
}

/** One flat section: a heading (an <h2>), an optional line, then its content. A hairline divides it from the one above. No card, no shadow. */
export function PageSection({
  id,
  title,
  lead,
  tone = "plain",
  children,
}: {
  id: string;
  title: ReactNode;
  lead?: ReactNode;
  tone?: "plain" | "danger";
  children: ReactNode;
}): ReactNode {
  return (
    <section aria-labelledby={id} className="border-t border-line pt-8 first:border-t-0 first:pt-0">
      <div className={tone === "danger" ? "text-error" : undefined}>
        <Heading level={2} id={id} color="inherit">
          {title}
        </Heading>
      </div>
      {lead && (
        <div className="mt-2">
          <Text as="p" color="secondary">
            {lead}
          </Text>
        </div>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}
