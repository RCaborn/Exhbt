"use server";

import { emailStartLink, saveForLater, saveIntro, saveStart, type StartEmailed, type StartSaved } from "./server";

/** What the start asks of the server. What each does is in ./server.ts. */

export async function saveStartAction(raw: unknown): Promise<StartSaved> {
  return saveStart(raw);
}
export async function saveIntroAction(raw: unknown): ReturnType<typeof saveIntro> {
  return saveIntro(raw);
}
export async function saveForLaterAction(raw: unknown): ReturnType<typeof saveForLater> {
  return saveForLater(raw);
}
export async function emailStartLinkAction(address: string, buildId: string, sender: string | null): Promise<StartEmailed> {
  return emailStartLink(address, buildId, sender);
}
