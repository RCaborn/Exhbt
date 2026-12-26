"use client";

import { useState } from "react";
import { AFFILIATE_PENCE, PLAN_NAMES, PRICE_PENCE } from "@/lib/entitlements";

const MOST = 40;
const pounds = (pence: number) => `£${pence / 100}`;

/** What it would pay for of their own: the dearer plan once there is enough for it. */
function covers(pence: number): string {
  const plan = pence >= PRICE_PENCE.max ? "max" : pence >= PRICE_PENCE.premium ? "premium" : null;
  if (!plan) return `One more pays for your own ${PLAN_NAMES.premium}.`;
  const over = pence - PRICE_PENCE[plan];
  return `Your own ${PLAN_NAMES[plan]} for a year${over ? `, and ${pounds(over)} over` : ""}.`;
}

/** What so many students come to: a dot for each, and a slider. The page is right before the script comes, at twelve. */
export function Sum() {
  const [n, setN] = useState(12);
  const pence = n * AFFILIATE_PENCE;
  const students = `${n} ${n === 1 ? "student pays" : "students pay"} for a year`;
  return (
    <div className="aff-sum">
      <p className="aff-sum-money">{pounds(pence)}</p>
      <p className="aff-sum-say">{students}</p>
      <div className="aff-dots" aria-hidden>
        {Array.from({ length: MOST }, (_, i) => (
          <i key={i} data-on={i < n || undefined} />
        ))}
      </div>
      <input
        type="range"
        className="aff-range"
        min={1}
        max={MOST}
        value={n}
        onChange={(e) => setN(Number(e.target.value))}
        aria-label="How many students pay for a year"
        aria-valuetext={`${students}: ${pounds(pence)}`}
        style={{ "--at": `${((n - 1) / (MOST - 1)) * 100}%` } as React.CSSProperties}
      />
      <p className="aff-sum-over">{covers(pence)}</p>
    </div>
  );
}
