import Axe from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/**
 * axe for every test, used as the package's own AxeBuilder is. Next sends a page's title a moment after the page, and a scan that
 * looked in between said a page with a title had none. So `analyze` waits for a title first. It changes nothing else: no rule and
 * no result.
 */
export default class AxeBuilder extends Axe {
  private readonly on: Page;

  constructor(given: ConstructorParameters<typeof Axe>[0] & { page: Page }) {
    super(given);
    this.on = given.page;
  }

  override async analyze() {
    await expect(this.on, "the page has its title before axe looks").toHaveTitle(/./);
    return super.analyze();
  }
}
