"use client";

import type { ReactNode } from "react";
import { List, ListItem } from "@astryxdesign/core/List";
import { Spinner } from "@astryxdesign/core/Spinner";
import { ThemeSwatch } from "@/components/portfolio/ThemeSwatch";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { dayBefore, frontFirst, looksFor } from "@/lib/updates";
import { lookOf } from "../home-props";
import { usePortfolioApi, usePortfolioData, usePortfolioState } from "../runtime";
import { useAnswers } from "./answers";
import { useShowLooks } from "./open";
import { R } from "./words";

/** The Look menu's two lines for a refresh (decision 0055): their page from before one, and the new looks beside their own. Each is there only while it does something. */
export function RefreshLines(): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const page = usePortfolioState((s) => s.arrangement);
  const answers = useAnswers();
  const { show, opening } = useShowLooks();
  const { newThemes, locks } = data.builder;
  const looks = looksFor(newThemes, locks).filter((t) => t.id !== page.themeId);
  const before = dayBefore(page);
  if (!before && looks.length === 0) return null;
  return (
    <List density="compact" edge="flush" className="pe-refresh-lines">
      {before && page.refresh?.said === "used" && (
        <ListItem
          label={<b>{R.before(before)}</b>}
          description={R.goBack}
          startContent={<Pictured look={lookOf(newThemes, page.refresh.from, null)} />}
          onClick={() => {
            api.close();
            answers.goBack();
          }}
        />
      )}
      {looks.length > 0 && (
        <ListItem
          label={<b>{R.looks(looks.length)}</b>}
          description={R.see(looks.length)}
          startContent={<Pictured look={frontFirst(looks)[0]!} />}
          endContent={opening && <Spinner size="sm" />}
          onClick={(e) => show(e.currentTarget as HTMLElement)}
        />
      )}
    </List>
  );
}

/** A look as a small picture: a new one's own swatch, or a page in an earlier one's colours. */
function Pictured({ look }: { look: PortfolioTheme }): ReactNode {
  if (look.parts) return <ThemeSwatch theme={look} id="pe-line" className="pe-refresh-pictured" />;
  const p = look.palette;
  return (
    <svg aria-hidden viewBox="0 0 42 54" className="pe-refresh-pictured" style={{ background: p.ground }}>
      <circle cx="10" cy="12" r="5" fill={p.avatar} />
      <path d="M5 23h23" stroke={p.heading} strokeWidth="4" />
      <path d="M5 30h30M5 34h26" stroke={p.soft} strokeWidth="1.5" />
      <path d="M0 40h42v14H0z" fill={p.band} />
      <path d="M5 47h18" stroke={p.bandInk} strokeWidth="2.5" />
    </svg>
  );
}
