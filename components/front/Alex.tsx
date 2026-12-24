import type { ReactNode } from "react";
import { APEX } from "@/lib/hosts";
import { demoOwner } from "@/lib/exhbt";

/** The one line under every picture of the example (decision 0038). */
export function ExampleLine() {
  return <p className="front-fact">Example. Only the name and degree are real.</p>;
}

/**
 * An address as a person's page has it: Alex's, or `name`. A picture, so a screen reader passes it by. `on` is what it
 * lies on: "page" is glass, for a page that passes under it, and "white" is plain, for white with nothing moving.
 *
 * Alex is real and the work isn't, so whatever shows either on these pages keeps out of a search result's words
 * (data-nosnippet, decision 0038). The line under it, ExampleLine, may be quoted. e2e/example-snippets.spec.ts holds that.
 */
export function Address({ name = demoOwner.username, on = "page", className = "" }: { name?: string; on?: "page" | "white"; className?: string }) {
  return (
    <div className={`front-address ${on === "page" ? "glass-bar glass-behind glass-pill " : ""}${className}`.trim()} data-on={on} aria-hidden data-nosnippet="">
      <span>
        {/* It takes a second line, here, only when a reader's own text size leaves no room for one. */}
        <b>{name}</b>
        <wbr />.{APEX}
      </span>
    </div>
  );
}

/** Alex's round, name and line, as on an exhbt. With `as` the name is a heading. */
export function AlexCard({ as: Name = "p" }: { as?: "p" | "h1" | "h2" }) {
  const letters = demoOwner.name.split(" ").map((w) => w[0]).join("");
  return (
    <div className="front-alex">
      <span className="front-alex-round" aria-hidden>
        {letters}
      </span>
      <div className="min-w-0">
        <Name className="front-alex-name">{demoOwner.name}</Name>
        <p className="front-alex-line">{demoOwner.headline}</p>
      </div>
    </div>
  );
}

/**
 * The white sheet a page of Alex's stands on: the address, then Alex, then `children`. Projects go in
 * <div className="front-tiles">: the first lies across, the rest side by side on a laptop. `alex={false}` leaves only
 * the sheet.
 */
export function AlexPage({ children, alex = true, address = true }: { children?: ReactNode; alex?: boolean; address?: boolean }) {
  return (
    <div className="front-sheet" data-nosnippet="">
      {address && <Address on="white" />}
      {alex && <AlexCard />}
      {children}
    </div>
  );
}
