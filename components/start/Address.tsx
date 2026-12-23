"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useSay } from "@/components/ui/toast";
import { APEX } from "@/lib/hosts";
import type { StartState } from "@/lib/start/state";
import { JadeTick } from "./Choices";
import { takeLifted } from "./lift";
import type { Stage } from "./stage";
import "./link.css";

export type AddressProps = {
  /** The link they chose, or the one their account has. */
  link: string;
  /** Their account has it. Until then it is only chosen. */
  mine: boolean;
  s: StartState;
  stage: Stage;
};

/** Who has been told that their account had a link before, so it is said once. */
const toldOfTheirs = new WeakSet<Stage>();

/**
 * Their address at the top of the page behind the sheet, from the account on. ./Page.tsx draws it when there is one to
 * draw, and its row opens and closes there. "Make it mine" sends it here from the sheet in one move, and then the tick draws.
 */
export function Address({ link, mine, s, stage }: AddressProps) {
  const pill = useRef<HTMLParagraphElement>(null);
  const toast = useSay();

  useLayoutEffect(() => {
    const el = pill.current!;
    const from = takeLifted(stage);
    if (from?.link !== link || stage.still()) return;
    el.setAttribute("data-landing", "");
    const to = el.querySelector("span")!.getBoundingClientRect();
    // The page goes back to its top as the address arrives.
    const [left, middle] = [to.left, to.top + to.height / 2 + (el.closest(".start-wall")?.scrollTop ?? 0)];
    const flyer = document.createElement("div");
    flyer.className = "start-flyer";
    flyer.setAttribute("aria-hidden", "true");
    flyer.append(link, Object.assign(document.createElement("b"), { textContent: `.${APEX}` }));
    flyer.style.left = `${left}px`;
    flyer.style.top = `${middle - 10}px`;
    document.body.append(flyer);
    const large = Math.min(from.px / 16, (innerWidth - from.left - 8) / flyer.offsetWidth);
    const land = () => {
      flyer.remove();
      el.removeAttribute("data-landing");
      el.setAttribute("data-landed", "");
    };
    flyer.animate([{ transform: `translate(${from.left - left}px, ${from.middle - middle}px) scale(${large})` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.4,0,.2,1)" }).finished.then(land, land);
  }, [link, stage]);

  // They signed in to an account that has a link already. It stays, so the one they chose here isn't used.
  const theirs = s.who.link && s.link && !s.noLink && s.who.link !== s.link && !s.build.saved ? s.who.link : null;
  useEffect(() => {
    if (!theirs || toldOfTheirs.has(stage)) return;
    toldOfTheirs.add(stage);
    toast.say(`This account already has ${theirs}.${APEX}. We\u2019ve kept it.`);
  }, [theirs, stage, toast]);

  return (
    <p ref={pill} className="start-pill start-address-pill glass-fine" data-mine={mine ? "" : undefined}>
      <JadeTick />
      <span>{`${link}.${APEX}`}</span>
    </p>
  );
}
