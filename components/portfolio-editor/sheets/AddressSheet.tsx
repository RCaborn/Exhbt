"use client";

import { useState, type ReactNode } from "react";
import { Check, Circle, Copy } from "lucide-react";
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { useToast } from "@astryxdesign/core/Toast";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { UsernameForm } from "@/app/(app)/portfolio/UsernameForm";
import { freeFinish } from "@/components/finish/words";
import { Button } from "@/components/ui/Button";
import { portfolioHost } from "@/lib/hosts";
import { useListedLive } from "../bar/hooks";
import { usePortfolioApi, usePortfolioData, usePortfolioState } from "../runtime";
import { Sheet } from "../ui/Sheet";

/*
 * The address sheet (decision 0031, "Address, share, hide from search"; `open("address")`, the bar's
 * "Claim your address", "Share", or "Your address" on Free). On a plan that can claim: the step builder's own UsernameForm, as it
 * is (its live check, its hourly limit, its 30-day redirect; never autosaved), then the address with
 * Copy link, Change and "Hide from search", then what is still to do before the page is online. Where
 * the plan cannot claim, which plan gives an address, its reason and the upgrade, or while payments
 * aren't open that they aren't (on Free the bar's green button is then the next building step, and this
 * sheet is opened from the bar's menu: EditorBar.tsx, usePrimary). A claim revalidates /portfolio on the
 * server (claimUsernameAction), so the new address arrives in the editor's data by itself.
 */

/**
 * The plan that gives an address and an address as it would look, named as Free's finish names them
 * (components/finish/words.ts), so the sheet and the finish call each thing by one name.
 */
const FREE = freeFinish({ portfolioHref: "/portfolio" });

/** The sheet's title and first line, by where the person stands: the words a stranger reads first. */
export const ADDRESS_WORDS = {
  title: "Your address",
  claim: `Your address is the link to your exhbt, like ${portfolioHost("name")}. You send it with applications and put it on your CV.`,
  // On Free the first one is reserved, and nothing opens at it (lib/link-rules.ts, decision 0045).
  claimReserved: `Choose your address, like ${portfolioHost("name")}. We reserve it for you, so nobody else can take it, and nothing opens at it until you’re on ${FREE.plan}.`,
  once: (plan: string) => `On ${plan} you can’t change it later.`,
  share: "The link to your exhbt. Send it with applications and put it on your CV.",
  // Then the plan's reason, and the upgrade, or while payments aren't open that they aren't (UsernameForm's UpgradePrompt).
  blocked: (plan: string) =>
    `On ${plan} your exhbt is a preview only you can see. ${FREE.plan} gives you your address, like ${FREE.exampleHost}, and lets you publish projects to it, so employers can see them.`,
  // The same to somebody whose address is reserved for them (decision 0045). The form names it.
  kept: (plan: string) => `On ${plan} your exhbt is a preview only you can see. ${FREE.plan} puts it online at your address, so employers can see your projects.`,
  notFound: "Your address shows “not found” until you publish a project.",
};

export function AddressSheet(): ReactNode {
  const data = usePortfolioData();
  const { username, addressBlocked } = data.builder;
  const title = username && !addressBlocked ? "Share your exhbt" : ADDRESS_WORDS.title;
  return (
    <Sheet name="address" title={title} purpose="form" width={480}>
      <AddressBody />
    </Sheet>
  );
}

