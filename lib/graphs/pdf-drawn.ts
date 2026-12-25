import type { ReadFile } from "./read";

/** Graphs read back out of a PDF's own drawing. The site doesn't have that reader yet, so a PDF gives its words. The engine's own copy of this file is the reader. */
export const drawnIn = async (_pdf: unknown, _file: string, _out: ReadFile): Promise<void> => undefined;
