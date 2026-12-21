import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { WhereItGoes } from "@/components/editor/PublishWhere";
import { Preview } from "@/components/home/Preview";
import { ProjectView } from "@/components/portfolio/ProjectView";
import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { Button } from "@/components/ui/Button";
import { BUILD_IT_YOURSELF, DRAFT_WITH_AI } from "@/lib/add-exhbt";
import type { DraftVerdict } from "@/lib/drafting";
import { PLAN_NAMES, type Plan } from "@/lib/entitlements";
import { demoExhbts, demoNotes, demoOwner } from "@/lib/exhbt";
import type { Format } from "@/lib/exhbt/formats";
import { whereAPublishedExhbtGoes } from "@/lib/exhbt/publish-words";
import { WHAT_AN_EXHBT_IS } from "@/lib/exhbt/what-it-is";
import { portfolioHost, portfolioUrl } from "@/lib/hosts";
import { FREE_STAYS_PRIVATE } from "@/lib/payments";
import { DraftedArt, LayoutsArt } from "./art";
import { Glyph } from "./glyphs";
import "./add-exhbt.css";

/**
 * The Free line, said before anyone starts: on Free an exhbt is private. One component for the chooser and for the
 * draft form, so a Free account reaching either says the same sentence (job 3a; `?start=draft` skips the chooser).
 * While nobody can pay (`paymentsOpen` false, lib/stripe.ts) it says nothing about paying: FREE_STAYS_PRIVATE
 * (lib/payments.ts), which the list of exhbts and Billing say too.
 */
export function FreePrivateLine({ paymentsOpen, className = "max-w-2xl" }: { paymentsOpen: boolean; className?: string }) {
  return (
    <Text as="p" weight="semibold" className={className} data-free-private="">
      {paymentsOpen ? <>On {PLAN_NAMES.free}, an exhbt stays private: only you can see it until you pay to put it online.</> : FREE_STAYS_PRIVATE}
    </Text>
  );
}

/**
 * The page's frame: the app's mist ground and one column, shared by the chooser, the layouts and the full-plan
 * notice. The classes are the frame the upload form and the app's other one-task pages have (page.tsx), so a
 * short screen, the full-plan notice, still fills the window down to the footer.
 */
export function AddFrame({ children }: { children: React.ReactNode }) {
  return (
    <VStack className="add-exhbt min-h-[calc(100svh-4.75rem)] bg-mist px-4 pt-10 pb-16 sm:px-8 sm:pt-14">
      <VStack gap={8} className="mx-auto w-full max-w-6xl">
        {children}
      </VStack>
    </VStack>
  );
}

/**
 * The chooser's way back and heading. Portfolio first (the switch at `page`, decision 0031), the exhbts live
 * on the portfolio, so the way back goes there and the heading says where the new one goes.
 */
function Top({ portfolioFirst }: { portfolioFirst: boolean }) {
  return portfolioFirst ? (
    <>
      <Back href="/portfolio">Your portfolio</Back>
      <Heading level={1}>Add an exhbt to your portfolio</Heading>
    </>
  ) : (
    <>
      <Back href="/exhbts">Your exhbts</Back>
      <Heading level={1}>Add an exhbt to your portfolio</Heading>
    </>
  );
}

/** The way back up: from the chooser to the list of exhbts, from the layouts to the chooser. */
export function Back({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} isStandalone color="secondary" weight="semibold">
      <HStack as="span" gap={1} vAlign="center">
        <Glyph name="back" />
        {children}
      </HStack>
    </Link>
  );
}

/**
 * Where a finished exhbt goes. On a plan with a public portfolio it is the publish step's own sentence
 * (WhereItGoes); on Free, where publishing isn't included, the same promise for later and the plan rule's
 * reason (canPublish).
 */
export type Where = { live: true; liveBase: string | null } | { live: false; reason: string };

/**
 * The chooser: what an exhbt is, two ways to start of equal weight ("Draft it from my files" and "Write it
 * myself", each saying what it needs and what happens next), and where it ends up.
 *
 * Each way is one Astryx Card with one real control, a link (components/ui/Button.tsx with `href`), whose
 * press area the stylesheet stretches over the whole card. So a card is pressed anywhere, with or without
 * the page's scripts, and each is one stop for the keyboard.
 */
