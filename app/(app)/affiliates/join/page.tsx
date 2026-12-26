import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import "@/components/affiliates/affiliates.css";
import { JoinForm } from "@/components/affiliates/JoinForm";
import { Notice } from "@/components/ui/Notice";
import { Page } from "@/components/ui/Page";
import { ifReady, NOT_READY } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { AFFILIATE_REWARD } from "@/lib/entitlements";
import { affiliatesHere } from "@/lib/pages-here-server";
import { getStore } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await affiliatesHere()) ? "Get your link" : "Page not found", robots: { index: false } };
}

export default async function JoinPage() {
  if (!(await affiliatesHere())) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/affiliates/join");
  const mine = await ifReady(getStore().getAffiliate(user.id));
  if (mine?.is) redirect("/affiliates/dashboard");
  return (
    <Page title="Get your link" lead={`We pay ${AFFILIATE_REWARD} into your UK bank account for each new student who pays for a year through it.`} back={{ href: "/affiliates", label: "Affiliates" }}>
      {mine ? <JoinForm /> : <Notice status="info" title={NOT_READY} live="off" />}
    </Page>
  );
}
