import { ExampleGraph } from "./ExampleGraph";
import { demoExhbts, demoOwner } from "@/lib/exhbt";
import { frontGraphs } from "@/lib/front/preview";

const { doc } = demoExhbts.find((e) => e.slug === "power-demand")!;
/** Words of the report the project drew on. */
const From = ({ children }: { children: string }) => <span className="front-report-from">{children}</span>;
/** The words the third step came from. The line starts here. */
const Said = () => <span className="front-report-said">34 hours</span>;

/**
 * A picture of the file Alex's forecasting project was drafted from: a report, made up with the project (decision 0038). Its
 * numbers are the project's own (lib/exhbt.ts). A phone has room for the one paragraph the line would start from. A
 * screen reader and a search page pass it by.
 */
export function Report() {
  return (
    <>
      <div className="front-report front-report-page" aria-hidden data-nosnippet="">
        <p className="front-report-title">{doc.title}</p>
        <p>
          {demoOwner.name}. {doc.context}.
        </p>
        <b>Summary</b>
        <p>
          Forecasting tomorrow&rsquo;s electricity demand from the calendar works on most days and fails in a cold snap. I added one term for how slowly buildings lose heat. Over a held-out winter it cut
          the average next-day error <From>from 4.1% to 2.6%</From>.
        </p>
        <b>The question</b>
        <p>
          A cold snap pushes demand up, and buildings <From>cool slowly</From>, so the rise comes later than the drop in temperature.
        </p>
        <b>The data</b>
        <p>
          I used <From>5 winters of half-hourly demand</From>, matched to weather records for the same half-hours. Four winters were used for fitting. The fifth, October to March,{" "}
          <From>was kept back</From> and used once, at the end.
        </p>
        <b>Method</b>
        <p>
          First I set two baselines. The simpler one says that tomorrow will look like the same day last week. The better one is <From>a calendar model</From>, with <From>flags for bank holidays</From> and
          school holidays.
        </p>
        <p>
          Then I added heat loss. The model keeps a running estimate of how warm the buildings still are. It follows the outside temperature with a delay, and the size of that delay is fitted from the
          data. I tried delays from 0 to 96 hours. The best fit was <Said />.
        </p>
        <b>Checks</b>
        <p>
          I also checked the clock changes by hand, because two days a year have <From>46 or 50 half-hours</From>, and an early version of my code treated them as 48. Fixing that removed most of the early
          error.
        </p>
        {/* The figure is the graph engine's. Today's bars are another graph, and the caption would be wrong under them. */}
        {frontGraphs() && (
          <>
            <b>Results</b>
            <div className="front-report-figure">
              <ExampleGraph of="power-demand" widths={[320]} height={[150]} plain="full" />
            </div>
            <p>Figure 1. Average error on each of the 182 days, in %. Light: calendar only. Dark: with heat loss.</p>
          </>
        )}
      </div>
      <div className="front-report front-report-scrap" aria-hidden data-nosnippet="">
        <b>Method</b>
        <p>
          It follows the outside temperature with a delay, and the size of that delay is fitted from the data. I tried delays from 0 to 96 hours. The best fit was <Said />.
        </p>
      </div>
    </>
  );
}
