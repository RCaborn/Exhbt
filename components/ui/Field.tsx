"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ClipboardEvent, type ReactNode } from "react";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useTypedEarly } from "./typed-early";

/*
 * The app's fields. Astryx's TextInput and TextArea are controlled and draw their own label; most of the site's
 * forms post uncontrolled inputs to server actions, so these keep the value when none is passed, and give the
 * native `name` through `htmlName` so a plain <form> still posts it. The label passes through unchanged: a label
 * that says "(optional)" stays as written, because the tests find fields by their labels.
 */
type FieldBase = {
  label: string;
  /** The native control's id, for a page whose tests and links address the field by it. */
  id?: string;
  /** The native name, so a form posts it to a server action. */
  name?: string;
  /** Under the label. */
  hint?: string;
  /** An error from the server or the page: marks the field invalid and is tied to it. */
  error?: string;
  /** Uncontrolled use: the wrapper keeps the value. */
  defaultValue?: string;
  /** Controlled use. */
  value?: string;
  onChange?: (value: string) => void;
  /** The browser's own check: an empty field will not post. It draws no "Required" mark; `requiredMark` asks for one. */
  required?: boolean;
  /** Show Astryx's "Required" mark by the label. It becomes part of the field's accessible name, so a screen that owns its labels decides. */
  requiredMark?: boolean;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
  /** The most characters it takes. Typing and pasting stop there, as with the browser's own maxlength. */
  maxLength?: number;
};

/**
 * The browser's own `required`. Astryx's inputs hand untyped props to the native control but do not list `required`
 * among them (their `isRequired` is a mark and aria-required only, and the field would still post empty), so it goes through
 * as a spread. The spec checks the native control is `required`.
 */
const nativeRequired = (required?: boolean) => (required ? ({ required: true } as Record<string, unknown>) : {});

/**
 * The browser's own `maxlength`, so typing and pasting stop at the limit. TextInput hands untyped props to the native
 * input, so it goes through as a spread, as `required` does. TextArea's own `maxLength` only draws a counter and never
 * reaches the textarea, so TextAreaField sets the attribute on the element (useNativeMaxLength).
 */
const nativeMaxLength = (max?: number) => (max ? ({ maxLength: max } as Record<string, unknown>) : {});

/** A ref that puts `maxlength` on the native textarea. React never sets that attribute itself here, so it stays. */
function useNativeMaxLength(max?: number) {
  return useCallback(
    (el: HTMLTextAreaElement | null) => {
      if (el && max) el.maxLength = max;
    },
    [max],
  );
}

/** Holds the value for uncontrolled use; passes a controlled one straight through. */
function useValue({ value, defaultValue, onChange }: Pick<FieldBase, "value" | "defaultValue" | "onChange">) {
  const [own, setOwn] = useState(defaultValue ?? "");
  const controlled = value !== undefined;
  return {
    value: controlled ? value : own,
    onChange: (next: string) => {
      if (!controlled) setOwn(next);
      onChange?.(next);
    },
  };
}

export function TextField(
  props: FieldBase & { type?: "text" | "email" | "password" | "url" | "tel" | "search"; inputMode?: "text" | "email" | "url" | "tel" | "numeric" },
): ReactNode {
  const v = useValue(props);
  const field = useTypedEarly(v.onChange);
  return (
    <TextInput
      ref={field}
      id={props.id}
      label={props.label}
      htmlName={props.name}
      description={props.hint}
      status={props.error ? { type: "error", message: props.error } : undefined}
      statusVariant="detached"
      value={v.value}
      onChange={v.onChange}
      {...nativeRequired(props.required)}
      {...nativeMaxLength(props.maxLength)}
      isRequired={props.requiredMark}
      placeholder={props.placeholder}
      autoComplete={props.autoComplete}
      isDisabled={props.disabled}
      type={props.type}
      inputMode={props.inputMode}
    />
  );
}

export function TextAreaField(props: FieldBase & { rows?: number; onPaste?: (e: ClipboardEvent<HTMLTextAreaElement>) => void }): ReactNode {
  const v = useValue(props);
  const capped = useNativeMaxLength(props.maxLength);
  const field = useTypedEarly<HTMLTextAreaElement>(v.onChange);
  return (
    <TextArea
      ref={(el) => {
        field.current = el;
        capped(el);
      }}
      id={props.id}
      label={props.label}
      htmlName={props.name}
      description={props.hint}
      status={props.error ? { type: "error", message: props.error } : undefined}
      statusVariant="detached"
      value={v.value}
      onChange={v.onChange}
      onPaste={props.onPaste}
      {...nativeRequired(props.required)}
      isRequired={props.requiredMark}
      placeholder={props.placeholder}
      autoComplete={props.autoComplete}
      isDisabled={props.disabled}
      rows={props.rows}
    />
  );
}

export function CheckboxField(props: {
  label: string;
  name?: string;
  /** What a ticked box posts under `name`. Astryx's own checkbox posts "on"; the server actions here read "yes". */
  value?: string;
  hint?: string;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  required?: boolean;
}): ReactNode {
  const [own, setOwn] = useState(props.defaultChecked ?? false);
  const controlled = props.checked !== undefined;
  const checked = controlled ? props.checked! : own;
  const change = (next: boolean) => {
    if (!controlled) setOwn(next);
    props.onChange?.(next);
  };
  // A box ticked before the page's script arrived stays ticked, as a field keeps its words (useTypedEarly).
  const box = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (box.current && box.current.checked !== checked) change(box.current.checked);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the page arrives
  }, []);
  // With a value of its own, the box posts through a hidden input (present only when ticked), and Astryx's own name is left off so "on" is not posted too.
  const own_ = props.value !== undefined && props.name;
  return (
    <>
      <CheckboxInput
        ref={box}
        label={props.label}
        htmlName={own_ ? undefined : props.name}
        description={props.hint}
        value={checked}
        onChange={change}
        isRequired={props.required}
        // The marker after the label ("· Required") stays on one line beside a long label.
        className="[&_label>span]:whitespace-nowrap"
      />
      {own_ && checked && <input type="hidden" name={props.name} value={props.value} />}
    </>
  );
}
