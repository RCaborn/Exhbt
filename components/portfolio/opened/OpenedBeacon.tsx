"use client";

import { useEffect } from "react";
import { APP_HOST, parseHost } from "@/lib/hosts";
import { NOT_SEEN, SIGNS, stillToWait, turned } from "@/lib/opened/visit";

/**
 * Tells us that a person has a job link's page on their screen (decision 0059). It is only on the public page of a link whose
 * owner is shown when it is opened (../themes/pages.tsx), which says so at its foot. Once the page has been looked at for long
 * enough (lib/opened/visit.ts) it sends the page's path, once, and stops. It keeps nothing in the browser, reads nothing
 * of the visitor, and sends nothing for one who asks not to be tracked or for a browser being driven by a program.
 */
export function OpenedBeacon() {
  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl || nav.webdriver) return;
    const onScreen = () => document.visibilityState === "visible" && !(document as Document & { prerendering?: boolean }).prerendering;

    let watch = NOT_SEEN;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const now = performance.now();
      watch = turned(watch, onScreen(), now);
      clearTimeout(timer);
      const left = stillToWait(watch, now);
      if (left === null) return;
      if (left > 0) timer = setTimeout(look, left);
      else {
        stop();
        send();
      }
    };
    const sign = (e: Event) => {
      if (!e.isTrusted) return;
      for (const s of SIGNS) removeEventListener(s, sign, true);
      watch = { ...watch, sign: true };
      look();
    };
    function stop() {
      clearTimeout(timer);
      for (const s of SIGNS) removeEventListener(s, sign, true);
      for (const t of ["visibilitychange", "prerenderingchange"]) document.removeEventListener(t, look);
    }

    for (const s of SIGNS) addEventListener(s, sign, { capture: true, passive: true });
    for (const t of ["visibilitychange", "prerenderingchange"]) document.addEventListener(t, look);
    look();
    return stop;
  }, []);
  return null;
}

/** To the app's own host, where the owner's log-in cookie comes along: their own openings are left out there. */
function send() {
  const { hostname, protocol, port, pathname } = location;
  const url = `${parseHost(hostname).kind === "portfolio" ? `${protocol}//${APP_HOST}${port && `:${port}`}` : ""}/api/opened`;
  const body = JSON.stringify({ p: pathname });
  try {
    // A string goes as text/plain, which needs no preflight, and a beacon takes this site's cookies with it.
    if (!navigator.sendBeacon?.(url, body)) void fetch(url, { method: "POST", body, keepalive: true, credentials: "include", mode: "no-cors" }).catch(() => {});
  } catch {
    // It never breaks the page.
  }
}
