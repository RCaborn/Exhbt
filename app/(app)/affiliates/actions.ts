"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { comeBack, ifReady, join, leave, nameTaken, NOT_READY } from "@/lib/affiliates-server";
import { nameProblem, TAKEN } from "@/lib/affiliates";
import { getCurrentUser } from "@/lib/auth";
import { affiliatesHere } from "@/lib/pages-here-server";

const DASHBOARD = "/affiliates/dashboard";

async function signedIn(next: string) {
  if (!(await affiliatesHere())) redirect("/account");
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${next}`);
  return user;
}

export type Joined = { error: string; at: "name" | "ticks" } | null;

/** "Make my link". What went wrong comes back to the form, and which part of it it's about. */
export async function joinAction(_: Joined, form: FormData): Promise<Joined> {
  const user = await signedIn("/affiliates/join");
  const name = String(form.get("name") ?? "").trim().toLowerCase();
  const did = await join(user.id, { name, adult: form.get("adult") === "on", ad: form.get("ad") === "on", visa: form.get("visa") === "on" });
  if (!did.ok) return { error: did.error, at: did.error === TAKEN || did.error === nameProblem(name) ? "name" : "ticks" };
  redirect(DASHBOARD);
}

/** For the line under the name as they type: why it can't be theirs, or null when it's free. */
export async function askName(name: string): Promise<string | null> {
  await signedIn("/affiliates/join");
  const said = await ifReady(nameTaken(String(name).slice(0, 40)));
  return said ? said.is : NOT_READY;
}

export async function leaveAction() {
  await leave((await signedIn(DASHBOARD)).id);
  revalidatePath(DASHBOARD);
}
export async function comeBackAction() {
  await comeBack((await signedIn(DASHBOARD)).id);
  revalidatePath(DASHBOARD);
}
