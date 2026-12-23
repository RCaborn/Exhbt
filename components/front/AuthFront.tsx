import type { ReactNode } from "react";
import { foundTitle } from "@/lib/front/example-graphs";
import { AlexCard, Address } from "./Alex";
import { AuthStyles } from "./AuthStyles";
import { ExampleGraph } from "./ExampleGraph";

/**
 * The new frame of Log in and Sign up (decision 0051): the same form on a solid card, over a glimpse of Alex's page. The
 * glimpse is decoration, so a screen reader passes it by. app/(app)/login/AuthFrame.tsx draws it while the page says `front`.
 */
export function AuthFront({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <AuthStyles />
      <div className="front-auth">
        <div className="front-auth-behind" aria-hidden>
          <div className="front-sheet">
            <Address on="white" />
            <AlexCard />
            <div className="front-auth-found">
              <p>{foundTitle("small-planets")}</p>
              <ExampleGraph of="small-planets" widths={[1000]} height={[460]} plain="full" silent />
            </div>
          </div>
        </div>
        <div className="front-card">
          <h1>{title}</h1>
          <div className="mt-5 flex flex-col gap-6">{children}</div>
        </div>
      </div>
    </>
  );
}
