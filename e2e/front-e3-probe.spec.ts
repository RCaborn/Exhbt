import { test } from "@playwright/test";
test("probe", async ({ page }) => {
  await page.setContent(`<style>.r{outline:0 none}input:focus-visible ~ .a{outline:2px solid red}input:focus ~ .b{outline:2px solid red}@supports (hanging-punctuation: first){.c{outline:2px solid red}}
  details::details-content{content-visibility:visible;block-size:auto}</style>
  <button>x</button><input type=radio name=r id=1 checked><input type=radio name=r id=2><input type=radio name=r id=3><label class="r a" for=2>A</label><label class="r b" for=3>B</label><p class="r c">C</p><details><summary>s</summary><p id=d>hello</p></details><details><summary>s</summary><p id=e>hello</p></details>`);
  const look = (w: string) => page.evaluate((w) => `${w}: focus=${document.activeElement?.id || document.activeElement?.tagName} fv=${document.activeElement?.matches(":focus-visible")} a=${getComputedStyle(document.querySelector(".a")!).outlineStyle} b=${getComputedStyle(document.querySelector(".b")!).outlineStyle} c=${getComputedStyle(document.querySelector(".c")!).outlineStyle} dh=${document.getElementById("d")!.getBoundingClientRect().height} dcv=${(document.getElementById("d") as HTMLElement).checkVisibility({ contentVisibilityAuto: true })} sup=${CSS.supports("selector(::details-content)")}`, w);
  const out = [await look("start")];
  await page.locator("[id='1']").focus(); out.push(await look("focus()"));
  await page.keyboard.press("ArrowRight"); out.push(await look("arrow"));
  await page.keyboard.press("ArrowRight"); out.push(await look("arrow2"));
  await page.locator("button").focus(); await page.keyboard.press("Tab"); out.push(await look("tab"));
  await page.keyboard.press("ArrowRight"); out.push(await look("tab+arrow"));
  await page.locator(".a").click(); out.push(await look("press on label"));
  console.log("PROBE3\n" + out.join("\n"));
});
