import { expect, test } from "@playwright/test";
import { storyOn } from "../lib/story-switch";
import { tilesOn } from "../lib/tiles-switch";

// The switches for stories and for tiles (decisions 0053, 0050 and 0049), run exactly as they ship. No page is opened.

for (const [name, on] of [
  ["EXHBT_STORY", storyOn],
  ["EXHBT_TILES", tilesOn],
] as const) {
  test(`off unless ${name} is exactly on`, () => {
    for (const v of ["", "off", "ON", "On", " on", "true", "1", "yes"]) expect(on(v), JSON.stringify(v)).toBe(false);
    expect(on("on")).toBe(true);
  });

  test(`${name} is read when asked, so it changes without a deploy, and the other switch never moves it`, () => {
    const was = { story: process.env.EXHBT_STORY, tiles: process.env.EXHBT_TILES };
    try {
      delete process.env.EXHBT_STORY;
      delete process.env.EXHBT_TILES;
      expect(on()).toBe(false);
      process.env[name === "EXHBT_STORY" ? "EXHBT_TILES" : "EXHBT_STORY"] = "on";
      expect(on()).toBe(false);
      process.env[name] = "on";
      expect(on()).toBe(true);
    } finally {
      for (const [k, v] of [["EXHBT_STORY", was.story], ["EXHBT_TILES", was.tiles]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
}
