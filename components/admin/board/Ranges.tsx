"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BOARD_RANGE_LABEL, BOARD_RANGES, DEFAULT_RANGE, type BoardRange } from "@/lib/board/period";

/** The periods. Each keeps the page that was pressed, which only the address knows (./Pages.tsx). */
export function Ranges({ on }: { on: BoardRange }) {
  const page = useSearchParams().get("page");
  const href = (r: BoardRange) => {
    const ask = new URLSearchParams({ ...(r !== DEFAULT_RANGE && { range: r }), ...(page && { page }) }).toString();
    return ask ? `/admin?${ask}` : "/admin";
  };
  return (
    <nav aria-label="Date range">
      <ul className="board-ranges">
        {BOARD_RANGES.map((r) => (
          <li key={r}>
            <Link href={href(r)} aria-current={r === on ? "page" : undefined}>
              {BOARD_RANGE_LABEL[r]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
