import { dayInWords, type Reach } from "@/lib/updates";

/*
 * Every word "Refresh your page" draws (decision 0055), in one place. Plain British English: an exhbt is the whole page,
 * and a project is one piece of work on it.
 *
 * What is true of one person and not of another is passed in, never assumed: how many looks their plan has (`looksFor`),
 * who can see their page (`reachOf`, both in lib/updates.ts), and whether their window is narrow, where Look is behind the
 * three dots.
 */

export const R = {
  /* ---------- The offer, under the bar ---------- */
  offer: (looks: number) => (looks === 1 ? "A new look is in. See it on your page." : "New looks are in. Try one on your page."),
  show: "Show me",
  later: "Not now",
  saidLater: (narrow: boolean) => (narrow ? "It’s behind the three dots when you want it." : "It’s under Look when you want it."),

  /* ---------- Trying a look on ---------- */
  onlyYou: "Only you can see this yet",
  keep: "Keep mine",
  use: (look: string) => `Use ${look}`,
  /** Said over the two buttons, before they press. Empty when nobody else can see the page. */
  whoSees: ({ live, jobs }: Reach) => [live ? "Anyone with your link will see it." : "", jobs ? "Your job pages change too." : ""].filter(Boolean).join(" "),

  /* ---------- Once they have ---------- */
  used: ({ live }: Pick<Reach, "live">) => (live ? "Your new look is live." : "Your page has its new look."),
  undo: "Undo",
  undone: "Your page is back as it was.",

  /* ---------- In the Look menu ---------- */
  /** `on` is the note's day (`dayBefore`). */
  before: (on: string, now?: Date) => `Your page before ${dayInWords(on, now)}`,
  goBack: "Go back to it",
  looks: (looks: number) => (looks === 1 ? "A new look" : "New looks"),
  see: (looks: number) => (looks === 1 ? "See it on your page" : "See them on your page"),
};
