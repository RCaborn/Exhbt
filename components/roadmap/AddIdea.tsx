"use client";

import { useRef, type ComponentProps } from "react";
import { Answered } from "@/app/(app)/exhbts/new/OneAtATime";
import { Button } from "@/components/ui/Button";

/** "Add as a project" (BuildThis): a second press waits for the server's answer to the first, or a double click makes two projects. It works before the page's scripts do. */
export function AddIdea(button: Pick<ComponentProps<typeof Button>, "label" | "formAction" | "children">) {
  const sent = useRef(false);
  return (
    <>
      <Button
        {...button}
        type="submit"
        size="sm"
        onClick={(e) => {
          if (sent.current) e.preventDefault();
          sent.current = true;
        }}
      />
      <Answered then={() => (sent.current = false)} />
    </>
  );
}
