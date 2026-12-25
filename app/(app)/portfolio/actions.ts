"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { nextAim } from "@/lib/aim";
import { getCurrentUser } from "@/lib/auth";
import { LOGGED_OUT_SAVE } from "@/lib/auth-errors";
import { ENTITLEMENTS, type Plan } from "@/lib/entitlements";
import { canUseTheme, customisableExhbts, getPlan, LOOK_NOT_SAVED, NOT_A_LOOK } from "@/lib/plan";
import { CustomiseSchema, MAX_REQUEST_CHARS } from "@/lib/portfolio-customise";
import { EXTRA_SECTIONS, layoutFromSections, sectionsOf, withAim, withHang } from "@/lib/portfolio-layout";
import { ProfileDraftSchema } from "@/lib/portfolio-profile";
import { placed, toItsPlace } from "@/lib/refresh-back";
import { nextRefresh, withRefresh } from "@/lib/refresh-note";
import { refreshHere } from "@/lib/pages-here-server";
import { themeById, themeFor } from "@/lib/every-theme";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";
import { themesOffered } from "@/lib/themes-here-server";
import { nextHang } from "@/lib/tiles/hang";
import { deleteFile } from "@/lib/uploads";
import { claimUsername, type UsernameState } from "./claim-username";
import { suggestIntro, type IntroSuggestion } from "./suggest-intro";

/**
 * The portfolio builder's server side (decision 0016). The page shows the rules; every one is
 * checked again here: who they are, Phase 2 being on, the shape and size of each request, every
 * word limit and https link, every id being one of their own exhbts, and the plan (lib/plan-rules.ts)
 * for the address, the looks and the extra tiles.
 */

const SIGNED_OUT = LOGGED_OUT_SAVE;
const OFF = "This isn't available yet.";

function revalidate() {
  revalidatePath("/portfolio");
  revalidatePath("/exhbts");
}

/* ---------- the address ---------- */

export type { UsernameState };

/** Claims or changes the username (claim-username.ts). */
export async function claimUsernameAction(_prev: UsernameState, form: FormData): Promise<UsernameState> {
  return claimUsername(form.get("username"));
}

/* ---------- the photo ---------- */

export type PhotoState = { error?: string; saved?: boolean };

/**
 * Sets the profile photo to a file the person has just uploaded (kind "photo", through
 * /api/files/upload-url). The old photo's file is deleted, so replacing never leaves one behind.
 */
export async function savePhotoAction(fileId: string): Promise<PhotoState> {
  if (!isPhase2Enabled()) return { error: OFF };
  const user = await getCurrentUser();
  if (!user) return { error: SIGNED_OUT };
  const store = getStore();
  const file = await store.getFile(fileId);
  if (!file || file.userId !== user.id || file.kind !== "photo" || !file.mime.startsWith("image/")) {
    return { error: "We couldn't find that photo. Try uploading it again." };
  }
  const old = (await store.getPortfolioProfile(user.id)).photoFileId;
  await store.updatePortfolioProfile(user.id, { photoFileId: fileId });
  if (old && old !== fileId) await deleteFile(user.id, old);
  revalidate();
  return { saved: true };
}

/** Takes the photo off the profile and deletes its file. Initials show instead. */
export async function removePhotoAction(): Promise<PhotoState> {
  if (!isPhase2Enabled()) return { error: OFF };
  const user = await getCurrentUser();
  if (!user) return { error: SIGNED_OUT };
  const store = getStore();
  const old = (await store.getPortfolioProfile(user.id)).photoFileId;
  await store.updatePortfolioProfile(user.id, { photoFileId: null });
  if (old) await deleteFile(user.id, old);
  revalidate();
  return { saved: true };
}

/* ---------- everything else: autosaved ---------- */

export type BuilderSaveResult =
  | { ok: true; savedAt: string; note?: string }
  | { ok: false; error: string; upgradeTo?: Plan; field?: string };

const BuilderSchema = z.object({ profile: ProfileDraftSchema, arrangement: CustomiseSchema });

/**
 * Checks and stores the whole state: the "You" fields and the arrangement (look, order, hidden,
 * featured, extra tiles, header bits). The one function both save actions below call, so the step
 * builder and the one-page editor are held to exactly the same rules.
 *
 * The arrangement keeps the customiser's rules (decision 0014): only their exhbts the plan lists,
 * each once, any it missed on the end; extra tiles only on a plan that has them (saved ones are kept
 * where they were otherwise); the look only if the plan has it, and one they aren't offered is left out of the save with a note; sending back the look already
 * showing never overwrites a stored choice that is held after a downgrade. What a save doesn't send of the look, the
 * order, the star, the hang (decision 0050), the refresh's note and the aim stays as it is stored: a window sends each of
 * the first five only when it has changed it (decision 0055, lib/portfolio-changes.ts), and one opened before that rule
 * sends the first three every time. Going back from a refresh (`back`) puts back the look that was stored before it,
 * whatever their plan is by then, and a refresh whose look isn't taken leaves nothing else of itself on the page.
 */
