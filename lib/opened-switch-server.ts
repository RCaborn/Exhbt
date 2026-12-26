import "server-only";
import { openedOn } from "./opened-switch";
import { told } from "./pages-told";

/** Whether everyone's job links show when they've been opened. On its own, because a visitor's page asks it, and that page brings nothing of the other parts (e2e/refresh-rules.spec.ts). */
export const openedSwitch = (): Promise<boolean> => told("opened", openedOn);
