"use client";

import { useState } from "react";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";

/**
 * The days of the trial, as a row of Astryx radio buttons drawn as chips. The stylesheet shows the chosen day (Days.tsx), so a press
 * works before this script has loaded, or with none. All this holds is which one is chosen.
 */
export function DayPick({ days }: { days: readonly { id: string; label: string; says?: string }[] }) {
  const [day, setDay] = useState(days[0]!.id);
  return (
    <RadioList label="Day of the trial" isLabelHidden htmlName="trial-day" value={day} onChange={setDay} controlClassName="go-days-row">
      {days.map((d) => (
        <RadioListItem key={d.id} value={d.id} label={d.label} aria-label={d.says} className="go-day" />
      ))}
    </RadioList>
  );
}
