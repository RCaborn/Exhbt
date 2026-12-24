"use client";

import { useMemo, type ReactNode } from "react";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Plus } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@/components/ui/Button";
import { PAYMENTS_NOT_OPEN } from "@/lib/payments";
import { EXTRA_SECTIONS, SECTION_HINTS, SECTION_KEYS, type SectionKey } from "@/lib/portfolio-layout";
import { usePortfolioApi, usePortfolioData, usePortfolioState } from "../runtime";
import { useWall } from "../tiles/arranged";
import { addSection, withSectionWords } from "./arrange";
import { sectionName, W } from "./words";

/*
 * "Add a section" (brief F, step 3): after the last section and out of the flow (over the last
 * section's bottom edge; in its own place at the end of the page when no section is left). An Astryx
 * DropdownMenu of the six, by their names, with what each holds; those already on the page dimmed and
 * said so; Experience and Quote, where the plan lacks them, dimmed with the plan's reason and the plans to
 * see under the list (while nobody can pay, that payments aren't open and the plans to compare, as the upgrade
 * offer says it, components/site/UpgradePrompt.tsx). Adding one puts it at the end with the cursor in its first field. It carries
 * `data-path="arrangement.sections"`, where the sections' own problem is shown and "Show me" lands.
 */

/** The first field of a section just added, where the cursor goes. */
const FIRST_FIELD: Partial<Record<SectionKey, string>> = {
  about: "arrangement.tiles.about.text",
  experience: "arrangement.tiles.experience.lines.0",
  quote: "arrangement.tiles.quote.text",
};

export function AddSection({ inFlow = false }: { inFlow?: boolean }): ReactNode {
  const api = usePortfolioApi();
  const on = usePortfolioState((s) => s.arrangement.sections);
  // A wall of tiles has every project in it: the best piece has no section of its own to add.
  const wall = useWall();
  const sections = useMemo(() => (wall && on.includes("work") && !on.includes("featured") ? [...on, "featured" as const] : on), [on, wall]);
  const data = usePortfolioData();
  const plan = data.builder.plan;
  const open = data.paymentsOpen === true;
  const locked = (k: SectionKey) => EXTRA_SECTIONS.includes(k) && !plan.extraTiles;
  const anyLocked = SECTION_KEYS.some((k) => locked(k) && !sections.includes(k));
  const allOn = SECTION_KEYS.every((k) => sections.includes(k));

  const add = (key: SectionKey) => {
    // Its empty words first, with no Undo step, so Undo of the add keeps what is typed into it (arrange.ts).
    api.change((s) => withSectionWords(s, key));
    api.change((s) => addSection(s, key), W.added(sectionName(key)));
    api.say(W.saidAdded(sectionName(key)));
    const path = FIRST_FIELD[key];
    if (path) api.jumpTo(path);
    else requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-section-frame="${key}"] [data-pe-tools] button`)?.focus());
  };

  const items = SECTION_KEYS.map((k) => {
    const on = sections.includes(k);
    const lock = !on && locked(k);
    return {
      id: k,
      label: sectionName(k),
      description: on ? W.onPageAlready : lock ? (plan.extraTilesReason ?? "") : SECTION_HINTS[k],
      isDisabled: on || lock,
      onClick: () => add(k),
    };
  });

  return (
    <div className={inFlow ? "pe-add-section pe-add-section-flow" : "pe-add-section"} data-path="arrangement.sections" data-pe-add="section">
      <DropdownMenu
        items={items}
        menuWidth={320}
        menuMaxHeight={520}
        placement="below"
        alignment="center"
        hasChevron={false}
        footer={
          anyLocked ? (
            <div className="pe-menu-foot">
              {!open && (
                <Text type="supporting" color="secondary" data-payments-closed="">
                  {PAYMENTS_NOT_OPEN}
                </Text>
              )}
              <Button href="/pricing" size="sm">
                {open ? W.seePlans : W.comparePlans}
              </Button>
            </div>
          ) : undefined
        }
        renderTrigger={(p) => (
          <Button {...(p as object)} size="sm" label={allOn ? W.addSectionAllOn : W.addSection}>
            <Plus aria-hidden size={16} strokeWidth={2.5} /> {W.addSection}
          </Button>
        )}
      />
    </div>
  );
}
