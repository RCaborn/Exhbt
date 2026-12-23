"use client";

import "./theme-dock.css";
import type { CSSProperties } from "react";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { ThemeSwatch } from "./ThemeSwatch";
import { fontFamily } from "./themeFonts";

/**
 * The new themes in a row along a piece of glass (decision 0047), to try one after another on the page behind it: Home's
 * picture and the lab. It wears the theme that is on, so it goes inside something that carries `lookAttrs` and
 * `themeStyle`, and whoever draws it decides where it floats. On a phone a line above the row names the theme that is
 * on and says what it is like; on a wide window each has its name under it.
 *
 * Plain radios, one name for the group, so the arrow keys move along it and choose as they go.
 */
export function ThemeDock({
  themes,
  chosen,
  onChoose,
  legend,
  name,
  melt,
  className = "",
}: {
  themes: readonly PortfolioTheme[];
  /** The id of the one that is on. */
  chosen: string;
  onChoose: (id: string) => void;
  /** What the group is called, for screen readers. */
  legend: string;
  /** The radios' name. */
  name: string;
  /** For a dock over a picture that melts (app/globals.css, data-melt). */
  melt?: string;
  className?: string;
}) {
  const on = themes.find((t) => t.id === chosen);
  return (
    <div data-theme-dock data-melt={melt} className={`theme-dock glass-bar glass-look glass-behind glass-pill print:hidden ${className}`}>
      {on && (
        <p aria-hidden className="theme-dock-now">
          <b>{on.name}</b>
          <span>{on.blurb.replace(/\.$/, "")}</span>
        </p>
      )}
      <fieldset className="theme-dock-row">
        <legend className="sr-only">{legend}</legend>
        {themes.map((t) => (
          <label key={t.id} className="theme-dock-pick" data-theme-pick={t.id}>
            <input type="radio" name={name} value={t.id} checked={t.id === chosen} onChange={() => onChoose(t.id)} />
            <span className="theme-dock-face">
              <ThemeSwatch theme={t} id={name} />
              <span aria-hidden className="theme-dock-name" style={{ "--dock-face": fontFamily(t.type.body) } as CSSProperties}>
                {t.name}
              </span>
              <span className="sr-only">
                {t.name}. {t.blurb}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
