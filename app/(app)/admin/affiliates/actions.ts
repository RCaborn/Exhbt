"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { markPaid, pause, unpause } from "@/lib/affiliates-server";
import { affiliatesHere } from "@/lib/pages-here-server";

const PAGE = "/admin/affiliates";
async function founder() {
  if (!(await affiliatesHere())) notFound();
  return (await requireAdmin()).id;
}

/**
 * The Paid button. `shown` is what the page signed, so only what stood on it is marked (lib/affiliates-server.ts). Returns why it
 * marked nothing, and leaves the page as it stands then: drawn again, the button would be gone and its message with it.
 */
export async function paidAction(_: string | null, form: FormData): Promise<string | null> {
  const did = await markPaid(await founder(), String(form.get("shown") ?? ""));
  if (!did.ok) return did.error;
  revalidatePath(PAGE);
  return null;
}
export async function pauseAction(userId: string) {
  await pause(await founder(), userId);
  revalidatePath(PAGE);
}
export async function openAction(userId: string) {
  await unpause(await founder(), userId);
  revalidatePath(PAGE);
}
