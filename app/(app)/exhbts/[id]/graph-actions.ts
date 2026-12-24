"use server";

import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import type { PlotData } from "@/lib/graphs/recipe";
import { isPhase2Enabled } from "@/lib/site";
import { getStore } from "@/lib/store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The rows of a graph that has too many to keep inside the project (decision 0046), for the graph's own sheet: it draws
 * and checks a change against them before the project is saved. The owner's only, and only their project's own file.
 * Read-only. Null when they aren't there.
 */
export async function graphRows(id: string, fileId: string): Promise<PlotData | null> {
  if (!isPhase2Enabled()) notFound();
  const user = await getCurrentUser();
  if (!user || typeof id !== "string" || typeof fileId !== "string" || !UUID.test(id) || !UUID.test(fileId)) return null;
  const record = await getStore().getExhbt(id);
  if (!record || record.userId !== user.id) return null;
  return getStore().getGraphRows(fileId, user.id, id);
}