export function Chooser({
  draft,
  offered,
  where,
  portfolioFirst = false,
  paymentsOpen,
}: {
  draft: DraftVerdict;
  offered: readonly Format[];
  where: Where;
  portfolioFirst?: boolean;
  /** Whether anyone can pay now (lib/stripe.ts paymentsOpen): the Free line says nothing about paying while they can't. */
  paymentsOpen: boolean;
}) {
  return (
    <AddFrame>
      <VStack gap={3} hAlign="start">
        <Top portfolioFirst={portfolioFirst} />
        <Text as="p" type="large" weight="normal" color="secondary" className="max-w-2xl">
          {WHAT_AN_EXHBT_IS}
        </Text>
        {/* Before anyone starts: on Free an exhbt is private. (A plan with a public portfolio says where it goes, below.) */}
        {!where.live && (
          <FreePrivateLine paymentsOpen={paymentsOpen} />
        )}
      </VStack>

      <Grid columns={{ minWidth: 300, max: 2 }} gap={6}>
        <VStack className="add-cell">
          <Card className="add-way grow" padding={6} data-way="draft" data-off={draft.ok ? undefined : ""}>
            <VStack gap={5} height="100%">
              <DraftedArt />
              <VStack gap={2}>
                <Heading level={2}>Draft it from my files</Heading>
                <Text as="p" color="secondary">
                  Upload the report, slides, pictures or notes, or give a link. The AI writes a first version from them; you check every word.
                </Text>
                <Text as="p" type="supporting">
                  It also chooses a layout and looks in your files for the key figure.
                </Text>
              </VStack>
              {draft.ok ? (
                <VStack gap={3} className="mt-auto">
                  {/* The count wraps inside its own space beside the button, never under it: the two cards' buttons stay level. */}
                  <HStack gap={4} vAlign="center">
                    <Button href={DRAFT_WITH_AI} label="Upload my files" className="add-go shrink-0">
                      Upload my files <Glyph name="go" />
                    </Button>
                    <Text type="supporting" hasTabularNumbers className="min-w-0 text-balance">
                      {draft.left} of {draft.perPeriod} AI {draft.perPeriod === 1 ? "draft" : "drafts"} left
                    </Text>
                  </HStack>
                  <Next>You&apos;ll add your files, then get the first version to edit.</Next>
                </VStack>
              ) : (
                <VStack className="mt-auto">
                  <UpgradePrompt reason={draft.reason} upgradeTo={draft.upgradeTo} primary={false} />
                </VStack>
              )}
            </VStack>
          </Card>
        </VStack>

        <VStack className="add-cell">
          <Card className="add-way grow" padding={6} data-way="blank">
            <VStack gap={5} height="100%">
              <LayoutsArt offered={offered} />
              <VStack gap={2}>
                <Heading level={2}>Write it myself</Heading>
                <Text as="p" color="secondary">
                  Start on an empty page in the layout you choose, and type straight onto it.
                </Text>
                <Text as="p" type="supporting">
                  Nothing to upload first. You add pictures, graphs and links on the page with the “+”.
                </Text>
              </VStack>
              <VStack gap={3} className="mt-auto">
                <HStack gap={4} vAlign="center">
                  <Button href={BUILD_IT_YOURSELF} label="Choose a layout" className="add-go shrink-0">
                    Choose a layout <Glyph name="go" />
                  </Button>
                </HStack>
                <Next>You&apos;ll choose a layout, then land on the empty page.</Next>
              </VStack>
            </VStack>
          </Card>
        </VStack>
      </Grid>

      <WhereItEndsUp where={where} />
    </AddFrame>
  );
}

/** What happens straight after the button above it is pressed. */
function Next({ children }: { children: React.ReactNode }) {
  return (
    <HStack gap={1.5} vAlign="start">
      <Glyph name="next" color="secondary" className="mt-0.5 shrink-0" />
      <Text as="p" type="supporting">
        {children}
      </Text>
    </HStack>
  );
}

/**
 * Where the exhbt ends up, shown with an example: the demo's first exhbt drawn by the product's own page
 * (ProjectView) at its address, as a picture (components/home/Preview.tsx). Its person is real and its project is
 * made up, as the line beside it says.
 */
function WhereItEndsUp({ where }: { where: Where }) {
  const example = demoExhbts[0]!;
  return (
    <Section variant="transparent" dividers={["top"]} padding={0} paddingBlockStart={8}>
      <Grid columns={{ minWidth: 300, max: 2 }} gap={8} align="center">
        <VStack gap={3} hAlign="start">
          <Heading level={2}>Where it ends up</Heading>
          {where.live ? (
            <WhereItGoes liveBase={where.liveBase} hidden={false} className="text-graphite" />
          ) : (
            <Text as="p" color="secondary" data-where="later">
              {whereAPublishedExhbtGoes(portfolioHost("yourname"))} {where.reason}
            </Text>
          )}
          <Text as="p" type="supporting">
            The picture is an example. Alex McNeil is real, but the project and its numbers are made up.
          </Text>
          <Link href={`/demo/${example.slug}`} isStandalone color="primary" weight="semibold" hasUnderline>
            Open the example
          </Link>
        </VStack>
        <Preview
          url={portfolioUrl(demoOwner.username, example.slug)}
          label={`An example exhbt by ${demoOwner.name}, as it looks on a portfolio: ${example.doc.title} ${demoNotes.exhbtLabel}`}
          crop="max-h-64"
          className="add-example"
        >
          <ProjectView
            doc={example.doc}
            owner={{ name: demoOwner.name, photoUrl: null, bio: demoOwner.headline }}
            checkedOn={example.checkedOn}
            checksNote={demoNotes.ticks}
            sidebarLabels="plain"
            headingLevel="h2"
          />
        </Preview>
      </Grid>
    </Section>
  );
}

/**
 * No room on the plan for another exhbt: the plan's reason, with the upgrade offer the list of exhbts shows while anyone
 * can pay. While nobody can pay, the reason says how to make room and there is no offer (`upgradeTo` is left out,
 * roomToStart in lib/plan.ts); the way back to the list, where an exhbt is deleted, is above it.
 */
export function NoRoom({ reason, upgradeTo, portfolioFirst = false }: { reason: string; upgradeTo?: Plan; portfolioFirst?: boolean }) {
  return (
    <AddFrame>
      <VStack gap={3} hAlign="start">
        <Top portfolioFirst={portfolioFirst} />
      </VStack>
      <VStack className="max-w-2xl">
        <UpgradePrompt reason={reason} upgradeTo={upgradeTo} />
      </VStack>
    </AddFrame>
  );
}
