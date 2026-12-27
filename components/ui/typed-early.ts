"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Keeps what somebody typed or pasted into a field before the page's script arrived, which on a slow line is some seconds. React
 * leaves it in the field, but the state beside it is still what the server drew, and the next drawing would wipe it. So the field
 * is read once, as React takes it over, and `onChange` hears of it like of anything else that is typed.
 */
export function useTypedEarly<T extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement>(onChange: (value: string) => void) {
  const field = useRef<T>(null);
  useLayoutEffect(() => {
    const el = field.current;
    // A line break is one character in the field, however it was sent.
    if (el && el.value !== el.defaultValue.replace(/\r\n?/g, "\n")) onChange(el.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the page arrives
  }, []);
  return field;
}
