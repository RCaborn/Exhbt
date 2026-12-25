import "./example.css";
import type { ReactNode } from "react";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { SiteLink } from "@/components/site/SiteLink";
import { actionHref } from "@/lib/front/action";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { Frame } from "./Frame";
import { LookRow } from "./LookRow";

/**
 * What the example's page and its four projects stand in (decision 0051): the bar that says what is real and what is made up,
 * the row of looks, and the page in the look the address asks for. `path` is the page's public address, which the row's links keep.
 */
export async function ExampleFrame({ path, says, looks, theme, children }: { path: string; says: string; looks: readonly PortfolioTheme[]; theme: PortfolioTheme; children: ReactNode }) {
  const action = await actionHref();
  const attrs = lookAttrs(theme);
  return (
    <Frame at="/demo">
      <aside aria-label="About this example" className="front-example-bar">
        <p>{says}</p>
        <SiteLink href={action}>Get your own</SiteLink>
      </aside>
      <div className="front-example">
        <LookRow path={path} looks={looks} chosen={theme} overDark={"data-dark" in attrs} />
        {/* The example is kept out of search snippets (decision 0038). */}
        <div className="front-example-page" data-nosnippet="" {...attrs} style={themeStyle(theme)}>
          {children}
        </div>
      </div>
    </Frame>
  );
}
