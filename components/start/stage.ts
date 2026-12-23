"use client";

import { createContext, useContext, type RefObject } from "react";
import type { StartKnown } from "@/lib/start-types";
import type { Keep } from "@/lib/start/keep";
import type { KeptStart, Screen, StartAction, StartState } from "@/lib/start/state";
import type { Landing } from "./field";
import type { Look, StartStore } from "./store";

/** What every screen of the start can do. One object for as long as the page is open, so it can sit in an effect's list. */
export type Stage = {
  known: StartKnown;
  /** The query the page was opened with. Google's "error=google" is in here, after the address has been tidied. */
  arrived: URLSearchParams;
  store: StartStore;
  keep: Keep<KeptStart>;
  /** The newest answers, whatever has been drawn. */
  get: () => StartState;
  /** An action for the reducer (lib/start/state.ts). `from`: what was pressed, and the new dots fly out of it. */
  dispatch: (a: StartAction, from?: Element | null) => StartState;
  look: (p: Partial<Look>) => void;
  /** What Continue does: says what is missing, or goes on, and then `said` is read out. */
  next: (said?: string) => boolean;
  /** Why it can't go on. Drawn over the button, read out, and the field with that `data-field` gets the focus. */
  problem: (field: string, say: string) => void;
  back: () => void;
  /** One polite line for a screen reader, after the focus has moved. Gone after 4 seconds. */
  say: (line: string) => void;
  /** One line at the top of the window, for a few seconds. */
  toast: (line: string) => void;
  /** Work a key sets off, done after the key has painted. `flush` does it now. */
  later: (name: string, f: () => void) => void;
  flush: () => void;
  /** The dots from the thing pressed, when the answer came some other way. */
  burst: (from: Element | null) => void;
  /** The dots on the page fly to where `to` says and are gone when `done` is told how many there were (./field.ts). */
  gather: (to: (i: number, n: number) => Landing, done: (seen: number) => void) => void;
  /** Chooses the dots `gather` will fly, ahead of time, so the flight starts at once. */
  ready: () => void;
  /** Whether less motion is asked for. */
  still: () => boolean;
  /** A phone with its keyboard up. */
  typing: () => boolean;
  /** Close: asks what to do with the answers. */
  pause: () => void;
  /** The answers and files go from this browser and the start begins again. */
  clear: () => void;
  /** The newest answers from the other tab, and this one writes from now on. */
  takeOver: () => void;
  /** Goes to another page. The answers are written first, or with `kept` false they are cleared. */
  leave: (href: string, kept?: boolean) => void;
  /** Somebody else is signed in now, or nobody is: the page is asked for again, and this tab writes nothing more. */
  restart: (leaving?: boolean) => void;
};

/** Said wherever a press needs the network and there is none. */
export const OFFLINE = "You’re offline. We’ll carry on when you’re back.";

/** What a screen is given. `screen` is which one, for the files that draw more than one. */
export type ScreenProps = { screen: Screen; s: StartState; look: Look; stage: Stage };

/** What Enter and the main button do, set by the screen that is up (./Panel.tsx). */
export const NextContext = createContext<RefObject<(() => void) | null> | null>(null);
export const useNext = () => useContext(NextContext)!;
