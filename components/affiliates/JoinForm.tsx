"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { InputGroup, InputGroupText } from "@astryxdesign/core/InputGroup";
import { TextInput } from "@astryxdesign/core/TextInput";
import Link from "next/link";
import { askName, joinAction, type Joined } from "@/app/(app)/affiliates/actions";
import { Button } from "@/components/ui/Button";
import { CheckboxField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useTypedEarly } from "@/components/ui/typed-early";
import { affiliateLink, NAME_MAX, nameProblem, ON_A_STUDENT_VISA, plainLetters } from "@/lib/affiliates";

const HOST = affiliateLink("").replace("https://", "");
const tidy = (typed: string) => plainLetters(typed.toLowerCase()).replace(/^.*\/with\//, "").replace(/[\s_.]+/g, "-").replace(/[^a-z0-9-]/g, "").slice(0, NAME_MAX);

/** The name in the link, looked up as they type, three ticks and one button. It posts without the script too, though only the script says what was wrong. */
export function JoinForm() {
  const [did, act, busy] = useActionState<Joined, FormData>(joinAction, null);
  const [name, setName] = useState("");
  const [visa, setVisa] = useState(false);
  /** What the server said, and of which name. */
  const [heard, setHeard] = useState<{ name: string; no: string | null } | null>(null);
  const [changed, setChanged] = useState(false);
  const input = useTypedEarly((typed) => setName(tidy(typed)));

  useEffect(() => {
    if (nameProblem(name)) return;
    let gone = false;
    const t = setTimeout(() => {
      askName(name).then((no) => !gone && setHeard({ name, no }), () => {});
    }, 350);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [name]);
  // Refused by the server: the field it is about has the cursor, and the refusal stands until they change it.
  useEffect(() => {
    setChanged(false);
    if (did?.at === "name") input.current?.focus();
  }, [did, input]);

  const refused = did?.at === "name" && !changed ? did.error : null;
  const no = refused ?? (name ? (nameProblem(name) ?? (heard?.name === name ? heard.no : null)) : null);
  const free = !no && heard?.name === name && !!name;
  return (
    <form
      action={act}
      // Sent from here once the script is running, for React unticks every box of a form it has sent itself.
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => act(form));
      }}
      noValidate
      className="aff-join"
    >
      <div>
        <InputGroup label="Your link" size="lg">
          <InputGroupText>{HOST}</InputGroupText>
          <TextInput
            ref={input}
            label="Your name in the link"
            isLabelHidden
            htmlName="name"
            size="lg"
            value={name}
            onChange={(typed) => {
              setName(tidy(typed));
              setChanged(true);
            }}
            autoComplete="off"
            hasSpellCheck={false}
            hasAutoCorrect={false}
            autoCapitalize="none"
            aria-describedby="aff-name-said"
            status={refused ? { type: "error" } : undefined}
          />
        </InputGroup>
        <p id="aff-name-said" role="status" className="aff-said" data-free={free || undefined} data-no={refused ? "" : undefined}>
          {no ?? (free ? "It’s free. You can’t change it later." : name ? "Checking" : "Your name, or your society’s. Everybody who opens the link sees it, and you can’t change it later.")}
        </p>
      </div>
      <div className="aff-ticks">
        <CheckboxField name="adult" label="I’m 18 or over" />
        <CheckboxField name="ad" label="I’ll say it’s an ad" hint="We give you pictures and words with “Ad” already on them." />
        <CheckboxField name="visa" label="I’m on a Student visa" checked={visa} onChange={setVisa} />
        <div role="status">{visa && <p className="aff-told">{ON_A_STUDENT_VISA}</p>}</div>
      </div>
      {!visa && (
        <>
          {did?.at === "ticks" && <Notice status="error" title={did.error} />}
          <div>
            <Button type="submit" variant="primary" size="lg" loading={busy}>
              Make my link
            </Button>
            <p className="aff-small">
              Making a link means you agree to the <Link href="/affiliates/terms" className="link">terms for affiliates</Link>.
            </p>
          </div>
        </>
      )}
    </form>
  );
}
