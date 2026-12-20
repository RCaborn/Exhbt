/*
 * A short outline on the thing a strip item just went to (decision 0035). Set on the element itself,
 * and put back after the next paint, because a render in the same click (See as a visitor turning on)
 * would otherwise wipe an attribute the component does not know about. No motion: the line is there
 * or it is not. It comes off after a couple of seconds.
 */

const POINTED = "data-point";
let timer = 0;

export function pointAt(el: HTMLElement | null | undefined): void {
  document.querySelectorAll(`[${POINTED}]`).forEach((n) => n.removeAttribute(POINTED));
  if (!el) return;
  const apply = () => {
    if (!el.isConnected) return;
    document.querySelectorAll(`[${POINTED}]`).forEach((n) => {
      if (n !== el) n.removeAttribute(POINTED);
    });
    el.setAttribute(POINTED, "");
  };
  apply();
  requestAnimationFrame(() => {
    apply();
    requestAnimationFrame(apply);
  });
  window.clearTimeout(timer);
  timer = window.setTimeout(() => el.removeAttribute(POINTED), 2000);
}

/** The panel a click just opened is not in the document yet. */
export function pointWhen(selector: string): void {
  let tries = 0;
  const go = () => {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
      pointAt(el);
      return;
    }
    if (++tries < 30) requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}

function barControl(name: string): HTMLElement | null {
  const bar = document.querySelector("[data-bar]");
  if (!bar) return null;
  return (
    [...bar.querySelectorAll<HTMLElement>("button, a")].find((el) => {
      const label = el.getAttribute("aria-label") ?? "";
      return label === name || (el.textContent ?? "").replace(/\s+/g, " ").trim() === name;
    }) ?? null
  );
}

/**
 * "See it as an employer would". On a wide window the bar has the toggle, so turn that on and outline it.
 * Under 48rem the toggle is inside More (the same query as NARROW in the exhbt editor's Popover), so
 * outline More and open it. The green button keeps the name when it is the bar's primary, and that one
 * is turned on directly.
 */
export function showEmployerView(api: { seeAsVisitor(on: boolean): void }): void {
  const toggle = document.querySelector<HTMLElement>('[data-testid="see-as-visitor"]') ?? barControl("See as a visitor");
  if (toggle) {
    pointAt(toggle);
    api.seeAsVisitor(true);
    return;
  }
  const more = barControl("More");
  pointAt(more);
  more?.click();
}

/** "It saves as you type": the status in the bar takes the cursor, and the outline. */
export function pointAtSave(): void {
  const el = document.querySelector<HTMLElement>("[data-save]");
  if (!el) return;
  if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
  el.focus({ preventScroll: true });
  pointAt(el);
}
