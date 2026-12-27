"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { Recipe } from "@/lib/graphs/recipe";
import { useTyped } from "./typed";
import { printed, putIn, retyped, storedOf, wordsOf, type Words } from "./words";

/**
 * The graph's title, its note or the line on how it was tested, typed as plain words, with each number that is tied to
 * its source shown as a chip nobody can type over (words.ts). A real textarea takes the typing, so spelling, dictation
 * and a phone's keyboard work as in any field, and the chips are drawn behind its words. A chip that was taken out is
 * offered back under the field.
 */
export function TiedField({ label, stored, recipe, max, send }: { label: string; stored: string; recipe: Recipe; max: number; send: (stored: string, first: boolean) => string }) {
  const id = useId(), box = useRef<HTMLTextAreaElement>(null), caret = useRef<number | null>(null);
  const { value, why, type, leave } = useTyped<Words>(wordsOf(stored, recipe), (a, b) => storedOf(a) === storedOf(b), (v, first) => (v.text.trim() || label !== "Title" ? send(storedOf(v).trim(), first) : "A graph needs a title."));
  const [held, setHeld] = useState(false);
  // The numbers these words had when the sheet opened, and the graph's marked one: what can be put back.
  const [had] = useState(() => [...new Set([...wordsOf(stored, recipe).tied.map((t) => t.id), ...(recipe.mark ? [recipe.mark] : [])])]);
  const say = printed(recipe), gone = had.filter((q) => say.has(q) && !value.tied.some((t) => t.id === q));

  // The caret goes where the change left it: a refused key leaves it after the number, never at the end of the field.
  useLayoutEffect(() => {
    if (caret.current !== null && document.activeElement === box.current) box.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  const pieces: { text: string; tied?: boolean }[] = [];
  let at = 0;
  for (const t of value.tied) {
    pieces.push({ text: value.text.slice(at, t.from) }, { text: value.text.slice(t.from, t.to), tied: true });
    at = t.to;
  }
  pieces.push({ text: value.text.slice(at) });

  return (
    <div className="xe-graph-field">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="xe-graph-tied field">
        {/* The same words behind the textarea, for the chips alone and the field's height. */}
        <div aria-hidden className="xe-graph-chips">
          {pieces.map((p, i) => (p.tied ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
          {"\u200b"}
        </div>
        <textarea
          ref={box}
          id={id}
          rows={1}
          value={value.text}
          maxLength={max}
          aria-invalid={why ? true : undefined}
          aria-describedby={`${id}-more`}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) => {
            const t = retyped(value, e.target.value, e.target.selectionEnd);
            caret.current = t.caret;
            setHeld(!!t.refused);
            // The same words again, so the field is drawn back as it was.
            type(t.refused ? { ...t.words } : t.words);
          }}
          onBlur={() => {
            setHeld(false);
            leave();
          }}
        />
      </div>
      <div id={`${id}-more`} aria-live="polite" className="xe-graph-say">
        {held ? <p>That number comes from your files. Change it in Numbers.</p> : why ? <p className="text-error">{why}</p> : null}
      </div>
      {gone.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {gone.map((q) => (
            <Button
              key={q}
              size="sm"
              // Starts with the words on the button, for somebody who presses it by saying them.
              label={`Put in ${say.get(q)}, ${label.toLowerCase()}`}
              onClick={() => {
                // A step of its own for Undo, whether or not the press took the focus from the field: Safari gives a pressed button none.
                leave();
                const el = box.current, t = putIn(value, q, say.get(q)!, el && el.selectionEnd > 0 ? el.selectionEnd : undefined);
                type(t.words);
                caret.current = t.caret;
                el?.focus();
              }}
            >
              Put in {say.get(q)}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
