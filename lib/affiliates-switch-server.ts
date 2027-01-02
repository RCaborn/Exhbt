import "server-only";
import { affiliatesOn } from "./affiliates-switch";
import { told } from "./pages-told";

/** Whether everyone has affiliates. On its own, because sign-in, the webhook and public pages ask it, and they bring nothing of the other parts. */
export const affiliatesSwitch = (): Promise<boolean> => told("affiliates", affiliatesOn);
