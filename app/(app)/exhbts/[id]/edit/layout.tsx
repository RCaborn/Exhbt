import type { ReactNode } from "react";
import type { EditorKind } from "@/lib/editor-kind";
import { editorServed } from "@/lib/editor-kind-server";
import { portfolioServed } from "@/lib/portfolio-kind-server";
import { EditorServed } from "./served";

/**
 * The edit route's layout, there only for its error page (error.tsx): it says which editor the switch serves
 * this person, as the page decides it (decision 0026, "The switch"), and where the way back goes. A layout sits
 * outside its route's error boundary, so this is known when the page itself fails on the server. The error page
 * reads `?editor=classic` itself. If even this fails, the error page goes by the address alone, as it did before.
 */
export default async function EditLayout({ children }: { children: ReactNode }) {
  let kind: EditorKind | null = null;
  let portfolioFirst = false;
  try {
    kind = await editorServed();
    portfolioFirst = (await portfolioServed()) === "page";
  } catch (e) {
    console.error("The edit route could not tell which editor it serves:", e);
  }
  return <EditorServed kind={kind} portfolioFirst={portfolioFirst}>{children}</EditorServed>;
}
