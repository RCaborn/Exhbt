"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { markPaid, pause, today, unmarkPaid, unpause } from "@/lib/affiliates-server";
import { affiliatesHere } from "@/lib/pages-here-server";

const PAGE = "/admin/affiliates";
async function founder() {
  if (!(await affiliatesHere())) notFound();
  return (await requireAdmin()).id;
}

/**
 * A Paid button. `shown` is what the page signed, so only what stood on it is marked (lib/affiliates-server.ts). Returns why it
 * marked nothing, or null. The page is drawn again either way: when nothing was marked, it was out of date.
 */
export async function paidAction(shown: string): Promise<string | null> {
  const did = await markPaid(await founder(), String(shown), await today());
  revalidatePath(PAGE);
  return did.ok ? null : did.error;
}
/** Undo, by the payment's reference. Returns why it changed nothing, or null. */
export async function unpaidAction(reference: string): Promise<string | null> {
  const did = await unmarkPaid(await founder(), String(reference));
  revalidatePath(PAGE);
  return did.ok ? null : did.error;
}
export async function pauseAction(userId: string) {
  await pause(await founder(), userId);
  revalidatePath(PAGE);
}
export async function openAction(userId: string) {
  await unpause(await founder(), userId);
  revalidatePath(PAGE);
}
