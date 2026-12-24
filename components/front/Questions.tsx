import type { ReactNode } from "react";

/** Questions, closed until pressed. Each is the browser's own <details>, so it needs no script, and paper prints every answer. */
export function Questions({ items }: { items: readonly { q: string; a: ReactNode }[] }) {
  return (
    <div className="front-qs">
      {items.map(({ q, a }) => (
        <details key={q}>
          <summary>
            <span>{q}</span>
            <i aria-hidden />
          </summary>
          <div className="front-answer">{a}</div>
        </details>
      ))}
    </div>
  );
}
