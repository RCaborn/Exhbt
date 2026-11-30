"use client";

import { Tab, TabList } from "@astryxdesign/core/TabList";

/**
 * The roadmap's five views as Astryx tabs that are links (brief 3d): each view is its own address (?view=), so a tab
 * is an anchor and the page, not this strip, moves. The parent draws the "Roadmap sections" navigation around it.
 */
export function ViewTabs({ views, current }: { views: { key: string; label: string; href: string }[]; current: string }) {
  return (
    <TabList value={current} onChange={() => undefined} hasDivider layout="fill">
      {views.map((v) => (
        <Tab key={v.key} value={v.key} label={v.label} href={v.href} />
      ))}
    </TabList>
  );
}
