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

export type Told = { ok: boolean; say: string } | null;

/** The Paid button. `shown` is what the page signed, so only what stood on it is marked (lib/affiliates-server.ts). */
export async function paidAction(_: Told, form: FormData): Promise<Told> {
  const did = await markPaid(await founder(), String(form.get("shown") ?? ""));
  revalidatePath(PAGE);
  return did.ok ? { ok: true, say: "Marked as paid." } : { ok: false, say: did.error };
}
export async function pauseAction(userId: string) {
  await pause(await founder(), userId);
  revalidatePath(PAGE);
}
export async function openAction(userId: string) {
  await unpause(await founder(), userId);
  revalidatePath(PAGE);
}
