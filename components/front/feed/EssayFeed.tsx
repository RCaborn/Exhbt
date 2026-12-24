import { frontGraphs } from "@/lib/front/preview";
import { Dates } from "./Dates";
import { Cut, Feed } from "./Feed";
import { essayDoc } from "./Sheet";

/**
 * "Essays too.": an essay goes in under the glass and its dates come out on a line. A hand moves this one, never the scroll.
 * Today's graphs have none for dates, so with graphs off there is nothing here.
 */
export function EssayFeed({ graphs = frontGraphs() }: { graphs?: boolean }) {
  if (!graphs) return null;
  return (
    <section className="front-essay" aria-labelledby="front-essay">
      <div className="front-wrap">
        <h2 className="front-h2" id="front-essay">
          Essays too.
        </h2>
        <Feed by="hand" turns="Turn the essay into the page" names={["Essay.docx"]}>
          <Cut file={{ name: "Essay.docx", html: essayDoc }}>
            <h3 className="front-found">The fire, the commission and the election</h3>
            <Dates />
          </Cut>
        </Feed>
        <p className="front-fact">The essay is made up.</p>
      </div>
    </section>
  );
}
