"use client";

import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { suggest, type Suggestable } from "@/lib/start/suggest";
import type { Stage } from "./stage";

type Passed = Pick<ComponentProps<typeof TextInput>, "type" | "inputMode" | "autoCapitalize" | "enterKeyHint" | "autoComplete" | "onKeyDown" | "onBlur" | "aria-describedby" | "aria-labelledby" | "hasSpellCheck" | "ref"> & {
  maxLength?: number;
  role?: string;
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-autocomplete"?: "list";
  "aria-activedescendant"?: string;
};
export type TextBoxProps = Passed & {
  /** Its id, and the `field` a problem names it by. */
  field: string;
  label: string;
  value: string;
  onType: (value: string) => void;
  /** What is wrong with it is on the sheet (Panel's `problem`). */
  wrong?: boolean;
  /** The one large field of a screen, with the question for its label. */
  big?: boolean;
  /** Drawn inside the field's own box, under the words. */
  children?: React.ReactNode;
};

/** A field with its label inside it: large while it is empty, small over the words once there are some. */
export function TextBox({ field, label, value, onType, wrong, big, children, "aria-describedby": told, ...rest }: TextBoxProps) {
  return (
    <div className={`start-field ${big ? "start-field-big" : ""}`} data-field={field}>
      <TextInput
        id={`start-${field}`}
        label={label}
        isLabelHidden={big}
        value={value}
        onChange={(v) => onType(v)}
        placeholder=" "
        aria-describedby={[told, wrong && "start-problem"].filter(Boolean).join(" ") || undefined}
        status={wrong ? { type: "error" } : undefined}
        statusVariant="detached"
        {...rest}
      />
      {children}
    </div>
  );
}

const many = (n: number) => (n === 1 ? "1 suggestion" : `${n} suggestions`);

/**
 * A field that suggests as it is typed in, three at most, inside its own box. The arrows move through them, Enter takes
 * one and Escape puts them away. Any words are taken as they are: a suggestion only saves typing.
 */
export function SuggestBox({ list, stage, onTake, ...box }: Omit<TextBoxProps, "children" | "onKeyDown"> & { list: Suggestable; stage: Stage; onTake: (value: string, from: Element | null) => void }) {
  const { field, value, onType } = box;
  const [hits, setHits] = useState<string[]>([]);
  const [at, setAt] = useState(-1);
  const row = useRef<HTMLDivElement>(null);
  const counted = useRef(0);
  const id = (i: number) => `start-${field}-option-${i}`;

  const show = (next: string[]) => {
    setHits((was) => (was.join() === next.join() ? was : next));
    setAt(-1);
  };
  // Those that don't fit on the one line are left off, and never offered to the keyboard either.
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return void (counted.current = 0);
    const edge = el.getBoundingClientRect().right - 7.5;
    const fit = Math.max(1, [...el.children].filter((o) => o.getBoundingClientRect().right <= edge).length);
    if (fit < hits.length) return setHits(hits.slice(0, fit));
    if (counted.current !== hits.length) stage.say(many(hits.length));
    // The box has just grown to hold them: on a short screen they would be below the edge.
    if (hits.length && !counted.current) el.closest(".start-field")?.scrollIntoView({ block: "nearest" });
    counted.current = hits.length;
  }, [hits, stage]);

  const type = (v: string) => {
    onType(v);
    stage.later(`suggest-${field}`, () => show(suggest(list, v)));
  };
  const take = (i: number, key = false) => {
    const input = document.getElementById(`start-${field}`);
    show([]);
    onTake(hits[i]!, input?.closest(".start-field") ?? null);
    // By a finger, a phone's keyboard has done its work. By a mouse or a key, the field keeps the focus.
    if (!key && !matchMedia("(pointer: fine)").matches) input?.blur();
    else input?.focus({ preventScroll: true });
  };
  const keys = (e: React.KeyboardEvent) => {
    // The list they are looking at must be the one for what they typed.
    if (e.key.length > 1) stage.flush();
    if (!hits.length) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      setAt(at < 0 ? (step > 0 ? 0 : hits.length - 1) : (at + step + hits.length) % hits.length);
    } else if (e.key === "Enter" && at >= 0) {
      e.preventDefault();
      take(at, true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      show([]);
    }
  };
  return (
    <TextBox
      {...box}
      onType={type}
      onKeyDown={keys}
      value={value}
      autoComplete="off"
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={hits.length > 0}
      aria-controls={`start-${field}-options`}
      aria-activedescendant={at >= 0 ? id(at) : undefined}
    >
      <div id={`start-${field}-options`} role="listbox" aria-label="Suggestions" hidden={!hits.length} className="start-options" ref={hits.length ? row : null} onMouseDown={(e) => e.preventDefault()}>
        {hits.map((h, i) => (
          <div key={h} id={id(i)} role="option" aria-selected={i === at} className="start-option" onClick={() => take(i)}>
            {h}
          </div>
        ))}
      </div>
    </TextBox>
  );
}
