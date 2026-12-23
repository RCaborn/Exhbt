"use client";

import { memo } from "react";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";

/** The tick on a chosen thing: white on jade, drawn as it arrives. */
export const JadeTick = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 18 18" aria-hidden className={`start-tick ${className}`}>
    <circle cx="9" cy="9" r="9" />
    <path d="M5 9.4l2.7 2.6L13 6.6" pathLength="1" />
  </svg>
);

/**
 * One answer out of a few, as chips three to a row. They are radio buttons, with the keyboard a group of those has.
 * `moveOnly`: the arrows move without choosing, and Space or Enter chooses. For when a choice would clear something typed.
 */
export const Choices = memo(function Choices({ label, name, options, value, onChoose, moveOnly = false, className = "" }: {
  label: string;
  name: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onChoose: (id: string, from: Element | null) => void;
  moveOnly?: boolean;
  className?: string;
}) {
  const chip = (id: string) => document.querySelector(`[data-choice="${name}-${id}"]`);
  const keys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const at = e.target as HTMLInputElement;
    if (at.type !== "radio") return;
    if (e.key === "Enter") {
      // On a choice that isn't made yet Enter makes it. On one that is, it goes on, as in any field.
      if (at.value === value) return;
      e.preventDefault();
      e.stopPropagation();
      onChoose(at.value, chip(at.value));
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!moveOnly || !step) return;
    e.preventDefault();
    e.stopPropagation();
    const all = [...e.currentTarget.querySelectorAll<HTMLInputElement>("input[type=radio]")];
    all[(all.indexOf(at) + step + all.length) % all.length]!.focus();
  };
  return (
    <div onKeyDownCapture={keys} className={`start-choices ${className}`}>
      <RadioList label={label} isLabelHidden htmlName={name} value={value} onChange={(id) => onChoose(id, chip(id))} controlClassName="start-chips">
        {options.map((o) => (
          <RadioListItem key={o.id} value={o.id} label={o.label} data-choice={`${name}-${o.id}`} className="start-chip" endContent={<JadeTick />} />
        ))}
      </RadioList>
    </div>
  );
});
