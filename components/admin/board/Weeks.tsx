"use client";

import { useState } from "react";
import { n } from "@/lib/board/say";
import { weeksSaid, type Weeks as WeeksData } from "@/lib/board/weeks";

/** How long a split test of two pages would take, by how many visits a week they share. It starts at the real number. */
export function Weeks({ needed, week, max }: WeeksData) {
  const [visits, setVisits] = useState(week);
  const said = weeksSaid(visits, needed);
  return (
    <div className="board-weeks">
      <label htmlFor="board-visits">
        Visits a week, shared between two pages <output htmlFor="board-visits">{n(visits)}</output>
      </label>
      <input id="board-visits" type="range" min={1} max={max} value={visits} aria-valuetext={`${n(visits)} visits a week. ${said}`} onChange={(e) => setVisits(Number(e.target.value))} />
      <p aria-hidden>{said}</p>
    </div>
  );
}
