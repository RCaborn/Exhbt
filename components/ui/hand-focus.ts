/**
 * A button that goes as it is pressed takes the focus with it, and whoever uses the keyboard would start at the top of the page
 * again. So the focus is handed on first, but only by a button that has it: Safari gives a button pressed with a mouse none, and
 * somebody who was typing keeps their place.
 */
export function handFocus(e: { currentTarget: Element }, to: HTMLElement | null | undefined): void {
  if (e.currentTarget.contains(document.activeElement)) to?.focus({ preventScroll: true });
}
