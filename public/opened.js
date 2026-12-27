/*
 * Tells us that a person has a job link's page on their screen (docs/decisions/0059-was-it-opened.md). Only the public page of
 * a link whose owner is shown when it is opened asks for this file (components/portfolio/opened/Opened.tsx), and that page
 * says so at its foot. Once the page has been on the screen for long enough it sends its path, once, and stops. It keeps
 * nothing in the browser, reads nothing of the visitor, and sends nothing for one who asks not to be tracked or for a
 * browser being driven by a program.
 *
 * A plain file, and no part of the app's own code: Next names every client component of a route in all of its pages, and the
 * pages that aren't counted have to stay exactly as they were (e2e/opened-rules.spec.ts).
 */
(() => {
  /** How long the page has to be on the screen: with a sign that somebody is there, and without one. */
  const WITH_SIGN_MS = 2_000;
  const WITHOUT_SIGN_MS = 10_000;
  /** What only a person does. Never `scroll`: a page can scroll itself, and the browser does on the way back. */
  const SIGNS = ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"];

  if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl || navigator.webdriver) return;
  // The file comes from the host that keeps the opening. For a person's own address that is the app's, where the owner's log-in comes along: their own openings are left out there.
  const to = new URL("/api/opened", document.currentScript.src).href;
  const path = location.pathname;

  /** How long it had been on the screen before now, and when it last came onto it: null while it isn't there. */
  let shown = 0;
  let since = null;
  let sign = false;
  /** Where the mouse was when it was first heard of, since the page last came onto the screen. */
  let spot = null;
  let timer;

  const look = () => {
    clearTimeout(timer);
    // Moved on to another of the person's pages without a new load: this one is over.
    if (location.pathname !== path) return stop();
    const now = performance.now();
    const onScreen = document.visibilityState === "visible" && !document.prerendering;
    if (onScreen && since === null) since = now;
    if (!onScreen) {
      if (since !== null) shown += now - since;
      since = spot = null;
      return;
    }
    const left = (sign ? WITH_SIGN_MS : WITHOUT_SIGN_MS) - shown - (now - since);
    if (left > 0) {
      timer = setTimeout(look, left);
      return;
    }
    stop();
    send();
  };
  const signed = (e) => {
    if (!e.isTrusted) return;
    // A browser says the mouse moved when a page comes up under one that is lying still. It is a sign once it is somewhere else.
    if (e.type === "pointermove") {
      // Its place on the screen, since the page can shift under it; a browser may keep that to itself and say 0 and 0, and then its place in the window.
      const at = e.screenX || e.screenY ? `${e.screenX} ${e.screenY}` : `${e.clientX} ${e.clientY}`;
      if ((spot ??= at) === at) return;
    }
    for (const s of SIGNS) removeEventListener(s, signed, true);
    sign = true;
    look();
  };
  const stop = () => {
    for (const s of SIGNS) removeEventListener(s, signed, true);
    for (const t of ["visibilitychange", "prerenderingchange"]) document.removeEventListener(t, look);
  };
  const send = () => {
    const body = JSON.stringify({ p: path });
    try {
      // A string goes as text/plain, which needs no preflight, and a beacon takes this site's cookies with it.
      if (!navigator.sendBeacon?.(to, body)) void fetch(to, { method: "POST", body, keepalive: true, credentials: "include", mode: "no-cors" }).catch(() => {});
    } catch {
      // It never breaks the page.
    }
  };

  for (const s of SIGNS) addEventListener(s, signed, { capture: true, passive: true });
  for (const t of ["visibilitychange", "prerenderingchange"]) document.addEventListener(t, look);
  look();
})();
