"use client";

import { useEffect } from "react";

/**
 * What a button needs from script to answer (decision 0043), once for the whole site (app/layout.tsx). It draws
 * nothing. It writes where the mouse is on the button under it, and app/globals.css ("Buttons that answer") puts the
 * light there; and it marks a button pressed with Enter for the 90ms a press takes to go down, because Enter has no
 * :active. Touch is Astryx's own. It listens to nothing while reduced motion is asked for.
 */
export function ButtonLight() {
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const hovers = matchMedia("(hover: hover) and (pointer: fine)");
    const button = (e: Event) => (e.target as Element).closest?.<HTMLElement>(".astryx-button");
    const light = (e: PointerEvent) => {
      const b = button(e);
      if (!b) return;
      const box = b.getBoundingClientRect();
      b.style.setProperty("--light-x", `${e.clientX - box.left}px`);
      b.style.setProperty("--light-y", `${e.clientY - box.top}px`);
    };
    const press = (e: KeyboardEvent) => {
      const b = e.key === "Enter" && !e.repeat && button(e);
      if (!b) return;
      b.toggleAttribute("data-pressed", true);
      setTimeout(() => b.removeAttribute("data-pressed"), 90);
    };
    const listen = () => {
      const say = (on: boolean) => (on ? "addEventListener" : "removeEventListener");
      document[say(!still.matches && hovers.matches)]("pointermove", light as EventListener, { passive: true });
      document[say(!still.matches)]("keydown", press as EventListener, true);
    };
    listen();
    still.addEventListener("change", listen);
    hovers.addEventListener("change", listen);
    return () => {
      still.removeEventListener("change", listen);
      hovers.removeEventListener("change", listen);
      document.removeEventListener("pointermove", light);
      document.removeEventListener("keydown", press, true);
    };
  }, []);
  return null;
}
