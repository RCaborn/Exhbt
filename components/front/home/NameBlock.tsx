import type { ReactNode } from "react";
import { BuildButton } from "@/components/front/Action";
import { Bars } from "@/components/front/Bars";
import { demoOwner } from "@/lib/exhbt";
import { ACTION, actionHref } from "@/lib/front/action";
import { graphsOn } from "@/lib/graphs-switch";
import { APEX } from "@/lib/hosts";
import { startWaysIn } from "@/lib/start-everyone-server";
import { PlanetCloud } from "./Clouds";
import { NameFormApart } from "./NameFormApart";
import "./own.css";

/**
 * A name typed, seen as an address and as a page, and the one action. The last block of Home, and with `as="h1"` all of the
 * ads page. `title` is its heading, broken where the drawing breaks it, and `note` a line under the button. Until the
 * start's ways in are open there is nowhere for a name to go, so it is Alex's address and the button. With graphs on, the
 * page needs <CloudMarks /> before it.
 */
export async function NameBlock({ title, as: Heading = "h2", note, graphs = graphsOn() }: { title: readonly string[]; as?: "h1" | "h2"; note?: ReactNode; graphs?: boolean }) {
  const start = await startWaysIn();
  return (
    <section className="front-own" data-start={start || undefined} data-page={Heading === "h1" || undefined} aria-labelledby="own">
      <div className="front-wrap">
        <Heading className="front-h2" id="own">
          {start
            ? title.map((l, i) => (
                <span key={l}>
                  {l}
                  {i < title.length - 1 && " "}
                </span>
              ))
            : "Your own address."}
        </Heading>
        {start ? (
          <NameFormApart to={await actionHref()} action={ACTION} example={demoOwner.username} note={note}>
            <p className="front-yours-line">{demoOwner.name}&rsquo;s graph. Yours goes here.</p>
            <div className="front-yours-graph" aria-hidden>
              {graphs ? <PlanetCloud /> : <Bars of="small-planets" plain />}
            </div>
          </NameFormApart>
        ) : (
          <>
            <p className="front-url" data-mine style={{ "--em": 9.4 } as React.CSSProperties}>
              <b>{demoOwner.username}</b>
              <span>.{APEX}</span>
            </p>
            <BuildButton size="xl" variant="ink" />
          </>
        )}
      </div>
    </section>
  );
}
