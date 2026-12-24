import type { ReactNode } from "react";
import { foundTitle } from "@/lib/front/example-graphs";
import { frontGraphs } from "@/lib/front/preview";
import { AlexCard, Address, ExampleLine } from "./Alex";
import { AuthStyles } from "./AuthStyles";
import { Bars } from "./Bars";
import { FrontBar } from "./Frame";
import { CloudMarks, PlanetCloud } from "./home/Clouds";

/**
 * The new frame of Log in and Sign up (decision 0051): the same form on a solid card, over a glimpse of Alex's page, under
 * the new header. The app's own header is round every page of the app, so the stylesheet hides it here (front.css). The
 * glimpse is decoration, so a screen reader passes it by. On a laptop it holds a finding, and says that is an example.
 * app/(app)/login/AuthFrame.tsx draws it while the page says `front`.
 */
export function AuthFront({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <AuthStyles />
      <div className="front">
        <FrontBar />
        <div className="front-auth">
          <div className="front-auth-behind" aria-hidden>
            <div className="front-sheet">
              <Address on="white" />
              <AlexCard />
              <div className="front-auth-found">
                <p className="front-auth-said">{foundTitle("small-planets")}</p>
                {frontGraphs() ? (
                  <div className="front-auth-cloud">
                    <CloudMarks />
                    <PlanetCloud />
                  </div>
                ) : (
                  <Bars of="small-planets" silent />
                )}
                <ExampleLine />
              </div>
            </div>
          </div>
          <div className="front-card">
            <h1>{title}</h1>
            <div className="mt-5 flex flex-col gap-6">{children}</div>
          </div>
        </div>
      </div>
    </>
  );
}
