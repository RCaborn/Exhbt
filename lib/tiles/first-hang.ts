import "server-only";
import { themeFor } from "../every-theme";
import { withAim, withHang } from "../portfolio-layout";
import { tilesHere } from "../pages-here-server";
import { getPlan } from "../plan";
import { withRefresh } from "../refresh-note";
import { getStore } from "../store";

/**
 * A new page's first project is hung as large as it can be (decision 0050), so its page is a wall from the start and
 * the next project has a size beside it. Every place that makes a project for someone calls this just after. It is stored
 * by something they pressed, once, and only when this is their one project, their page is on a new theme and nothing is hung
 * yet: whatever they have set stays. It never stops what they pressed. With tiles off it does nothing.
 */
export async function hangFirst(userId: string, exhbtId: string): Promise<void> {
  try {
    if (!(await tilesHere())) return;
    const store = getStore();
    const [profile, plan, made] = await Promise.all([store.getOwnPortfolioProfile(userId), getPlan(userId), store.listExhbts(userId)]);
    if (profile.layout.hang || made.length !== 1 || made[0]!.id !== exhbtId || !themeFor(profile, plan).parts) return;
    await store.savePortfolioLayout(userId, {
      // The layout comes without the aim and the refresh's note, which only its owner reads, so they go back on: this save writes the whole of it.
      layout: withRefresh(withHang(withAim(profile.layout, profile.aim), { size: { [exhbtId]: 4 }, shows: {} }), profile.refresh),
      featuredExhbtId: profile.featuredExhbtId,
      hiddenIds: made[0]!.hiddenOnPortfolio ? [exhbtId] : [],
      order: [exhbtId],
    });
  } catch (e) {
    console.error("tiles: could not hang this page's first project, so it shows as it did before tiles:", (e as Error)?.message ?? String(e));
  }
}
