"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { countLeaving } from "@/components/site/count";
import { Button } from "@/components/ui/Button";
import { advertHash, isAdvert } from "@/lib/roadmap/advert";
import { senderIn } from "@/lib/with";

const BUILDER = "/roadmap/new";
const letters = (s: string) => s.replace(/\s/g, "");

/** What the address brought that the builder's gets too: an ad's utm_* and whoever sent them (lib/with.ts). */
function carriedIn(search: string, known: string | null): Record<string, string> {
  const ad = [...new URLSearchParams(search)].filter(([k, v]) => k.startsWith("utm_") && v).map(([k, v]) => [k, v.slice(0, 100)] as const);
  const sender = known ?? senderIn(search);
  return { ...Object.fromEntries(ad), ...(sender ? { with: sender } : {}) };
}

/**
 * The big "start" control: one role field and the primary button. A plain GET form,
 * so it works without JavaScript and pre-fills the roadmap builder via ?role=.
 * On a mint or wash band (`tone="band"`) the button switches to ink so it doesn't disappear.
 *
 * A whole advert pasted here goes to the builder's own box for one, after the # of its address (advertHash): too long for the
 * rest of an address, and nobody's log has it. The field takes the line breaks out of what is pasted, so the paste is kept as it came.
 *
 * The page is one finished copy for everybody (lib/edge-copies.ts), so what an ad put in its address is read here and not on the
 * server. `sender` is there already, for a press before this script has come: a page from somebody's link has a copy of its own,
 * and a landing page has its own name for everybody (landingSender, lib/landings.ts).
 *
 * The pill and the button inside it are concentric: the field is the button's height, so the gap
 * round the button is the pill's padding on every side. The field can shrink (min-w-0) and the
 * button can't, so the label never clips; below sm they stack, the button full width.
 */
export function StartForm({ id, tone = "white", sender = null }: { id: string; tone?: "white" | "band"; sender?: string | null }) {
  const field = useRef<HTMLInputElement>(null);
  const pasted = useRef("");
  const [carried, setCarried] = useState<Record<string, string>>(sender ? { with: sender } : {});
  useEffect(() => setCarried(carriedIn(location.search, sender)), [sender]);

  const send = (e: FormEvent) => {
    countLeaving(BUILDER);
    const typed = field.current!.value, whole = letters(typed) === letters(pasted.current) ? pasted.current : typed;
    if (!isAdvert(whole)) return;
    e.preventDefault();
    const words = new URLSearchParams(carried).toString();
    location.assign(`${BUILDER}${words && `?${words}`}${advertHash(whole)}`);
  };
  return (
    <form action={BUILDER} method="get" onSubmit={send} className="w-full max-w-[40rem]">
      {Object.entries(carried).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor={id} className="sr-only">
        Describe the job you want
      </label>
      <div className="flex flex-col gap-2 rounded-[28px] border-[1.5px] border-ink bg-surface p-2 shadow-[0_18px_44px_rgb(14_15_18_/_0.10)] has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-ink sm:flex-row sm:items-center sm:rounded-full">
        <input
          ref={field}
          id={id}
          name="role"
          type="text"
          autoComplete="organization-title"
          placeholder="Describe the job you want"
          onPaste={(e) => void (pasted.current = e.clipboardData.getData("text/plain"))}
          className="h-14 min-h-14 w-full min-w-0 flex-1 rounded-full bg-transparent pr-2 pl-5 text-left text-ellipsis text-[1.125rem] font-medium text-ink placeholder:font-normal placeholder:text-slate focus-visible:shadow-none focus-visible:outline-none sm:text-[1.2rem]"
        />
        <Button type="submit" size="xl" variant={tone === "band" ? "ink" : "primary"} className="w-full shrink-0 whitespace-nowrap sm:w-auto">
          Build your roadmap
        </Button>
      </div>
    </form>
  );
}
