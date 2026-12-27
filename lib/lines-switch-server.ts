import "server-only";
import { linesOn } from "./lines-switch";
import { told } from "./pages-told";

/** Whether everyone with job links gets the lines for a job. On its own, because the privacy page asks it, and that page brings nothing of the other parts. */
export const linesSwitch = (): Promise<boolean> => told("lines", linesOn);