function AddressBody(): ReactNode {
  const data = usePortfolioData();
  const api = usePortfolioApi();
  const { username, addressBlocked, viewHref, plan } = data.builder;
  const hide = usePortfolioState((s) => s.profile.hideFromSearch ?? false);
  const live = useListedLive();
  const drafts = data.visitor.newestDraft !== null;
  const [changing, setChanging] = useState(false);

  if (addressBlocked) {
    return (
      <div className="pe-sheet-body" data-address="blocked">
        <Text type="body" className="pe-sheet-lead">
          {username ? ADDRESS_WORDS.kept(plan.name) : ADDRESS_WORDS.blocked(plan.name)}
        </Text>
        <UsernameForm current={username} blocked={addressBlocked} />
      </div>
    );
  }

  if (!username) {
    return (
      <div className="pe-sheet-body" data-address="claim">
        <Text type="body" className="pe-sheet-lead">
          {plan.isPublic ? ADDRESS_WORDS.claim : ADDRESS_WORDS.claimReserved}
          {!plan.isPublic && ` ${ADDRESS_WORDS.once(plan.name)}`}
        </Text>
        <UsernameForm current={null} />
        <Checklist />
      </div>
    );
  }

  return (
    <div className="pe-sheet-body" data-address="share">
      <Text type="body" className="pe-sheet-lead">
        {ADDRESS_WORDS.share}
      </Text>
      <section className="pe-sheet-part" aria-labelledby="pe-address-h">
        <h3 id="pe-address-h">Your address</h3>
        {/* The address set as display type: it is the person's own name on the web. */}
        <Heading level={4} type="display-3" className="pe-address" data-address-host>
          {viewHref ? (
            <a href={viewHref} className="link" target="_blank" rel="noreferrer">
              {portfolioHost(username)}
            </a>
          ) : (
            portfolioHost(username)
          )}
        </Heading>
        {live === 0 && <Banner status="info" title={ADDRESS_WORDS.notFound} description={drafts ? "Publish one and your exhbt is online." : "Add a project and publish it, and your exhbt is online."} />}
        <span className="pe-bar-end">
          {viewHref && <CopyAddress href={viewHref} />}
          <Button size="sm" aria-expanded={changing} aria-controls="pe-address-change" onClick={() => setChanging((c) => !c)}>
            Change
          </Button>
        </span>
        {changing && (
          <div id="pe-address-change">
            <UsernameForm current={username} />
          </div>
        )}
      </section>
      <Switch
        label="Hide from search"
        description="Search engines leave your exhbt out. People with the link can still open it."
        value={hide}
        onChange={(on) => api.change((s) => ({ ...s, profile: { ...s.profile, hideFromSearch: on } }), on ? "hid your exhbt from search" : "showed your exhbt to search")}
      />
      <Checklist />
    </div>
  );
}

/** Copy link: copies the address and says so in a toast ("Link copied"), and to a screen reader. */
function CopyAddress({ href }: { href: string }): ReactNode {
  const toast = useToast();
  const api = usePortfolioApi();
  async function copy() {
    const full = href.startsWith("/") ? `${window.location.origin}${href}` : href;
    try {
      await navigator.clipboard.writeText(full);
      toast({ body: "Link copied", uniqueID: "pe-link-copied" });
      api.say("Link copied.");
    } catch {
      window.prompt("Copy this link", full);
    }
  }
  return (
    <Button size="sm" onClick={copy} label="Copy link">
      <Copy aria-hidden size={15} strokeWidth={2.25} />
      Copy link
    </Button>
  );
}

/** What is still to do before visitors can see the page, as the step builder's Publish step lists it. */
function Checklist(): ReactNode {
  const { visitor, builder } = usePortfolioData();
  const { username, plan } = builder;
  const live = useListedLive();
  const online = Boolean(username) && plan.isPublic && live > 0;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const checks = [
    { done: Boolean(username), text: username ? `Your address is ${portfolioHost(username)}` : "Choose your address" },
    { done: live > 0, text: live > 0 ? `${plural(live, "project is", "projects are")} on your exhbt` : visitor.newestDraft ? "Publish a project" : "Add a project and publish it" },
    { done: plan.isPublic, text: plan.isPublic ? "Your plan puts your exhbt online" : "Your exhbt goes public on a paid plan" },
  ];
  return (
    <section className="pe-sheet-part" aria-labelledby="pe-live-h">
      <h3 id="pe-live-h">{online ? "Your exhbt is online" : "Before your exhbt goes online"}</h3>
      <ul className="pe-checks" data-testid="publish-checklist">
        {checks.map((c) => (
          <li key={c.text} className="pe-check" data-done={c.done ? "true" : undefined}>
            {c.done ? <Check aria-hidden size={18} strokeWidth={2.5} className="pe-check-mark" /> : <Circle aria-hidden size={18} strokeWidth={2} className="pe-check-mark" />}
            <span>
              <span className="sr-only">{c.done ? "Done: " : "To do: "}</span>
              {c.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
