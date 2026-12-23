"use client";

import { useEffect, type ComponentType, type RefObject } from "react";
import { ToastViewport, useToast } from "@astryxdesign/core/Toast";
import type { Screen } from "@/lib/start/state";
import { Account } from "./Account";
import { Clear, InApp, Moved, Pause, Welcome } from "./Asides";
import { Building } from "./Building";
import { Done } from "./Done";
import { Heading } from "./Heading";
import { Link } from "./Link";
import type { ScreenProps } from "./stage";
import { Studying } from "./Studying";
import { Whole } from "./Whole";
import { Work } from "./Work";

/** Everything on the start that its first question doesn't use. It comes as one file, after that question is up (./late.ts). */

export { Address } from "./Address";
export { Hung } from "./Hung";

export const SCREENS: Record<Exclude<Screen, "name" | "saving" | "leave">, ComponentType<ScreenProps>> = {
  heading: Heading, studying: Studying, work: Work, full: Work, link: Link,
  account: Account, sent: Account, elsewhere: Account, build: Building, done: Done,
  welcome: Welcome, pause: Pause, clear: Clear, moved: Moved, "in-app": InApp,
};

export type Toast = (line: string) => void;
type Holds = { hold: RefObject<Toast | null>; unsaid: RefObject<string[]> };
/** At the foot a toast would lie on the sheet's button, so here they come in at the top, over the page. `hold` is given how to say one, and what was said before then is said first. */
export function Toasts(props: Holds) {
  return (
    <ToastViewport position="topStart">
      <Say {...props} />
    </ToastViewport>
  );
}
function Say({ hold, unsaid }: Holds) {
  const show = useToast();
  useEffect(() => {
    hold.current = (line) => void show({ body: <Whole>{line}</Whole> });
    for (const line of unsaid.current.splice(0)) hold.current(line);
  });
  return null;
}
