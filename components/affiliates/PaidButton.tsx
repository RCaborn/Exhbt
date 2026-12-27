"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { paidAction, unpaidAction } from "@/app/(app)/admin/affiliates/actions";
import { Button } from "@/components/ui/Button";
import { Confirm } from "@/components/ui/Confirm";
import { Notice } from "@/components/ui/Notice";

/** What came of a press: why nothing was changed, or null, and what to say when it went well. */
const Say = createContext<(wrong: string | null, done: string) => void>(() => {});

/**
 * Says what came of a press, above the lists. A button here goes away with its row, and the focus would go with it, so the focus
 * comes to the words.
 */
export function Told({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<{ wrong: boolean; words: string } | null>(null);
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (said) at.current?.focus();
  }, [said]);
  return (
    <Say.Provider value={(wrong, done) => setSaid({ wrong: !!wrong, words: wrong ?? done })}>
      <div ref={at} tabIndex={-1} className="aff-said-above">{said && <Notice status={said.wrong ? "error" : "success"} title={said.words} />}</div>
      {children}
    </Say.Provider>
  );
}

/** Marks one person's payment, exactly the sales `shown` holds, once they have said yes. Pressed second, it says who was first. */
export function PaidButton({ shown, sum, to, reference }: { shown: string; sum: string; to: string; reference: string }) {
  const [open, setOpen] = useState(false);
  const say = useContext(Say);
  const did = useRef<{ wrong: string | null } | null>(null);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} label={`I’ve paid them ${sum}, ${to}`}>
        I’ve paid them {sum}
      </Button>
      <Confirm
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next && did.current) say(did.current.wrong, `${sum} to ${to} is marked as paid.`);
          did.current = null;
        }}
        title={`Mark ${sum} to ${to} as paid?`}
        body={`Do this once your transfer has gone, with the reference ${reference}. Their dashboard will say they’ve been paid.`}
        confirmLabel="Mark as paid"
        look="primary"
        onConfirm={async () => {
          did.current = { wrong: await paidAction(shown) };
        }}
      />
    </>
  );
}

/** Takes a payment back that was marked by mistake. It can be marked again, so it asks nothing first. */
export function UndoButton({ reference, sum, to }: { reference: string; sum: string; to: string }) {
  const [busy, setBusy] = useState(false);
  const say = useContext(Say);
  return (
    <Button
      size="sm"
      loading={busy}
      label={`Undo ${sum} to ${to}`}
      onClick={async () => {
        setBusy(true);
        const wrong = await unpaidAction(reference).catch(() => "That didn’t work, and nothing has changed. Try again.");
        setBusy(false);
        say(wrong, `${sum} to ${to} is no longer marked as paid.`);
      }}
    >
      Undo
    </Button>
  );
}