async function saveState(raw: unknown): Promise<BuilderSaveResult> {
  if (!isPhase2Enabled()) return { ok: false, error: OFF };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: SIGNED_OUT };
  if (JSON.stringify(raw ?? null).length > MAX_REQUEST_CHARS + 8_000) return { ok: false, error: "That's too much to save at once." };
  const parsed = BuilderSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue?.message ?? "We couldn't read that.", field: issue?.path[0] === "profile" ? String(issue.path[1]) : undefined };
  }
  const { profile: p, arrangement } = parsed.data;

  const store = getStore();
  const [plan, exhbts, profile] = await Promise.all([getPlan(user.id), store.listExhbts(user.id), store.getOwnPortfolioProfile(user.id)]);
  const candidates = customisableExhbts(plan, exhbts);
  const candidateIds = new Set(candidates.map((e) => e.id));
  const extrasOk = ENTITLEMENTS[plan].extraTiles;

  const drawn = (look: string | null) => themeFor({ themeId: look }, plan).id;
  // A page that was opened on another plan sends the look as that plan drew it.
  const drawnAs = (stored: string | null, look: string) => (Object.keys(ENTITLEMENTS) as Plan[]).some((any) => themeFor({ themeId: stored }, any).id === look);
  const used = profile.refresh?.said === "used" ? profile.refresh : null;
  // Another window has gone back since, so the refresh that this one's look goes on top of is stored no more. It goes on again with the look.
  const sent = arrangement.refresh === undefined && !used && arrangement.worn?.refresh?.said === "used" ? { ...arrangement, refresh: arrangement.worn.refresh } : arrangement;
  const look = sent.themeId;
  const changes = look !== undefined && look !== drawn(profile.themeId);
  const sets = changes || sent.refresh?.said === "used" ? await themesOffered(profile.createdAt) : [];
  let input = sent;
  let themeId: string | null | undefined;
  let note: string | undefined;
  if (sent.back && look !== undefined && drawnAs(used ? used.from : profile.themeId, look)) {
    // Back from a refresh: the look they had, as it was stored, whatever their plan is and whichever set they are offered now. None chosen is none again.
    // With no refresh stored they are back already: this is that save sent again, or the Use before it never landed.
    if (used) themeId = used.from || null;
  } else if (changes && !(look === themeById(profile.themeId)?.id && (await refreshHere()))) {
    const theme = themeById(look);
    if (!theme) return { ok: false, error: NOT_A_LOOK };
    if (sets.includes(theme.set)) {
      const verdict = canUseTheme(plan, theme, sets);
      if (!verdict.ok) return { ok: false, error: verdict.reason, upgradeTo: verdict.upgradeTo };
      themeId = theme.id;
    } else {
      // The switch went off under an open page: the look stays as it is stored, and no word of theirs is lost to it.
      note = LOOK_NOT_SAVED;
      // Nor does the rest of a refresh go on the page without its look: the sizes it gave the projects, the star it took off and the order.
      if (sent.refresh?.said === "used") {
        const { hung, star } = sent.refresh;
        const itHung = hung !== undefined && !(used && profile.layout.hang);
        input = { ...sent, refresh: undefined, ...(itHung ? { hang: undefined, ...(star ? { featured: sent.featured ?? undefined, order: sent.order && toItsPlace(sent.order, star) } : {}) } : {}) };
      }
    }
  }

  // The same of the sizes its look goes on top of, and of the star and the order that went with them.
  if (sent.worn?.hang && look !== undefined && note === undefined && input.hang === undefined && !profile.layout.hang) {
    const star = input.refresh?.said === "used" ? input.refresh.star : undefined;
    const starred = star && profile.featuredExhbtId === star.id;
    input = { ...input, hang: sent.worn.hang, ...(starred ? { featured: null, order: input.order ?? sent.worn.order } : {}) };
  }

  // The sections, each once (the schema allows only known keys). Experience and a quote come with
  // extra tiles; on a plan without them, ones saved before are kept, words and all, for when the plan returns.
  let sections = input.sections.filter((k, i) => input.sections.indexOf(k) === i);
  let tiles = input.tiles;
  if (!extrasOk) {
    const held = sectionsOf(profile.layout).filter((k) => EXTRA_SECTIONS.includes(k));
    sections = [...sections.filter((k) => !EXTRA_SECTIONS.includes(k)), ...held];
    tiles = { ...tiles, experience: profile.layout.tiles.experience, quote: profile.layout.tiles.quote };
  }

  const hidden = input.hidden.filter((id) => candidateIds.has(id));
  const keptHidden = exhbts.filter((e) => e.hiddenOnPortfolio && !candidateIds.has(e.id)).map((e) => e.id);
  const hiddenIds = [...hidden, ...keptHidden];
  // The star, on one of theirs that the plan lists. One that isn't sent stays where it is, unless this save hides that project.
  const sentStar = input.featured && candidateIds.has(input.featured) ? input.featured : null;
  // Going back, the window can't put the star on a project it hasn't got: one taken down since, or past what the plan lists.
  const itsStar = input.back && used?.star && !candidateIds.has(used.star.id) && exhbts.some((e) => e.id === used.star!.id) ? used.star.id : null;
  const starred = (input.featured === undefined ? profile.featuredExhbtId : sentStar) ?? itsStar;
  const featured = starred && !hiddenIds.includes(starred) ? starred : null;

  // The exhbts: only their own that the plan lists, each once; any the page missed go on the end. Drafts and anything else stay put.
  let positions: string[] | undefined;
  if (input.order || (input.back && used?.star)) {
    const order = [...new Set([...(input.order ?? []).filter((k) => candidateIds.has(k)), ...candidates.map((e) => e.id)])];
    const all = [...exhbts].sort((a, b) => a.position - b.position).map((e) => e.id);
    const sentNote = input.refresh?.said === "used" ? input.refresh : null;
    const put = placed(order, { all, listed: (id) => candidateIds.has(id), hidden: (id) => hidden.includes(id), star: used?.star }, { star: sentNote?.star, back: input.back });
    positions = put.order;
    if (sentNote && put.star) input = { ...input, refresh: { ...sentNote, star: put.star } };
  }

  await store.updatePortfolioProfile(user.id, {
    name: p.name || null,
    headline: p.headline || null,
    bio: p.bio || null,
    location: p.location || null,
    lookingFor: p.lookingFor || null,
    linkedin: p.linkedin,
    github: p.github,
    website: p.website,
    contactEmail: p.contactEmail || null,
    hideFromSearch: p.hideFromSearch,
    ...(themeId !== undefined ? { themeId } : {}),
  });
  const ids = exhbts.map((e) => e.id);
  const leaves = themeId !== undefined && themeId !== profile.themeId;
  const theirs = (look: string) => {
    const theme = themeById(look);
    return theme !== undefined && canUseTheme(plan, theme, sets).ok;
  };
  await store.savePortfolioLayout(user.id, {
    layout: withRefresh(
      withHang(withAim(layoutFromSections(sections, tiles, input.header), nextAim(profile.aim, input.aim)), nextHang(profile.layout.hang, input.hang, ids)),
      nextRefresh(input.refresh, { stored: profile.refresh, look: profile.themeId, refreshed: themeById(profile.themeId)?.set === "new", leaves, drawnAs, theirs, ids }),
    ),
    ...(input.featured === undefined && featured === profile.featuredExhbtId ? {} : { featuredExhbtId: featured }),
    hiddenIds,
    order: positions,
  });
  return { ok: true, savedAt: new Date().toISOString(), note };
}

/**
 * The step builder's save (decision 0016). The page sends its whole state about half a second after
 * each change; `saveState` checks and stores it, and the pages that list it are drawn afresh.
 */
export async function saveBuilderAction(raw: unknown): Promise<BuilderSaveResult> {
  const result = await saveState(raw);
  if (result.ok) revalidate();
  return result;
}

/**
 * The one-page portfolio editor's save (decision 0031, "Saving"): the same checks and the same writes
 * as the step builder's, without `revalidate()`. The editor is the page being edited: revalidating its
 * own path would send the whole page back with every save and draw it again under the person's cursor.
 * What other pages show of the portfolio is read afresh when they are opened.
 */
export async function savePortfolioAction(raw: unknown): Promise<BuilderSaveResult> {
  return saveState(raw);
}

/* ---------- "Suggest an intro" ---------- */

/** Up to three lines to open the portfolio with, or why there are none (suggest-intro.ts). Nothing is saved. */
export async function suggestIntroAction(draft: unknown, aim?: string): Promise<IntroSuggestion> {
  return suggestIntro(draft, aim);
}
