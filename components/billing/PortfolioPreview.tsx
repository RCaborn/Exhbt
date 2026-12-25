import type { ReactNode } from "react";
import { Text } from "@astryxdesign/core/Text";
import { BrowserFrame } from "@/components/home/BrowserFrame";

/**
 * The person's own portfolio in a browser frame, at the address reserved for them or one like it (decision 0033; brief 3e): their name and
 * their exhbts' titles as they stand now, so the page they are asked to put online is the one they have already made.
 * It is a drawing of their facts, not their live page (on Free nothing opens at the address), and it is hidden from a screen
 * reader, which gets the same facts from the heading and the lines around it.
 */
export function PortfolioPreview({ host, name, titles }: { host: string; name: string; titles: string[] }): ReactNode {
  return (
    <div aria-hidden data-testid="portfolio-preview">
      <BrowserFrame url={host}>
        <div className="px-5 py-6">
          <Text as="p" type="large" weight="semibold">
            {name || "Your name"}
          </Text>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {(titles.length ? titles.slice(0, 3) : ["Your first project"]).map((t, i) => (
              <li key={i} className="rounded-[var(--radius-element)] border border-line p-3">
                <Text as="p" size="sm" weight="medium" maxLines={3}>
                  {t}
                </Text>
              </li>
            ))}
          </ul>
        </div>
      </BrowserFrame>
    </div>
  );
}
