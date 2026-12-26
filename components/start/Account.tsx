"use client";

import { useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import { emailStartLinkAction } from "@/app/(start)/build/actions";
import { Button } from "@/components/ui/Button";
import { APEX } from "@/lib/hosts";
import { backToBuild, type StartAccount } from "@/lib/start-types";
import { carry, senderIn } from "@/lib/with";
import { inAppBrowser } from "@/lib/start/in-app";
import { hasWork, whoOf, type StartState } from "@/lib/start/state";
import { leftForGoogle } from "./account-done";
import { inTime } from "./in-time";
import { Panel } from "./Panel";
import { OFFLINE, type ScreenProps, type Stage } from "./stage";
import { TextBox } from "./TextBox";

const SIGNED_OUT = "You\u2019ve been signed out. Sign in again and we\u2019ll carry on.";
const NOT_SENT = "We couldn\u2019t send the email just now. Your answers are safe in this browser. Try again in a minute.";
/** The longest address there is room for in the heading. */
const HEADING_MAX = 27;
/** How long "Sent again" stands before it can be sent once more. */
const SENT_FOR = 30_000;

/** The address they typed, for as long as this page is open. It is never kept in the browser. */
type Mail = { email: string; devLink?: string };
const mails = new WeakMap<Stage, Mail>();
const mailOf = (stage: Stage): Mail => mails.get(stage) ?? { email: "" };

/** The free account, in the sheet. `screen` is "account", "sent" once the email has gone, or "elsewhere" when a link was opened in a browser that never had the answers. */
export function Account(props: ScreenProps) {
  if (props.screen === "elsewhere") return <Elsewhere {...props} />;
  return props.screen === "sent" ? <Sent {...props} /> : <SignUp {...props} />;
}

/**
 * What needs the network, tried now or as soon as there is one: pressed offline, it says so and is done by itself when
 * they are back. `busy` while it runs.
 */
function useOnline(stage: Stage, field: string) {
  const waiting = useRef<(() => Promise<void>) | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = async (what: () => Promise<void>) => {
    if (running.current) return;
    waiting.current = null;
    if (!navigator.onLine) {
      waiting.current = what;
      return stage.look({ problem: { field, say: OFFLINE } });
    }
    running.current = true;
    setBusy(true);
    try {
      await what();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const again = useRef(() => {});
  useEffect(() => {
    again.current = () => {
      const what = waiting.current;
      if (!what) return;
      stage.look({ problem: null });
      void run(what);
    };
  });
  useEffect(() => {
    const online = () => again.current();
    addEventListener("online", online);
    return () => removeEventListener("online", online);
  }, []);
  return { busy, run, forget: () => void (waiting.current = null) };
}

/** How long the Google button waits for the page to go before it can be pressed again. */
const TRIP_FOR = 10_000;

/** Sends the email. What went wrong, or null once it has gone. */
async function send(stage: Stage, email: string): Promise<string | null> {
  try {
    const sent = await inTime(emailStartLinkAction(email, stage.get().build.id, senderIn(location.search)), 20_000);
    if (!sent.ok) return sent.error;
    mails.set(stage, { email, devLink: sent.devLink });
    return null;
  } catch {
    return navigator.onLine ? NOT_SENT : OFFLINE;
  }
}

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
    <path fill="#4285F4" d="M17.6 9.2c0-.6 0-1.2-.2-1.7H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.6" />
    <path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-3-2.2a5.4 5.4 0 0 1-8-2.9H1v2.3A9 9 0 0 0 9 18" />
    <path fill="#FBBC05" d="M4 10.7a5.4 5.4 0 0 1 0-3.4V5H1a9 9 0 0 0 0 8z" />
    <path fill="#EA4335" d="M9 3.6c1.3 0 2.5.4 3.4 1.3L15 2.3A9 9 0 0 0 1 5l3 2.3A5.4 5.4 0 0 1 9 3.6" />
  </svg>
);

/** What a free account keeps, of what they have given. */
function keeps(s: StartState, link: boolean) {
  if (hasWork(s)) return `A free account ${link ? "reserves your link" : "keeps your page"}. We then store your file and write up your first project.`;
  return link ? "A free account reserves your link and keeps your page." : "A free account keeps your page.";
}

function SignUp({ s, look, stage }: ScreenProps) {
  const link = s.who.link || (s.noLink ? "" : s.link);
  const address = link && `${link}.${APEX}`;
  // Signed out half way through the build: what is made so far is on their account, and the rest waits here.
  const back = s.build.begun;
  const [email, setEmail] = useState(() => mailOf(stage).email);
  const google = useGoogle(s, stage);
  const { busy, run, forget } = useOnline(stage, "email");

  // Said once, on the way back from Google.
  useEffect(() => {
    if (stage.arrived.get("error") !== "google") return;
    stage.arrived.delete("error");
    stage.look({ problem: { field: "google", say: "Google sign-in didn\u2019t work. Try again, or use your email." } });
  }, [stage]);

  useEffect(() => {
    if (back) stage.say(SIGNED_OUT);
  }, [back, stage]);

  const type = (v: string) => {
    forget();
    setEmail(v);
    if (look.problem) stage.look({ problem: null });
  };
  const next = () => {
    const to = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(to)) return stage.problem("email", "Type an email address, like alex@example.com.");
    void run(async () => {
      const no = await send(stage, to);
      if (no) return stage.problem("email", no);
      // A place of its own in the history, so the browser's Back comes back to the address.
      history.pushState({ startFrom: "make" }, "", location.href);
      stage.dispatch({ do: "sent" });
    });
  };
  // Theirs already, when they come back half way.
  const verb = back ? "Keep" : "Reserve";
  const plural = s.files.length > 1;
  const line = back ? SIGNED_OUT : keeps(s, !!link);
  return (
    <Panel q={address ? (address.length > HEADING_MAX ? `${verb} your link` : `${verb} ${address}`) : "Save your exhbt"} go="Email me a link" busy={busy} onNext={next} problem={look.problem?.say}>
      <p id="start-keeps" className="start-hint">
        {plural ? line.replace("your file", "your files") : line}
      </p>
      <div className="start-stack">
        {google.offered && (
          <Button size="xl" className="start-google" label="Continue with Google" loading={google.going} onClick={() => void run(google.go)}>
            <GoogleMark />
            Continue with Google
          </Button>
        )}
        <TextBox field="email" type="email" label="Email" value={email} onType={type} wrong={look.problem?.field === "email"} inputMode="email" autoComplete="email" autoCapitalize="none" enterKeyHint="send" hasSpellCheck={false} aria-describedby="start-keeps" />
      </div>
      <p className="start-small start-agree" data-agree-line="">
        If you already have an account, use the same email. By continuing you agree to the{" "}
        <NextLink href="/legal/terms" prefetch={false} target="_blank" className="link">terms</NextLink>. The{" "}
        <NextLink href="/legal/privacy" prefetch={false} target="_blank" className="link">privacy policy</NextLink> says how we use your data.
      </p>
    </Panel>
  );
}

/**
 * Google, where the server offers it, this is a browser it will sign someone in from, and everything they have given is
 * kept here to come back to. It leaves this page, so what is kept is asked about again as it is pressed.
 */
function useGoogle(s: StartState, stage: Stage) {
  const [offered, setOffered] = useState(() => stage.known.google && !inAppBrowser(navigator.userAgent));
  const [going, setGoing] = useState(false);
  const held = () => {
    const now = stage.get();
    if (!stage.store.shown().look.holds) return Promise.resolve(false);
    return stage.keep.write(now) === "kept" ? stage.keep.holds(now.files.filter((f) => !f.fileId && f.status !== "bad").map((f) => f.id)) : Promise.resolve(false);
  };
  const files = s.files;
  useEffect(() => {
    let over = false;
    if (stage.known.google) void held().then((yes) => !over && !yes && setOffered(false));
    return () => void (over = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `held` reads the newest answers itself
  }, [stage, files]);
  useEffect(() => {
    // A browser that kept the page as it was shows the button ready again when they come back from Google's.
    const shown = (e: PageTransitionEvent) => e.persisted && setGoing(false);
    addEventListener("pageshow", shown);
    return () => removeEventListener("pageshow", shown);
  }, []);
  const go = async () => {
    if (!(await held())) return setOffered(false);
    setGoing(true);
    leftForGoogle();
    // The sheet is a form already, so this one stands by itself. It posts to where every Google log-in starts (app/auth/google/route.ts).
    const form = Object.assign(document.createElement("form"), { method: "post", action: "/auth/google", hidden: true });
    form.append(Object.assign(document.createElement("input"), { name: "next", value: carry(backToBuild(stage.get().build.id), senderIn(location.search)) }));
    document.body.append(form);
    form.submit();
    form.remove();
    // Still here: the trip was lost, or they stopped it. The button can be pressed again.
    setTimeout(() => setGoing(false), TRIP_FOR);
  };
  return { offered, going, go };
}

function Sent({ s, look, stage }: ScreenProps) {
  const [again, setAgain] = useState(false);
  const { devLink } = mailOf(stage);
  const given = !hasWork(s) ? "are" : s.files.length > 1 ? "and files are" : "and file are";
  const { holds } = look;
  // This tab is the only one with their answers, so it asks whether they have signed in each time they come back to it.
  useEffect(() => {
    if (holds) return;
    const back = async () => {
      if (document.visibilityState !== "visible") return;
      const res = await fetch("/api/build/state", { cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(() => null);
      if (res?.ok) stage.dispatch({ do: "signed-in", who: whoOf((await res.json()) as StartAccount) });
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [holds, stage]);
  const { run } = useOnline(stage, "sent");
  useEffect(() => {
    if (!again) return;
    const ready = setTimeout(() => setAgain(false), SENT_FOR);
    return () => clearTimeout(ready);
  }, [again]);
  const resend = () => {
    if (again) return;
    void run(async () => {
      const no = await send(stage, mailOf(stage).email);
      stage.look({ problem: no ? { field: "sent", say: no } : null });
      if (no) return;
      setAgain(true);
      stage.say("Sent again.");
    });
  };
  return (
    <Panel
      q="Open the link we emailed you"
      problem={look.problem?.say}
      ways={[
        { label: again ? "Sent again" : "Send it again", onClick: resend },
        { label: "Use a different email", onClick: stage.back },
      ]}
    >
      <p className="start-hint">
        {holds ? `Open it on this device, in this browser. Your answers ${given} kept here, and nowhere else.` : `This browser won’t keep your answers. Leave this tab open, open the link in another, then come back to this one.`}
      </p>
      {devLink && (
        <p className="start-small start-after">
          Development only: <a href={devLink} className="link">open the link</a>
        </p>
      )}
    </Panel>
  );
}

function Elsewhere({ look, stage }: ScreenProps) {
  return (
    <Panel glass="solid" q={"You\u2019re signed in"} go="Start here" onNext={() => stage.dispatch({ do: "aside", aside: null })}>
      <p className="start-hint">Your answers and file {look.holds ? "stayed in the browser" : "are in the tab"} you started in. Go back to it, or start here.</p>
    </Panel>
  );
}
