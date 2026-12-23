"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { EditorKind } from "@/lib/editor-kind";

/**
 * Which editor the switch serves on this route (lib/editor-kind.ts), null where it could not be told, and whether the
 * way back is to the person's exhbt (`portfolioFirst`, decision 0031). The route's layout hands both to its error page
 * (error.tsx), which is drawn in the browser and cannot read the request.
 */
type Told = { kind: EditorKind | null; portfolioFirst: boolean };
const Served = createContext<Told>({ kind: null, portfolioFirst: false });

export function EditorServed({ kind, portfolioFirst, children }: Told & { children: ReactNode }) {
  return <Served.Provider value={{ kind, portfolioFirst }}>{children}</Served.Provider>;
}

export const useEditorServed = () => useContext(Served);
