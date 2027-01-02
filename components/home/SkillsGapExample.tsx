import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { GAP_IDEAS } from "@/lib/front/gaps-example";
import { SOURCING_LINE } from "@/lib/jobs/claim";
import { ExampleRadar } from "./ExampleRadar";
import { StartForm } from "./StartForm";

/**
 * "Build your roadmap if you're not sure what to make." (decision 0033, beat six): the way in for someone with
 * nothing to show yet. The real radar beside the real way into the builder, the job field (StartForm).
 * Its button is ink: the page's one mint action is the hero's.
 */
export function SkillsGapExample() {
  return (
    <section aria-labelledby="gaps-example" className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[72rem] gap-12 px-4 py-20 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-28">
        <div>
          <Heading level={2} type="display-2" id="gaps-example">
            Build your roadmap if you&rsquo;re not sure what to make.
          </Heading>
          <Text as="p" display="block" type="large" color="secondary" className="mt-5 max-w-[34rem]">
            Free. Say which job you want and see what it asks for and where you stand, with no account. For the
            project ideas that would close the gaps, we ask for your name and email.
          </Text>
          <Text as="p" display="block" color="secondary" className="mt-3 max-w-[34rem]">
            {SOURCING_LINE}
          </Text>
          <div className="mt-8">
            <StartForm id="start-roadmap" tone="band" />
          </div>
        </div>
        {/* Two of the three ideas: no project here touches A/B testing, so it is still short after them. */}
        <ExampleRadar ideas={GAP_IDEAS.slice(0, 2)} />
      </div>
    </section>
  );
}
