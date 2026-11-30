"use client";

import { useState } from "react";
import { Finish } from "@/components/finish/Finish";
import type { FinishWords } from "@/components/finish/words";
import { Button } from "@/components/ui/Button";

/** A stand-in for the publish step: one button that opens the finish, which is where focus goes back to. */
export function Stage({ words, presentation }: { words: FinishWords; presentation?: "dialog" | "bottom-sheet" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Show the finish</Button>
      <Finish open={open} onOpenChange={setOpen} words={words} presentation={presentation} />
    </>
  );
}
